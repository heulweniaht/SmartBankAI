package com.smartbank.transaction.service;

import com.smartbank.transaction.client.AccountingClient;
import com.smartbank.transaction.client.FraudDetectionClient;
import com.smartbank.transaction.client.WalletInternalClient;
import com.smartbank.transaction.client.WalletInternalClient.Reservation;
import com.smartbank.transaction.client.WalletInternalClient.WalletSnapshot;
import com.smartbank.transaction.dto.response.TransactionResponse;
import com.smartbank.transaction.entity.Transaction;
import com.smartbank.transaction.repository.OutboxStore;
import com.smartbank.transaction.repository.TransactionStore;
import java.util.UUID;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientResponseException;

@Service
public class TransferExecutionService {
    private final TransactionStore transactions;
    private final WalletInternalClient wallets;
    private final AccountingClient accounting;
    private final FraudDetectionClient fraud;
    private final OutboxStore outbox;

    public TransferExecutionService(
            TransactionStore transactions,
            WalletInternalClient wallets,
            AccountingClient accounting,
            FraudDetectionClient fraud,
            OutboxStore outbox) {
        this.transactions = transactions;
        this.wallets = wallets;
        this.accounting = accounting;
        this.fraud = fraud;
        this.outbox = outbox;
    }

    @Transactional
    public Transaction execute(UUID transactionId) {
        return executeLocked(transactionId, false);
    }

    @Transactional
    public Transaction approveFlagged(UUID transactionId) {
        return executeLocked(transactionId, true);
    }

