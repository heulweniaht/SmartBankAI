package com.smartbank.transaction.repository;

import com.smartbank.transaction.client.WalletInternalClient.WalletSnapshot;
import com.smartbank.transaction.dto.request.PaymentRequest;
import com.smartbank.transaction.service.PaymentSagaService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class PaymentStore {
    private final JdbcTemplate jdbc;

    public PaymentStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public Order createOrFind(UUID userId, String key, String type, PaymentRequest request, WalletSnapshot wallet) {
        String endpoint = "/api/v1/payments/" + type.toLowerCase();
        String hash = hash(type + "\n" + request.amount().stripTrailingZeros().toPlainString());
        UUID transactionId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO idempotency_keys
                    (id, key_value, user_id, endpoint, request_hash, transaction_id, expires_at)
                VALUES (?, ?, ?, ?, ?, ?, NOW() + INTERVAL '24 hours')
                ON CONFLICT (user_id, endpoint, key_value) DO NOTHING
                """, UUID.randomUUID(), key, userId, endpoint, hash, transactionId);
        if (inserted == 0) {
            ExistingKey existing = jdbc.queryForObject("""
                    SELECT transaction_id, request_hash FROM idempotency_keys
                    WHERE user_id = ? AND endpoint = ? AND key_value = ?
                    """, (rs, row) -> new ExistingKey(
                    rs.getObject("transaction_id", UUID.class), rs.getString("request_hash")),
                    userId, endpoint, key);
            if (!hash.equals(existing.requestHash())) {
                throw new TransactionStore.IdempotencyConflictException(
                        "Idempotency key was reused with a different request");
            }
            return findOrder(existing.transactionId()).orElseThrow();
        }

        String reference = "SBX-" + transactionId;
        UUID sender = "WITHDRAWAL".equals(type) ? wallet.walletId() : null;
        UUID receiver = "DEPOSIT".equals(type) ? wallet.walletId() : null;
        jdbc.update("""
                INSERT INTO transactions
                    (id, reference_number, user_id, sender_user_id, receiver_user_id, from_wallet_id, to_wallet_id,
                     amount, currency, type, status, idempotency_key, description, workflow_stage)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'VND', ?, 'PENDING', ?, 'Sandbox payment', 'CREATED')
                """, transactionId, "TXN-" + transactionId, userId,
                "WITHDRAWAL".equals(type) ? userId : null,
                "DEPOSIT".equals(type) ? userId : null,
                sender, receiver, request.amount(), type, key);
        jdbc.update("""
                INSERT INTO payment_orders
                    (id, transaction_id, user_id, wallet_id, type, amount, currency, provider, provider_reference)
                VALUES (?, ?, ?, ?, ?, ?, 'VND', 'SANDBOX', ?)
                """, transactionId, transactionId, userId, wallet.walletId(), type, request.amount(), reference);
        return findOrder(transactionId).orElseThrow();
    }

    public Optional<Order> findOrder(UUID transactionId) {
        return jdbc.query("""
                SELECT id, transaction_id, user_id, wallet_id, type, amount, currency, status,
                       provider, provider_reference, created_at
                FROM payment_orders WHERE transaction_id = ?
                """, (rs, row) -> new Order(
                rs.getObject("transaction_id", UUID.class),
                rs.getObject("user_id", UUID.class),
                rs.getObject("wallet_id", UUID.class),
                rs.getString("type"),
                rs.getBigDecimal("amount"),
                rs.getString("currency"),
                rs.getString("status"),
                rs.getString("provider"),
                rs.getString("provider_reference"),
                rs.getObject("created_at", java.time.OffsetDateTime.class)), transactionId)
                .stream().findFirst();
    }

    public Optional<Order> findByReference(String providerReference) {
        return jdbc.query("""
                SELECT transaction_id, user_id, wallet_id, type, amount, currency, status,
                       provider, provider_reference, created_at
                FROM payment_orders WHERE provider_reference = ?
                """, (rs, row) -> new Order(
                rs.getObject("transaction_id", UUID.class),
                rs.getObject("user_id", UUID.class),
                rs.getObject("wallet_id", UUID.class),
                rs.getString("type"),
                rs.getBigDecimal("amount"),
                rs.getString("currency"),
                rs.getString("status"),
                rs.getString("provider"),
                rs.getString("provider_reference"),
                rs.getObject("created_at", java.time.OffsetDateTime.class)), providerReference)
                .stream().findFirst();
    }

    public void addWebhookEvent(String reference, String eventId, String payloadHash) {
        int inserted = jdbc.update("""
                INSERT INTO payment_webhook_events (id, provider_reference, event_id, payload_hash)
                VALUES (?, ?, ?, ?) ON CONFLICT (provider_reference, event_id) DO NOTHING
                """, UUID.randomUUID(), reference, eventId, payloadHash);
        if (inserted == 0) {
            String existingHash = jdbc.queryForObject("""
                    SELECT payload_hash FROM payment_webhook_events
                    WHERE provider_reference = ? AND event_id = ?
                    """, String.class, reference, eventId);
            if (!payloadHash.equals(existingHash)) {
                throw new PaymentSagaService.InvalidWebhookException(
                        "Webhook event ID was reused with a different payload");
            }
        }
    }

    public java.util.List<UUID> retryablePayments(int limit) {
        return jdbc.query("""
                SELECT id FROM transactions
                WHERE type IN ('DEPOSIT', 'WITHDRAWAL') AND status = 'PENDING'
                  AND workflow_stage IN ('PAYMENT_CALLBACK_ACCEPTED', 'RESERVATION_PENDING',
                      'PAYMENT_RESERVED', 'PAYMENT_LEDGER_PENDING', 'PAYMENT_LEDGER_POSTED',
                      'PAYMENT_COMMIT_PENDING')
                ORDER BY updated_at LIMIT ?
                """, (rs, row) -> rs.getObject("id", UUID.class), limit);
    }

    public void markPaymentStatus(UUID transactionId, String status) {
        jdbc.update("UPDATE payment_orders SET status = ?, updated_at = NOW() WHERE transaction_id = ?",
                status, transactionId);
    }

    private String hash(String content) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(content.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public record Order(UUID transactionId, UUID userId, UUID walletId, String type,
            java.math.BigDecimal amount, String currency, String status, String provider,
            String providerReference, java.time.OffsetDateTime createdAt) {
    }

    private record ExistingKey(UUID transactionId, String requestHash) {
    }
}
