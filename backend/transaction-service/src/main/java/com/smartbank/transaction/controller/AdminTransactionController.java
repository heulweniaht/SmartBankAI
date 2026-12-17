package com.smartbank.transaction.controller;

import com.smartbank.transaction.dto.request.ReviewRequest;
import com.smartbank.transaction.dto.response.PageResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.service.AdminReviewService;
import jakarta.validation.Valid;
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
@RequestMapping({"/api/v1/admin", "/api/transactions/admin", "/api/transaction/admin"})
public class AdminTransactionController {
    private final AdminReviewService reviews;

    public AdminTransactionController(AdminReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping("/fraud-alerts")
    public PageResponse<TransactionResponse> alerts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        validatePage(page, size);
        return reviews.fraudAlerts(page, size);
    }

    @GetMapping("/transactions")
    public PageResponse<TransactionResponse> transactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        validatePage(page, size);
        return reviews.transactions(page, size);
    }

    @GetMapping({"/transactions/{id}", "/fraud-alerts/{id}"})
    public TransactionResponse alert(@PathVariable UUID id) {
        return reviews.transaction(id);
    }

    @PostMapping({"/transactions/{id}/review", "/fraud-alerts/{id}/review"})
    public ResponseEntity<TransactionResponse> review(
            @AuthenticationPrincipal UUID adminId,
            @PathVariable UUID id,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody ReviewRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 100) {
            throw new TransferController.InvalidIdempotencyKeyException();
        }
        TransactionResponse response = reviews.review(adminId, id, idempotencyKey.trim(), request);
        HttpStatus status = "PENDING".equals(response.status())
                ? HttpStatus.ACCEPTED
                : "FAILED".equals(response.status()) ? HttpStatus.UNPROCESSABLE_ENTITY : HttpStatus.OK;
        return ResponseEntity.status(status).body(response);
    }

    @GetMapping("/audit")
    public PageResponse<AdminReviewService.AuditEntry> audit(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        validatePage(page, size);
        return reviews.audit(page, size);
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new TransferController.InvalidTransactionQueryException();
        }
    }
}
