ALTER TABLE wallets
    ADD COLUMN IF NOT EXISTS wallet_number VARCHAR(32);

WITH numbered_wallets AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY id)::TEXT AS number
    FROM wallets
    WHERE wallet_number IS NULL
)
UPDATE wallets AS wallet
SET wallet_number = LPAD(numbered_wallets.number, 16, '0')
FROM numbered_wallets
WHERE wallet.id = numbered_wallets.id;

ALTER TABLE wallets
    ALTER COLUMN wallet_number SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_wallets_user_id ON wallets(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_wallets_wallet_number ON wallets(wallet_number);

ALTER TABLE beneficiaries
    ADD CONSTRAINT fk_beneficiaries_wallet
    FOREIGN KEY (wallet_id) REFERENCES wallets(id);

CREATE TABLE wallet_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_reference VARCHAR(100) NOT NULL UNIQUE,
    sender_wallet_id UUID NOT NULL REFERENCES wallets(id),
    receiver_wallet_id UUID NOT NULL REFERENCES wallets(id),
    amount DECIMAL(18, 0) NOT NULL CHECK (amount > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('RESERVED', 'COMMITTED', 'RELEASED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT wallet_transfers_different_wallets CHECK (sender_wallet_id <> receiver_wallet_id)
);

CREATE INDEX idx_wallet_transfers_sender_wallet_id ON wallet_transfers(sender_wallet_id);
CREATE INDEX idx_wallet_transfers_receiver_wallet_id ON wallet_transfers(receiver_wallet_id);
