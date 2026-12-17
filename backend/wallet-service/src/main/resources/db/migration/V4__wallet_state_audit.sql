CREATE TABLE wallet_state_audits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id UUID NOT NULL REFERENCES wallets(id),
    admin_user_id UUID NOT NULL,
    previous_state VARCHAR(20) NOT NULL CHECK (previous_state IN ('ACTIVE', 'LOCKED', 'CLOSED')),
    new_state VARCHAR(20) NOT NULL CHECK (new_state IN ('ACTIVE', 'LOCKED', 'CLOSED')),
    reason VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallet_state_audits_wallet_id ON wallet_state_audits(wallet_id);

CREATE FUNCTION reject_wallet_state_audit_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'wallet state audit records are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER wallet_state_audits_immutable
    BEFORE UPDATE OR DELETE ON wallet_state_audits
    FOR EACH ROW EXECUTE FUNCTION reject_wallet_state_audit_mutation();
