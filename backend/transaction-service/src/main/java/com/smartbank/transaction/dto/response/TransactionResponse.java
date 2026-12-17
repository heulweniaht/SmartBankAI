package com.smartbank.transaction.dto.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record TransactionResponse(
        UUID transactionId,
        String referenceNumber,
        String type,
        String status,
        UUID senderWalletId,
        UUID receiverWalletId,
        BigDecimal amount,
        String currency,
        String fraudRiskLevel,
        BigDecimal fraudProbability,
        String description,
        String failureCode,
        OffsetDateTime createdAt,
        OffsetDateTime completedAt) {
}