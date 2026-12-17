package com.smartbank.transaction.repository;

import com.smartbank.transaction.entity.Transaction;
import com.smartbank.transaction.dto.request.TransferRequest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class TransactionStore {
    private static final String COLUMNS = """
            id, reference_number, user_id, sender_user_id, receiver_user_id,
            from_wallet_id, to_wallet_id, receiver_wallet_number, idempotency_key, amount, currency, type, status, workflow_stage,
            fraud_status, fraud_score, description, failure_code, created_at, completed_at
            """;

    private final JdbcTemplate jdbc;

    public TransactionStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public CreatedTransaction createOrFind(UUID userId, String key, String requestHash, TransferRequest request) {
        UUID transactionId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO idempotency_keys
                    (id, key_value, user_id, endpoint, request_hash, transaction_id, expires_at)
                VALUES (?, ?, ?, '/api/v1/transactions/transfer', ?, ?, NOW() + INTERVAL '24 hours')
                ON CONFLICT (user_id, endpoint, key_value) DO NOTHING
                """, UUID.randomUUID(), key, userId, requestHash, transactionId);
        if (inserted == 0) {
            ExistingKey existing = jdbc.queryForObject("""
                    SELECT transaction_id, request_hash
                    FROM idempotency_keys
                    WHERE user_id = ? AND endpoint = '/api/v1/transactions/transfer' AND key_value = ?
                    """, (rs, row) -> new ExistingKey(rs.getObject("transaction_id", UUID.class),
                    rs.getString("request_hash")), userId, key);
            if (!requestHash.equals(existing.requestHash())) {
                throw new IdempotencyConflictException("Idempotency key was reused with a different request");
            }
            return new CreatedTransaction(existing.transactionId(), false);
        }

        jdbc.update("""
                INSERT INTO transactions
                    (id, reference_number, user_id, sender_user_id, receiver_wallet_number, amount, currency, type,
                     status, idempotency_key, description, workflow_stage)
                VALUES (?, ?, ?, ?, ?, ?, 'VND', 'TRANSFER', 'PENDING', ?, ?, 'CREATED')
                """, transactionId, "TXN-" + transactionId, userId, userId,
                request.receiverWalletNumber(), request.amount(), key, request.description());
        return new CreatedTransaction(transactionId, true);
    }

    @Transactional
    public Transaction lock(UUID id) {
        return jdbc.queryForObject("SELECT " + COLUMNS + " FROM transactions WHERE id = ? FOR UPDATE",
                TransactionStore::mapTransaction, id);
    }

    public Optional<Transaction> find(UUID id) {
        return jdbc.query("SELECT " + COLUMNS + " FROM transactions WHERE id = ?",
                TransactionStore::mapTransaction, id).stream().findFirst();
    }

    public List<Transaction> history(UUID userId, String type, String status,
            OffsetDateTime from, OffsetDateTime to, int page, int size) {
        StringBuilder sql = new StringBuilder("SELECT ").append(COLUMNS)
                .append(" FROM transactions WHERE (sender_user_id = ? OR receiver_user_id = ?)");
        java.util.ArrayList<Object> args = new java.util.ArrayList<>(List.of(userId, userId));
        if (type != null) {
            sql.append(" AND type = ?");
            args.add(type);
        }
        if (status != null) {
            sql.append(" AND status = ?");
            args.add(status);
        }
        if (from != null) {
            sql.append(" AND created_at >= ?");
            args.add(from);
        }
        if (to != null) {
            sql.append(" AND created_at <= ?");
            args.add(to);
        }
        sql.append(" ORDER BY created_at DESC LIMIT ? OFFSET ?");
        args.add(size);
        args.add((long) page * size);
        return jdbc.query(sql.toString(), TransactionStore::mapTransaction, args.toArray());
    }

    public long historyCount(UUID userId, String type, String status, OffsetDateTime from, OffsetDateTime to) {
        StringBuilder sql = new StringBuilder(
                "SELECT COUNT(*) FROM transactions WHERE (sender_user_id = ? OR receiver_user_id = ?)");
        java.util.ArrayList<Object> args = new java.util.ArrayList<>(List.of(userId, userId));
        if (type != null) {
            sql.append(" AND type = ?");
            args.add(type);
        }
        if (status != null) {
            sql.append(" AND status = ?");
            args.add(status);
        }
        if (from != null) {
            sql.append(" AND created_at >= ?");
            args.add(from);
        }
        if (to != null) {
            sql.append(" AND created_at <= ?");
            args.add(to);
        }
        return jdbc.queryForObject(sql.toString(), Long.class, args.toArray());
    }

    public List<Transaction> flagged(int page, int size) {
        return jdbc.query("SELECT " + COLUMNS
                        + " FROM transactions WHERE status = 'FLAGGED' ORDER BY created_at DESC LIMIT ? OFFSET ?",
                TransactionStore::mapTransaction, size, (long) page * size);
    }

    public long flaggedCount() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM transactions WHERE status = 'FLAGGED'", Long.class);
    }

    public List<Transaction> adminHistory(int page, int size) {
        return jdbc.query("SELECT " + COLUMNS
                        + " FROM transactions ORDER BY created_at DESC LIMIT ? OFFSET ?",
                TransactionStore::mapTransaction, size, (long) page * size);
    }

    public long adminHistoryCount() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM transactions", Long.class);
    }

    public List<UUID> retryableTransfers(int limit) {
        return jdbc.query("""
                SELECT id FROM transactions
                WHERE type = 'TRANSFER' AND status = 'PENDING'
                  AND workflow_stage IN ('WALLET_LOOKUP_PENDING', 'RESERVATION_PENDING',
                      'LEDGER_PENDING', 'LEDGER_POSTED', 'COMMIT_PENDING', 'RELEASE_PENDING')
                ORDER BY updated_at LIMIT ?
                """, (rs, row) -> rs.getObject("id", UUID.class), limit);
    }

    public void resolveParticipants(UUID id, UUID senderWalletId, UUID receiverWalletId, UUID receiverUserId,
            String riskLevel, java.math.BigDecimal probability) {
        jdbc.update("""
                UPDATE transactions SET from_wallet_id = ?, to_wallet_id = ?, receiver_user_id = ?,
                    fraud_status = ?, fraud_score = ?, workflow_stage = 'ASSESSED', updated_at = NOW()
                WHERE id = ?
                """, senderWalletId, receiverWalletId, receiverUserId, riskLevel, probability, id);
    }

    public void updateRisk(UUID id, String riskLevel, java.math.BigDecimal probability) {
        jdbc.update("UPDATE transactions SET fraud_status = ?, fraud_score = ?, updated_at = NOW() WHERE id = ?",
                riskLevel, probability, id);
    }

    public void markFlagged(UUID id, String stage) {
        jdbc.update("""
                UPDATE transactions SET status = 'FLAGGED', workflow_stage = ?,
                    updated_at = NOW() WHERE id = ?
                """, stage, id);
    }

    public void markStage(UUID id, String stage) {
        jdbc.update("UPDATE transactions SET workflow_stage = ?, updated_at = NOW() WHERE id = ?", stage, id);
    }

    public void markCompleted(UUID id) {
        jdbc.update("""
                UPDATE transactions SET status = 'COMPLETED', workflow_stage = 'COMPLETED',
                    failure_code = NULL, completed_at = NOW(), updated_at = NOW() WHERE id = ?
                """, id);
    }

    public void markFailed(UUID id, String failureCode) {
        jdbc.update("""
                UPDATE transactions SET status = 'FAILED', workflow_stage = 'FAILED',
                    failure_code = ?, updated_at = NOW() WHERE id = ?
                """, failureCode, id);
    }

    private static Transaction mapTransaction(ResultSet rs, int row) throws SQLException {
        return new Transaction(
                rs.getObject("id", UUID.class),
                rs.getString("reference_number"),
                rs.getObject("user_id", UUID.class),
                rs.getObject("sender_user_id", UUID.class),
                rs.getObject("receiver_user_id", UUID.class),
                rs.getObject("from_wallet_id", UUID.class),
                rs.getObject("to_wallet_id", UUID.class),
                rs.getString("receiver_wallet_number"),
                rs.getString("idempotency_key"),
                rs.getBigDecimal("amount"),
                rs.getString("currency"),
                rs.getString("type"),
                rs.getString("status"),
                rs.getString("workflow_stage"),
                rs.getString("fraud_status"),
                rs.getBigDecimal("fraud_score"),
                rs.getString("description"),
                rs.getString("failure_code"),
                rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("completed_at", OffsetDateTime.class));
    }

    public record CreatedTransaction(UUID transactionId, boolean created) {
    }

    private record ExistingKey(UUID transactionId, String requestHash) {
    }

    public static class IdempotencyConflictException extends RuntimeException {
        public IdempotencyConflictException(String message) {
            super(message);
        }
    }
}
