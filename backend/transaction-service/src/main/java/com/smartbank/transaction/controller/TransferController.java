package com.smartbank.transaction.controller;

import com.smartbank.transaction.dto.request.TransferRequest;
import com.smartbank.transaction.dto.response.PageResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.service.TransactionService;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/api/v1/transactions", "/api/transactions", "/api/transaction"})
public class TransferController {
    private final TransactionService transactions;

    public TransferController(TransactionService transactions) {
        this.transactions = transactions;
    }

    @PostMapping("/transfer")
    public ResponseEntity<TransactionResponse> transfer(
            @AuthenticationPrincipal UUID userId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody TransferRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 100) {
            throw new InvalidIdempotencyKeyException();
        }
        TransactionResponse response = transactions.transfer(userId, idempotencyKey.trim(), request);
        HttpStatus status = switch (response.status()) {
            case "COMPLETED" -> HttpStatus.CREATED;
            case "FAILED" -> HttpStatus.UNPROCESSABLE_ENTITY;
            default -> HttpStatus.ACCEPTED;
        };
        return ResponseEntity.status(status).body(response);
    }

    @GetMapping
    public PageResponse<TransactionResponse> history(
            @AuthenticationPrincipal UUID userId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) OffsetDateTime from,
            @RequestParam(required = false) OffsetDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        if (page < 0 || size < 1 || size > 100 || (from != null && to != null && from.isAfter(to))) {
            throw new InvalidTransactionQueryException();
        }
        return transactions.history(userId, type, status, from, to, page, size);
    }

    @GetMapping("/{id}")
    public TransactionResponse detail(@AuthenticationPrincipal UUID userId, @PathVariable UUID id) {
        return transactions.get(userId, id);
    }

    public static class InvalidIdempotencyKeyException extends RuntimeException {
    }

    public static class InvalidTransactionQueryException extends RuntimeException {
    }
}