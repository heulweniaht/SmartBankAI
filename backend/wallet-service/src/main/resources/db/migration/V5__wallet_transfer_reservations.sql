ALTER TABLE wallets
    ADD COLUMN reserved_balance DECIMAL(18, 0) NOT NULL DEFAULT 0;

ALTER TABLE wallets
    ADD CONSTRAINT wallets_reserved_balance_nonneg CHECK (reserved_balance >= 0),
    ADD CONSTRAINT wallets_available_balance_nonneg CHECK (reserved_balance <= balance);
