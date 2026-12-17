package com.smartbank.transaction.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record Transaction(
        UUID id,
        String referenceNumber,
        UUID userId,
        UUID senderUserId,
        UUID receiverUserId,
        UUID senderWalletId,
        UUID receiverWalletId,
        String receiverWalletNumber,
        String idempotencyKey,
        BigDecimal amount,
        String currency,
        String type,
        String status,
        String workflowStage,
        String fraudRiskLevel,
        BigDecimal fraudProbability,
        String description,
        String failureCode,
        OffsetDateTime createdAt,
        OffsetDateTime completedAt) {
}