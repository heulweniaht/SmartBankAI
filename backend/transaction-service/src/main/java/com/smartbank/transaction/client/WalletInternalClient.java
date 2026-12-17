package com.smartbank.transaction.client;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class WalletInternalClient {
    private final RestClient client;
    private final String token;

    public WalletInternalClient(
            @Qualifier("walletRestClient") RestClient client,
            @Value("${internal.service-token:}") String token) {
        this.client = client;
        this.token = token;
    }

    public WalletSnapshot walletForUser(UUID userId) {
        return client.get()
                .uri("/internal/wallets/by-user/{userId}", userId)
                .header("X-Internal-Token", token)
                .retrieve()
                .body(WalletSnapshot.class);
    }

    public WalletSnapshot walletByNumber(String walletNumber) {
        return client.get()
                .uri("/internal/wallets/by-number/{walletNumber}", walletNumber)
                .header("X-Internal-Token", token)
                .retrieve()
                .body(WalletSnapshot.class);
    }

    public WalletSnapshot walletById(UUID walletId) {
        return client.get()
                .uri("/internal/wallets/{walletId}", walletId)
                .header("X-Internal-Token", token)
                .retrieve()
                .body(WalletSnapshot.class);
    }

    public void reserve(UUID transactionId, Reservation request) {
        client.post()
                .uri("/internal/transfers/reserve")
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .body(request)
                .retrieve()
                .toBodilessEntity();
    }

    public void commit(UUID transactionId) {
        client.post()
                .uri("/internal/transfers/{transactionId}/commit", transactionId)
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .retrieve()
                .toBodilessEntity();
    }

    public void release(UUID transactionId) {
        client.post()
                .uri("/internal/transfers/{transactionId}/release", transactionId)
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .retrieve()
                .toBodilessEntity();
    }

    public void reservePayment(UUID transactionId, PaymentReservation request) {
        client.post()
                .uri("/internal/payments/reserve")
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .body(request)
                .retrieve()
                .toBodilessEntity();
    }

    public void commitPayment(UUID transactionId) {
        client.post()
                .uri("/internal/payments/{transactionId}/commit", transactionId)
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .retrieve()
                .toBodilessEntity();
    }

    public void releasePayment(UUID transactionId) {
        client.post()
                .uri("/internal/payments/{transactionId}/release", transactionId)
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .retrieve()
                .toBodilessEntity();
    }

    public record WalletSnapshot(
            UUID walletId,
            UUID userId,
            String walletNumber,
            String status,
            String currency,
            BigDecimal balance) {
    }

    public record Reservation(
            UUID senderWalletId,
            UUID receiverWalletId,
            BigDecimal amount,
            String transferReference,
            String idempotencyKey,
            String currency) {
    }

    public record PaymentReservation(
            UUID transactionId,
            UUID walletId,
            String type,
            BigDecimal amount,
            String transferReference,
            String idempotencyKey,
            String currency) {
    }
}