    private Transaction executeLocked(UUID transactionId, boolean adminApproved) {
        Transaction transaction = transactions.lock(transactionId);
        if ("COMPLETED".equals(transaction.status())
                || "FAILED".equals(transaction.status())
                || ("FLAGGED".equals(transaction.status()) && !adminApproved)) {
            return transaction;
        }
        if ("RELEASE_PENDING".equals(transaction.workflowStage())) {
            try {
                wallets.release(transactionId);
                transactions.markFailed(transactionId, "LEDGER_REJECTED");
            } catch (RuntimeException releaseFailure) {
                return transactions.lock(transactionId);
            }
            return transactions.lock(transactionId);
        }

        WalletSnapshot sender;
        WalletSnapshot receiver;
        try {
            sender = "FLAGGED".equals(transaction.status())
                    ? wallets.walletById(transaction.senderWalletId())
                    : wallets.walletForUser(transaction.senderUserId());
            receiver = "FLAGGED".equals(transaction.status())
                    ? wallets.walletById(transaction.receiverWalletId())
                    : wallets.walletByNumber(transaction.receiverWalletNumber());
        } catch (RestClientResponseException e) {
            if (isClientError(e.getStatusCode())) {
                transactions.markFailed(transactionId, "WALLET_LOOKUP_FAILED");
                return transactions.lock(transactionId);
            }
            transactions.markStage(transactionId, "WALLET_LOOKUP_PENDING");
            return transactions.lock(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "WALLET_LOOKUP_PENDING");
            return transactions.lock(transactionId);
        }

        if (sender == null || receiver == null || sender.walletId() == null || receiver.walletId() == null) {
            transactions.markFailed(transactionId, "WALLET_NOT_FOUND");
            return transactions.lock(transactionId);
        }
        if (!"ACTIVE".equalsIgnoreCase(sender.status()) || !"ACTIVE".equalsIgnoreCase(receiver.status())) {
            transactions.markFailed(transactionId, "WALLET_INACTIVE");
            return transactions.lock(transactionId);
        }
        if (sender.walletId().equals(receiver.walletId())) {
            transactions.markFailed(transactionId, "SAME_WALLET");
            return transactions.lock(transactionId);
        }
        String currency = sender.currency() == null ? "VND" : sender.currency();
        if (!currency.equalsIgnoreCase(receiver.currency() == null ? "VND" : receiver.currency())) {
            transactions.markFailed(transactionId, "CURRENCY_MISMATCH");
            return transactions.lock(transactionId);
        }

        String risk = transaction.fraudRiskLevel();
        java.math.BigDecimal probability = transaction.fraudProbability();
        if (risk == null) {
            FraudDetectionClient.Assessment assessment = fraud.assess(
                    transactionId, transaction.amount(), sender.balance(), receiver.balance(), transaction.description());
            risk = normalizeRisk(assessment.riskLevel());
            probability = assessment.fraudProbability() == null
                    ? java.math.BigDecimal.ZERO : assessment.fraudProbability();
        }
        transactions.resolveParticipants(transactionId, sender.walletId(), receiver.walletId(),
                receiver.userId(), risk, probability);

        Reservation reservation = new Reservation(
                sender.walletId(), receiver.walletId(), transaction.amount(),
                transaction.referenceNumber(), transaction.idempotencyKey(), currency);
        boolean alreadyReserved = java.util.Set.of(
                "RESERVED_AWAITING_REVIEW", "RESERVED", "LEDGER_PENDING", "LEDGER_POSTED", "COMMIT_PENDING")
                .contains(transaction.workflowStage());
        if (!alreadyReserved) {
            try {
                wallets.reserve(transactionId, reservation);
            } catch (RestClientResponseException e) {
                if (isClientError(e.getStatusCode())) {
                    transactions.markFailed(transactionId, "WALLET_RESERVATION_REJECTED");
                } else {
                    transactions.markStage(transactionId, "RESERVATION_PENDING");
                }
                return transactions.lock(transactionId);
            } catch (RuntimeException e) {
                transactions.markStage(transactionId, "RESERVATION_PENDING");
                return transactions.lock(transactionId);
            }
            transactions.markStage(transactionId, "RESERVED");
        }

        if ("HIGH".equals(risk) && !adminApproved) {
            transactions.markFlagged(transactionId, "RESERVED_AWAITING_REVIEW");
            return transactions.lock(transactionId);
        }

        try {
            accounting.postTransfer(transactionId, sender.walletId(), receiver.walletId(),
                    transaction.amount(), currency);
        } catch (RestClientResponseException e) {
            if (isClientError(e.getStatusCode())) {
                try {
                    wallets.release(transactionId);
                    transactions.markFailed(transactionId, "LEDGER_REJECTED");
                } catch (RuntimeException releaseFailure) {
                    transactions.markStage(transactionId, "RELEASE_PENDING");
                }
            } else {
                transactions.markStage(transactionId, "LEDGER_PENDING");
            }
            return transactions.lock(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "LEDGER_PENDING");
            return transactions.lock(transactionId);
        }
        transactions.markStage(transactionId, "LEDGER_POSTED");

        try {
            wallets.commit(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "COMMIT_PENDING");
            return transactions.lock(transactionId);
        }

        transactions.markCompleted(transactionId);
        Transaction completed = transactions.lock(transactionId);
        outbox.addCompleted(toResponse(completed));
        return completed;
    }

    @Transactional
    public Transaction rejectFlagged(UUID transactionId) {
        Transaction transaction = transactions.lock(transactionId);
        if (!"FLAGGED".equals(transaction.status())) {
            return transaction;
        }
        try {
            wallets.release(transactionId);
        } catch (RuntimeException e) {
            transactions.markStage(transactionId, "RELEASE_PENDING");
            return transactions.lock(transactionId);
        }
        transactions.markFailed(transactionId, "ADMIN_REJECTED");
        return transactions.lock(transactionId);
    }

    private boolean isClientError(HttpStatusCode status) {
        return status.is4xxClientError();
    }

    private String normalizeRisk(String risk) {
        return risk != null && java.util.Set.of("LOW", "MEDIUM", "HIGH").contains(risk.toUpperCase())
                ? risk.toUpperCase() : "UNKNOWN";
    }

    public static TransactionResponse toResponse(Transaction transaction) {
        return new TransactionResponse(
                transaction.id(), transaction.referenceNumber(), transaction.type(), transaction.status(),
                transaction.senderWalletId(), transaction.receiverWalletId(), transaction.amount(),
                transaction.currency(), transaction.fraudRiskLevel(), transaction.fraudProbability(),
                transaction.description(), transaction.failureCode(), transaction.createdAt(), transaction.completedAt());
    }
}
