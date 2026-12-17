package com.smartbank.transaction.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartbank.transaction.client.AccountingClient;
import com.smartbank.transaction.client.WalletInternalClient;
import com.smartbank.transaction.client.WalletInternalClient.PaymentReservation;
import com.smartbank.transaction.client.WalletInternalClient.WalletSnapshot;
import com.smartbank.transaction.dto.request.PaymentRequest;
import com.smartbank.transaction.dto.request.SandboxWebhookRequest;
import com.smartbank.transaction.dto.response.PaymentOrderResponse;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.entity.Transaction;
import com.smartbank.transaction.repository.OutboxStore;
import com.smartbank.transaction.repository.PaymentStore;
import com.smartbank.transaction.repository.PaymentStore.Order;
import com.smartbank.transaction.repository.TransactionStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClientResponseException;

@Service
public class PaymentSagaService {
    private final PaymentStore payments;
    private final TransactionStore transactions;
    private final WalletInternalClient wallets;
    private final AccountingClient accounting;
    private final OutboxStore outbox;
    private final ObjectMapper objectMapper;
    private final String webhookSecret;
    private final TransactionTemplate transactionTemplate;

    public PaymentSagaService(
            PaymentStore payments,
            TransactionStore transactions,
            WalletInternalClient wallets,
            AccountingClient accounting,
            OutboxStore outbox,
            ObjectMapper objectMapper,
            PlatformTransactionManager transactionManager,
            @Value("${payments.webhook-secret:}") String webhookSecret) {
        this.payments = payments;
        this.transactions = transactions;
        this.wallets = wallets;
        this.accounting = accounting;
        this.outbox = outbox;
        this.objectMapper = objectMapper;
        this.webhookSecret = webhookSecret;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    public PaymentOrderResponse initiate(UUID userId, String idempotencyKey, String type, PaymentRequest request) {
        WalletSnapshot wallet = wallets.walletForUser(userId);
        if (wallet == null || wallet.walletId() == null) {
            throw new TransactionService.TransactionNotFoundException();
        }
        if (!"ACTIVE".equalsIgnoreCase(wallet.status())
                || (wallet.currency() != null && !"VND".equalsIgnoreCase(wallet.currency()))) {
            throw new PaymentRejectedException("Wallet is inactive or currency is unsupported");
        }
        Order order = payments.createOrFind(userId, idempotencyKey, type, request, wallet);
        if ("WITHDRAWAL".equals(type)) {
            transactionTemplate.execute(status -> executeLocked(order.transactionId()));
        }
        return toResponse(payments.findOrder(order.transactionId()).orElseThrow());
    }

    public TransactionResponse acceptSandboxWebhook(String rawBody, String signature) {
        verifySignature(rawBody, signature);
        SandboxWebhookRequest callback;
        try {
            callback = objectMapper.readValue(rawBody, SandboxWebhookRequest.class);
        } catch (Exception e) {
            throw new InvalidWebhookException("Malformed webhook payload");
        }
        if (!"SUCCESS".equalsIgnoreCase(callback.status()) && !"FAILED".equalsIgnoreCase(callback.status())) {
            throw new InvalidWebhookException("Unsupported payment result");
        }
        Order order = payments.findByReference(callback.providerReference())
                .orElseThrow(() -> new TransactionService.TransactionNotFoundException());
        if (!"DEPOSIT".equals(order.type())) {
            throw new InvalidWebhookException("Sandbox callbacks are accepted for deposits only");
        }
        if (order.amount().compareTo(callback.amount()) != 0
                || !order.currency().equalsIgnoreCase(callback.currency())) {
            throw new InvalidWebhookException("Webhook amount or currency does not match the order");
        }
        String hash = sha256(rawBody);
        return transactionTemplate.execute(status -> processCallback(order, callback, hash));
    }

    @Transactional
    public TransactionResponse processCallback(Order order, SandboxWebhookRequest callback, String payloadHash) {
        Transaction transaction = transactions.lock(order.transactionId());
        payments.addWebhookEvent(order.providerReference(), callback.eventId(), payloadHash);
        if ("COMPLETED".equals(transaction.status()) || "FAILED".equals(transaction.status())) {
            return TransferExecutionService.toResponse(transaction);
        }
        if ("FAILED".equalsIgnoreCase(callback.status())) {
            transactions.markFailed(transaction.id(), "PAYMENT_FAILED");
            payments.markPaymentStatus(transaction.id(), "FAILED");
            return TransferExecutionService.toResponse(transactions.lock(transaction.id()));
        }
        transactions.markStage(transaction.id(), "PAYMENT_CALLBACK_ACCEPTED");
        return TransferExecutionService.toResponse(executeLocked(transaction.id()));
    }

    @Transactional
    public Transaction execute(UUID transactionId) {
        return transactionTemplate.execute(status -> executeLocked(transactionId));
    }

    @Transactional
    public Transaction executeLocked(UUID transactionId) {
        Transaction transaction = transactions.lock(transactionId);
        if ("COMPLETED".equals(transaction.status()) || "FAILED".equals(transaction.status())) {
            return transaction;
        }
        Order order = payments.findOrder(transactionId).orElseThrow();
        if ("DEPOSIT".equals(order.type()) && "CREATED".equals(transaction.workflowStage())) {
            return transaction;
        }

        String stage = transaction.workflowStage();
        boolean reserved = !("CREATED".equals(stage) || "PAYMENT_CALLBACK_ACCEPTED".equals(stage)
                || "RESERVATION_PENDING".equals(stage));
        if (!reserved) {
            try {
                wallets.reservePayment(transactionId, new PaymentReservation(
                        transactionId, order.walletId(), order.type(), order.amount(),
                        "TXN-" + transactionId, transaction.idempotencyKey(), order.currency()));
                transactions.markStage(transactionId, "PAYMENT_RESERVED");
            } catch (RestClientResponseException e) {
                if (e.getStatusCode().is4xxClientError()) {
                    transactions.markFailed(transactionId, "WALLET_RESERVATION_REJECTED");
                    payments.markPaymentStatus(transactionId, "FAILED");
                } else {
                    transactions.markStage(transactionId, "RESERVATION_PENDING");
                }
                return transactions.lock(transactionId);
            } catch (RuntimeException e) {
                transactions.markStage(transactionId, "RESERVATION_PENDING");
                return transactions.lock(transactionId);
            }
        }
        try {
            accounting.postPayment(transactionId, order.walletId(), order.type(), order.amount(), order.currency());
            transactions.markStage(transactionId, "PAYMENT_LEDGER_POSTED");
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().is4xxClientError()) {
                try {
                    wallets.releasePayment(transactionId);
                    transactions.markFailed(transactionId, "LEDGER_REJECTED");
                    payments.markPaymentStatus(transactionId, "FAILED");
                } catch (RuntimeException releaseFailure) {
                    transactions.markStage(transactionId, "PAYMENT_LEDGER_PENDING");
                }
            } else {
                transactions.markStage(transactionId, "PAYMENT_LEDGER_PENDING");
            }
            return transactions.lock(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "PAYMENT_LEDGER_PENDING");
            return transactions.lock(transactionId);
        }
        try {
            wallets.commitPayment(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "PAYMENT_COMMIT_PENDING");
            return transactions.lock(transactionId);
        }
        transactions.markCompleted(transactionId);
        payments.markPaymentStatus(transactionId, "COMPLETED");
        Transaction completed = transactions.lock(transactionId);
        outbox.addCompleted(TransferExecutionService.toResponse(completed));
        return completed;
    }

