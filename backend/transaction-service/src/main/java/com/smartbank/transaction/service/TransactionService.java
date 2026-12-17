package com.smartbank.transaction.service;

import com.smartbank.transaction.dto.request.TransferRequest;
import com.smartbank.transaction.dto.response.PageResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.entity.Transaction;
import com.smartbank.transaction.repository.TransactionStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class TransactionService {
    private final TransactionStore store;
    private final TransferExecutionService execution;

    public TransactionService(TransactionStore store, TransferExecutionService execution) {
        this.store = store;
        this.execution = execution;
    }

    public TransactionResponse transfer(UUID userId, String idempotencyKey, TransferRequest request) {
        TransactionStore.CreatedTransaction created = store.createOrFind(
                userId, idempotencyKey, requestHash(request), request);
        Transaction transaction = execution.execute(created.transactionId());
        return TransferExecutionService.toResponse(transaction);
    }

    public PageResponse<TransactionResponse> history(UUID userId, String type, String status,
            OffsetDateTime from, OffsetDateTime to, int page, int size) {
        validateFilters(type, status);
        List<TransactionResponse> content = store.history(userId, normalize(type), normalize(status),
                        from, to, page, size)
                .stream().map(TransferExecutionService::toResponse).toList();
        return new PageResponse<>(content, page, size,
                store.historyCount(userId, normalize(type), normalize(status), from, to));
    }

    public TransactionResponse get(UUID userId, UUID id) {
        Transaction transaction = store.find(id).orElseThrow(TransactionNotFoundException::new);
        if (!userId.equals(transaction.senderUserId()) && !userId.equals(transaction.receiverUserId())) {
            throw new TransactionNotFoundException();
        }
        return TransferExecutionService.toResponse(transaction);
    }

    private void validateFilters(String type, String status) {
        if (type != null && !List.of("TRANSFER", "DEPOSIT", "WITHDRAWAL").contains(type.toUpperCase())) {
            throw new InvalidTransactionFilterException("Unsupported transaction type");
        }
        if (status != null
                && !List.of("PENDING", "PROCESSING", "COMPLETED", "FAILED", "REVERSED", "FLAGGED")
                        .contains(status.toUpperCase())) {
            throw new InvalidTransactionFilterException("Unsupported transaction status");
        }
    }

    private String normalize(String value) {
        return value == null ? null : value.toUpperCase();
    }

    private String requestHash(TransferRequest request) {
        try {
            String canonical = request.receiverWalletNumber().trim() + "\n"
                    + request.amount().stripTrailingZeros().toPlainString() + "\n"
                    + (request.description() == null ? "" : request.description().trim());
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable", e);
        }
    }

    public static class TransactionNotFoundException extends RuntimeException {
    }

    public static class InvalidTransactionFilterException extends RuntimeException {
        public InvalidTransactionFilterException(String message) {
            super(message);
        }
    }
}