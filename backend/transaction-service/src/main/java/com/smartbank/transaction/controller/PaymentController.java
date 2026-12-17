package com.smartbank.transaction.controller;

import com.smartbank.transaction.dto.request.PaymentRequest;
import com.smartbank.transaction.dto.response.PaymentOrderResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.service.PaymentSagaService;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/api/v1/payments", "/api/payments", "/api/transaction/payments"})
public class PaymentController {
    private final PaymentSagaService payments;

    public PaymentController(PaymentSagaService payments) {
        this.payments = payments;
    }

    @PostMapping("/deposit")
    public ResponseEntity<PaymentOrderResponse> deposit(
            @AuthenticationPrincipal UUID userId,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @Valid @RequestBody PaymentRequest request) {
        PaymentOrderResponse response = payments.initiate(userId, requireKey(key), "DEPOSIT", request);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @PostMapping("/withdraw")
    public ResponseEntity<PaymentOrderResponse> withdraw(
            @AuthenticationPrincipal UUID userId,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @Valid @RequestBody PaymentRequest request) {
        PaymentOrderResponse response = payments.initiate(userId, requireKey(key), "WITHDRAWAL", request);
        return ResponseEntity.status("COMPLETED".equals(response.status())
                ? HttpStatus.CREATED : HttpStatus.ACCEPTED).body(response);
    }

    @GetMapping("/orders/{transactionId}")
    public PaymentOrderResponse order(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID transactionId) {
        return payments.findOrder(userId, transactionId);
    }

    @PostMapping("/webhooks/sandbox")
    public ResponseEntity<TransactionResponse> webhook(
            @RequestBody String rawBody,
            @RequestHeader(value = "X-Payment-Signature", required = false) String signature) {
        TransactionResponse response = payments.acceptSandboxWebhook(rawBody, signature);
        return ResponseEntity.status("COMPLETED".equals(response.status())
                ? HttpStatus.OK : "FAILED".equals(response.status())
                        ? HttpStatus.UNPROCESSABLE_ENTITY : HttpStatus.ACCEPTED)
                .body(response);
    }

    private String requireKey(String key) {
        if (key == null || key.isBlank() || key.length() > 100) {
            throw new TransferController.InvalidIdempotencyKeyException();
        }
        return key.trim();
    }
}