package com.smartbank.accounting.dto.response;

import com.smartbank.accounting.entity.LedgerEntry;
import com.smartbank.accounting.entity.LedgerTransaction;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record LedgerTransactionResponse(
    UUID transactionId,
    UUID senderWalletId,
    UUID receiverWalletId,
    BigDecimal amount,
    String currency,
    LedgerTransaction.Type transactionType,
    UUID reversalOfTransactionId,
    OffsetDateTime createdAt,
    List<LedgerEntryResponse> entries
) {
    public static LedgerTransactionResponse from(LedgerTransaction transaction, List<LedgerEntry> entries) {
        return new LedgerTransactionResponse(
            transaction.getTransactionId(),
            transaction.getSenderWalletId(),
            transaction.getReceiverWalletId(),
            transaction.getAmount(),
            transaction.getCurrency(),
            transaction.getTransactionType(),
            transaction.getReversalOfTransactionId(),
            transaction.getCreatedAt(),
            entries.stream().map(LedgerEntryResponse::from).toList()
        );
    }
}
