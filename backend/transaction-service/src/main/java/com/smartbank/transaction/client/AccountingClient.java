package com.smartbank.transaction.client;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class AccountingClient {
    private final RestClient client;
    private final String token;

    public AccountingClient(
            @Qualifier("accountingRestClient") RestClient client,
            @Value("${internal.service-token:}") String token) {
        this.client = client;
        this.token = token;
    }

    public void postTransfer(UUID transactionId, UUID senderWalletId, UUID receiverWalletId,
            BigDecimal amount, String currency) {
        client.post()
                .uri("/internal/ledger/post")
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .body(new LedgerPostingRequest(transactionId, senderWalletId, receiverWalletId, amount, currency))
                .retrieve()
                .toBodilessEntity();
    }

    public void postPayment(UUID transactionId, UUID walletId, String type, BigDecimal amount, String currency) {
        client.post()
                .uri("/internal/ledger/{type}", type.equals("DEPOSIT") ? "deposit" : "withdrawal")
                .header("X-Internal-Token", token)
                .header("Idempotency-Key", transactionId.toString())
                .body(new PaymentLedgerRequest(transactionId, walletId, amount, currency))
                .retrieve()
                .toBodilessEntity();
    }

    public record LedgerPostingRequest(
            UUID transactionId,
            UUID senderWalletId,
            UUID receiverWalletId,
            BigDecimal amount,
            String currency) {
    }

    public record PaymentLedgerRequest(UUID transactionId, UUID walletId, BigDecimal amount, String currency) {
    }
}
