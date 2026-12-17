-- V2: Wallet Group
-- Wallets, Beneficiaries

CREATE TABLE IF NOT EXISTS wallets (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID        NOT NULL,
    balance       DECIMAL(18,0) NOT NULL DEFAULT 0,  -- VND, stored in VND cents (integer)
    currency      VARCHAR(3)  NOT NULL DEFAULT 'VND',
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT wallets_status_check CHECK (status IN ('ACTIVE', 'LOCKED', 'CLOSED')),
    CONSTRAINT wallets_balance_nonneg CHECK (balance >= 0)
);

CREATE TABLE IF NOT EXISTS beneficiaries (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL,
    wallet_id       UUID        NOT NULL,
    name            VARCHAR(255) NOT NULL,
    account_number  VARCHAR(50) NOT NULL,
    bank_name       VARCHAR(100),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallets_user_id ON wallets(user_id);
CREATE INDEX idx_beneficiaries_user_id ON beneficiaries(user_id);