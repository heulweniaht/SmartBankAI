-- V3: Transaction Group
-- Transactions, Idempotency Keys

CREATE TABLE IF NOT EXISTS transactions (
    id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_number   VARCHAR(50) UNIQUE NOT NULL,
    from_wallet_id     UUID,
    to_wallet_id       UUID,
    amount             DECIMAL(18,0) NOT NULL,
    currency           VARCHAR(3) NOT NULL DEFAULT 'VND',
    type               VARCHAR(20) NOT NULL,
    status             VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    idempotency_key    VARCHAR(100),
    description        VARCHAR(500),
    fraud_score        DECIMAL(5,4),
    fraud_status       VARCHAR(20),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at       TIMESTAMPTZ,
    CONSTRAINT transactions_type_check CHECK (type IN ('TRANSFER', 'DEPOSIT', 'WITHDRAWAL')),
    CONSTRAINT transactions_status_check CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'REVERSED')),
    CONSTRAINT transactions_amount_positive CHECK (amount > 0),
    CONSTRAINT transactions_from_to_diff CHECK (from_wallet_id IS NULL OR to_wallet_id IS NULL OR from_wallet_id <> to_wallet_id)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    key_value   VARCHAR(100) UNIQUE NOT NULL,
    user_id     UUID NOT NULL,
    endpoint    VARCHAR(200) NOT NULL,
    request_hash VARCHAR(200),
    response_status INT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_transactions_reference ON transactions(reference_number);
CREATE INDEX idx_transactions_from_wallet ON transactions(from_wallet_id);
CREATE INDEX idx_transactions_to_wallet ON transactions(to_wallet_id);
CREATE INDEX idx_transactions_idempotency ON transactions(idempotency_key);
CREATE INDEX idx_idempotency_keys_user ON idempotency_keys(user_id, endpoint);