    public PaymentOrderResponse findOrder(UUID transactionId) {
        return payments.findOrder(transactionId).map(this::toResponse)
                .orElseThrow(TransactionService.TransactionNotFoundException::new);
    }

    public PaymentOrderResponse findOrder(UUID userId, UUID transactionId) {
        Order order = payments.findOrder(transactionId)
                .filter(row -> row.userId().equals(userId))
                .orElseThrow(TransactionService.TransactionNotFoundException::new);
        return toResponse(order);
    }

    private PaymentOrderResponse toResponse(Order order) {
        return new PaymentOrderResponse(order.transactionId(), order.provider(), order.providerReference(),
                order.type(), order.status(), order.amount(), order.currency(),
                "sandbox://checkout/" + order.providerReference(), order.createdAt());
    }

    private void verifySignature(String body, String signature) {
        if (webhookSecret.isBlank() || signature == null || signature.isBlank()) {
            throw new InvalidWebhookException("Webhook signature is required");
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal(body.getBytes(StandardCharsets.UTF_8));
            byte[] supplied = HexFormat.of().parseHex(signature);
            if (!MessageDigest.isEqual(expected, supplied)) {
                throw new InvalidWebhookException("Invalid webhook signature");
            }
        } catch (IllegalArgumentException | java.security.GeneralSecurityException e) {
            throw new InvalidWebhookException("Invalid webhook signature");
        }
    }

    private String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public static class InvalidWebhookException extends RuntimeException {
        public InvalidWebhookException(String message) {
            super(message);
        }
    }

    public static class PaymentRejectedException extends RuntimeException {
        public PaymentRejectedException(String message) {
            super(message);
        }
    }
}
