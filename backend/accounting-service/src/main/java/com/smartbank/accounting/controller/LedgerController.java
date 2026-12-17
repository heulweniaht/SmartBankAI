package com.smartbank.accounting.controller;

import com.smartbank.accounting.dto.request.LedgerPostingRequest;
import com.smartbank.accounting.dto.response.LedgerTransactionResponse;
import com.smartbank.accounting.service.LedgerService;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class LedgerController {

    private final LedgerService ledgerService;
    private final String internalServiceToken;

    public LedgerController(
        LedgerService ledgerService,
        @Value("${accounting.internal-service-token:}") String internalServiceToken
    ) {
        this.ledgerService = ledgerService;
        this.internalServiceToken = internalServiceToken;
    }

    @PostMapping("/internal/ledger/post")
    public ResponseEntity<LedgerTransactionResponse> post(
        @RequestHeader(value = "X-Internal-Token", required = false) String suppliedToken,
        @Valid @RequestBody LedgerPostingRequest request
    ) {
        if (!isValidInternalToken(suppliedToken)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal service token");
        }
        return ResponseEntity.ok(ledgerService.post(request));
    }

    @GetMapping("/api/v1/accounting/transactions/{transactionId}")
    public LedgerTransactionResponse getTransaction(@PathVariable UUID transactionId) {
        return ledgerService.getTransaction(transactionId);
    }

    private boolean isValidInternalToken(String suppliedToken) {
        return suppliedToken != null
            && !internalServiceToken.isBlank()
            && MessageDigest.isEqual(
                internalServiceToken.getBytes(StandardCharsets.UTF_8),
                suppliedToken.getBytes(StandardCharsets.UTF_8)
            );
    }
}