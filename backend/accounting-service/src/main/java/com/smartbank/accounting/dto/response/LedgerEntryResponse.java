package com.smartbank.accounting.dto.response;

import com.smartbank.accounting.entity.LedgerEntry;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record LedgerEntryResponse(
    UUID id,
    UUID transactionId,
    UUID walletId,
    BigDecimal amount,
    LedgerEntry.Side side,
    String currency,
    OffsetDateTime createdAt
) {
    public static LedgerEntryResponse from(LedgerEntry entry) {
        return new LedgerEntryResponse(
            entry.getId(),
            entry.getTransactionId(),
            entry.getWalletId(),
            entry.getAmount(),
            entry.getSide(),
            entry.getCurrency(),
            entry.getCreatedAt()
        );
    }
}