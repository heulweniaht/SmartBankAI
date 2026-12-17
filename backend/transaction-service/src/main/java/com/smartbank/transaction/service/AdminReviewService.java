package com.smartbank.transaction.service;

import com.smartbank.transaction.dto.request.ReviewRequest;
import com.smartbank.transaction.dto.response.PageResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.entity.Transaction;
import com.smartbank.transaction.repository.TransactionStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminReviewService {
    private final JdbcTemplate jdbc;
    private final TransactionStore transactions;
    private final TransferExecutionService execution;

    public AdminReviewService(JdbcTemplate jdbc, TransactionStore transactions, TransferExecutionService execution) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.execution = execution;
    }

    public PageResponse<TransactionResponse> fraudAlerts(int page, int size) {
        List<TransactionResponse> content = transactions.flagged(page, size).stream()
                .map(TransferExecutionService::toResponse).toList();
        return new PageResponse<>(content, page, size, transactions.flaggedCount());
    }

    public PageResponse<TransactionResponse> transactions(int page, int size) {
        List<TransactionResponse> content = transactions.adminHistory(page, size).stream()
                .map(TransferExecutionService::toResponse).toList();
        return new PageResponse<>(content, page, size, transactions.adminHistoryCount());
    }

    public TransactionResponse transaction(UUID id) {
        Transaction transaction = transactions.find(id).orElseThrow(TransactionService.TransactionNotFoundException::new);
        return TransferExecutionService.toResponse(transaction);
    }

    public PageResponse<AuditEntry> audit(int page, int size) {
        List<AuditEntry> entries = jdbc.query("""
                SELECT actor_user_id, transaction_id, action, notes, created_at
                FROM admin_audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?
                """, (rs, row) -> new AuditEntry(
                rs.getObject("actor_user_id", UUID.class),
                rs.getObject("transaction_id", UUID.class),
                rs.getString("action"),
                rs.getString("notes"),
                rs.getObject("created_at", java.time.OffsetDateTime.class)),
                size, (long) page * size);
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM admin_audit_logs", Long.class);
        return new PageResponse<>(entries, page, size, count == null ? 0 : count);
    }

    @Transactional
    public TransactionResponse review(UUID actorId, UUID transactionId, String idempotencyKey,
            ReviewRequest request) {
        Transaction transaction = transactions.lock(transactionId);
        String hash = requestHash(transactionId, request);
        ExistingReview existing = jdbc.query("""
                SELECT transaction_id, request_hash, action
                FROM admin_audit_logs WHERE actor_user_id = ? AND idempotency_key = ?
                """, (rs, row) -> new ExistingReview(
                rs.getObject("transaction_id", UUID.class), rs.getString("request_hash"), rs.getString("action")),
                actorId, idempotencyKey).stream().findFirst().orElse(null);

        if (existing != null) {
            if (!existing.transactionId().equals(transactionId) || !existing.requestHash().equals(hash)) {
                throw new AdminReviewConflictException("Review key was reused with a different decision");
            }
            if ("APPROVE".equals(existing.action())
                    && ("PENDING".equals(transaction.status()) || "FLAGGED".equals(transaction.status()))) {
                return TransferExecutionService.toResponse(execution.approveFlagged(transactionId));
            }
            if ("REJECT".equals(existing.action()) && "FLAGGED".equals(transaction.status())) {
                return TransferExecutionService.toResponse(execution.rejectFlagged(transactionId));
            }
            return TransferExecutionService.toResponse(transaction);
        }
        if (!"FLAGGED".equals(transaction.status())) {
            throw new AdminReviewConflictException("Only flagged transactions can be reviewed");
        }

        jdbc.update("""
                INSERT INTO admin_audit_logs
                    (id, actor_user_id, transaction_id, action, idempotency_key, request_hash, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), actorId, transactionId, request.decision().name(),
                idempotencyKey, hash, request.notes());

        if (request.decision() == ReviewRequest.ReviewDecision.REJECT) {
            return TransferExecutionService.toResponse(execution.rejectFlagged(transactionId));
        }
        return TransferExecutionService.toResponse(execution.approveFlagged(transactionId));
    }

    private String requestHash(UUID transactionId, ReviewRequest request) {
        try {
            String value = transactionId + "\n" + request.decision().name() + "\n"
                    + (request.notes() == null ? "" : request.notes().trim());
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private record ExistingReview(UUID transactionId, String requestHash, String action) {
    }

    public record AuditEntry(UUID actorUserId, UUID transactionId, String action, String notes,
            java.time.OffsetDateTime createdAt) {
    }

    public static class AdminReviewConflictException extends RuntimeException {
        public AdminReviewConflictException(String message) {
            super(message);
        }
    }
}
