package com.smartbank.wallet.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "wallet_state_audits")
public class WalletStateAudit {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "wallet_id", nullable = false)
    private UUID walletId;

    @Column(name = "admin_user_id", nullable = false)
    private UUID adminUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_state", nullable = false, length = 20)
    private WalletState previousState;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_state", nullable = false, length = 20)
    private WalletState newState;

    @Column(nullable = false, length = 500)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected WalletStateAudit() {}

    public WalletStateAudit(
            UUID walletId,
            UUID adminUserId,
            WalletState previousState,
            WalletState newState,
            String reason) {
        this.walletId = walletId;
        this.adminUserId = adminUserId;
        this.previousState = previousState;
        this.newState = newState;
        this.reason = reason;
        this.createdAt = Instant.now();
    }
}
