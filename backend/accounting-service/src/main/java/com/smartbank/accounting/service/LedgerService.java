package com.smartbank.accounting.service;

import com.smartbank.accounting.dto.request.LedgerPostingRequest;
import com.smartbank.accounting.dto.response.LedgerTransactionResponse;
import com.smartbank.accounting.entity.LedgerEntry;
import com.smartbank.accounting.entity.LedgerTransaction;
import com.smartbank.accounting.repository.LedgerEntryRepository;
import com.smartbank.accounting.repository.LedgerTransactionRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LedgerService {

    private final LedgerTransactionRepository transactionRepository;
    private final LedgerEntryRepository entryRepository;

    public LedgerService(
        LedgerTransactionRepository transactionRepository,
        LedgerEntryRepository entryRepository
    ) {
        this.transactionRepository = transactionRepository;
        this.entryRepository = entryRepository;
    }

    @Transactional
    public LedgerTransactionResponse post(LedgerPostingRequest request) {
        validateRequest(request);
        validateReversal(request);
        assertBalanced(request.amount(), request.amount());

        int inserted = transactionRepository.insertIfAbsent(
            request.transactionId(),
            request.senderWalletId(),
            request.receiverWalletId(),
            request.amount(),
            request.currency(),
            request.transactionType().name(),
            request.reversalOfTransactionId()
        );

        LedgerTransaction transaction = transactionRepository.findById(request.transactionId())
            .orElseThrow(() -> new IllegalStateException("Inserted ledger transaction was not found"));

        if (inserted == 0) {
            if (!matches(transaction, request)) {
                throw new LedgerConflictException("transactionId already exists with different transaction data");
            }
            return getTransaction(request.transactionId());
        }

        entryRepository.saveAllAndFlush(List.of(
            new LedgerEntry(
                UUID.randomUUID(),
                request.transactionId(),
                request.senderWalletId(),
                request.amount(),
                LedgerEntry.Side.DEBIT,
                request.currency()
            ),
            new LedgerEntry(
                UUID.randomUUID(),
                request.transactionId(),
                request.receiverWalletId(),
                request.amount(),
                LedgerEntry.Side.CREDIT,
                request.currency()
            )
        ));

        return getTransaction(request.transactionId());
    }

    @Transactional(readOnly = true)
    public LedgerTransactionResponse getTransaction(UUID transactionId) {
        LedgerTransaction transaction = transactionRepository.findById(transactionId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ledger transaction not found"));
        return LedgerTransactionResponse.from(
            transaction,
            entryRepository.findByTransactionIdOrderBySideAsc(transactionId)
        );
    }

    static void assertBalanced(BigDecimal debit, BigDecimal credit) {
        if (debit == null || credit == null || debit.compareTo(credit) != 0) {
            throw new LedgerConflictException("Ledger transaction is not balanced");
        }
    }

    private static void validateRequest(LedgerPostingRequest request) {
        if (request == null || request.transactionId() == null || request.senderWalletId() == null
            || request.receiverWalletId() == null || request.amount() == null || request.currency() == null) {
            throw new LedgerValidationException("All ledger posting fields are required");
        }
        if (request.senderWalletId().equals(request.receiverWalletId())) {
            throw new LedgerValidationException("Sender and receiver wallets must be different");
        }
        if (request.amount().signum() <= 0 || request.amount().stripTrailingZeros().scale() > 4
            || request.amount().precision() - request.amount().scale() > 15) {
            throw new LedgerValidationException("Amount must fit NUMERIC(19,4) and be positive");
        }
        if (!request.currency().matches("[A-Z]{3}")) {
            throw new LedgerValidationException("Currency must be a three-letter uppercase code");
        }
        if (request.transactionType() == LedgerTransaction.Type.REVERSAL
            && (request.reversalOfTransactionId() == null
                || request.transactionId().equals(request.reversalOfTransactionId()))) {
            throw new LedgerValidationException("A reversal requires a distinct original transactionId");
        }
        if (request.transactionType() != LedgerTransaction.Type.REVERSAL
            && request.reversalOfTransactionId() != null) {
            throw new LedgerValidationException("Only a reversal may reference an original transaction");
        }
    }

    private void validateReversal(LedgerPostingRequest request) {
        if (request.transactionType() != LedgerTransaction.Type.REVERSAL) {
            return;
        }

        LedgerTransaction original = transactionRepository.findById(request.reversalOfTransactionId())
            .orElseThrow(() -> new LedgerValidationException("Original transaction for reversal was not found"));
        if (!request.senderWalletId().equals(original.getReceiverWalletId())
            || !request.receiverWalletId().equals(original.getSenderWalletId())
            || request.amount().compareTo(original.getAmount()) != 0
            || !request.currency().equals(original.getCurrency().trim())) {
            throw new LedgerValidationException("Reversal must exactly negate the original transaction");
        }
    }

    private static boolean matches(LedgerTransaction transaction, LedgerPostingRequest request) {
        return transaction.getSenderWalletId().equals(request.senderWalletId())
            && transaction.getReceiverWalletId().equals(request.receiverWalletId())
            && transaction.getAmount().compareTo(request.amount()) == 0
            && transaction.getCurrency().trim().equals(request.currency())
            && transaction.getTransactionType() == request.transactionType()
            && java.util.Objects.equals(transaction.getReversalOfTransactionId(), request.reversalOfTransactionId());
    }
}