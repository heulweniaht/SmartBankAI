ALTER TABLE ledger_entries RENAME TO legacy_ledger_entries;

CREATE TABLE ledger_transactions (
    transaction_id UUID PRIMARY KEY,
    sender_wallet_id UUID NOT NULL,
    receiver_wallet_id UUID NOT NULL,
    amount NUMERIC(19, 4) NOT NULL CHECK (amount > 0),
    currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    transaction_type VARCHAR(10) NOT NULL DEFAULT 'TRANSFER'
        CHECK (transaction_type IN ('TRANSFER', 'DEPOSIT', 'WITHDRAWAL', 'REVERSAL')),
    reversal_of_transaction_id UUID REFERENCES ledger_transactions(transaction_id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ledger_transaction_distinct_wallets CHECK (sender_wallet_id <> receiver_wallet_id),
    CONSTRAINT ledger_reversal_reference_check CHECK (
        (transaction_type = 'REVERSAL' AND reversal_of_transaction_id IS NOT NULL)
        OR (transaction_type <> 'REVERSAL' AND reversal_of_transaction_id IS NULL)
    ),
    CONSTRAINT ledger_one_reversal_per_transaction UNIQUE (reversal_of_transaction_id)
);

CREATE FUNCTION validate_reversal_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    original_transaction ledger_transactions%ROWTYPE;
BEGIN
    IF NEW.transaction_type = 'REVERSAL' THEN
        SELECT * INTO STRICT original_transaction
        FROM ledger_transactions
        WHERE transaction_id = NEW.reversal_of_transaction_id;

        IF NEW.transaction_id = original_transaction.transaction_id
           OR NEW.sender_wallet_id <> original_transaction.receiver_wallet_id
           OR NEW.receiver_wallet_id <> original_transaction.sender_wallet_id
           OR NEW.amount <> original_transaction.amount
           OR NEW.currency <> original_transaction.currency THEN
            RAISE EXCEPTION 'Reversal must exactly negate its original transaction';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER ledger_reversal_matches_original
BEFORE INSERT ON ledger_transactions
FOR EACH ROW EXECUTE FUNCTION validate_reversal_transaction();

CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY,
    transaction_id UUID NOT NULL REFERENCES ledger_transactions(transaction_id) ON DELETE RESTRICT,
    wallet_id UUID NOT NULL,
    amount NUMERIC(19, 4) NOT NULL CHECK (amount > 0),
    side VARCHAR(6) NOT NULL CHECK (side IN ('DEBIT', 'CREDIT')),
    currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ledger_entry_transaction_side_unique UNIQUE (transaction_id, side)
);

CREATE INDEX ledger_entries_wallet_created_idx ON ledger_entries(wallet_id, created_at);

CREATE FUNCTION enforce_ledger_entry_matches_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    transaction_row ledger_transactions%ROWTYPE;
BEGIN
    SELECT * INTO STRICT transaction_row
    FROM ledger_transactions
    WHERE transaction_id = NEW.transaction_id;

    IF NEW.amount <> transaction_row.amount OR NEW.currency <> transaction_row.currency
       OR (NEW.side = 'DEBIT' AND NEW.wallet_id <> transaction_row.sender_wallet_id)
       OR (NEW.side = 'CREDIT' AND NEW.wallet_id <> transaction_row.receiver_wallet_id) THEN
        RAISE EXCEPTION 'Ledger entry does not match its transaction';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER ledger_entry_matches_transaction
BEFORE INSERT ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION enforce_ledger_entry_matches_transaction();

CREATE FUNCTION enforce_balanced_ledger_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    entry_count INTEGER;
    balance NUMERIC(19, 4);
BEGIN
    SELECT COUNT(*),
           COALESCE(SUM(CASE WHEN side = 'DEBIT' THEN amount ELSE -amount END), 0)
    INTO entry_count, balance
    FROM ledger_entries
    WHERE transaction_id = NEW.transaction_id;

    IF entry_count <> 2 OR balance <> 0 THEN
        RAISE EXCEPTION 'Ledger transaction % must contain two balanced entries', NEW.transaction_id;
    END IF;

    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER ledger_transaction_must_balance
AFTER INSERT ON ledger_entries
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_balanced_ledger_transaction();

CREATE FUNCTION reject_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Ledger records are immutable';
END;
$$;

CREATE TRIGGER ledger_transactions_immutable
BEFORE UPDATE OR DELETE ON ledger_transactions
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER ledger_entries_immutable
BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();
