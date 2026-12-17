CREATE TABLE user_status_audit (
    id              UUID        PRIMARY KEY,
    actor_user_id   UUID        NOT NULL,
    target_user_id  UUID        NOT NULL,
    previous_status VARCHAR(20) NOT NULL,
    new_status      VARCHAR(20) NOT NULL,
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_status_audit_status_check
        CHECK (previous_status IN ('ACTIVE', 'SUSPENDED', 'CLOSED')
           AND new_status IN ('ACTIVE', 'SUSPENDED', 'CLOSED'))
);

CREATE INDEX idx_user_status_audit_target_changed
    ON user_status_audit(target_user_id, changed_at DESC);
