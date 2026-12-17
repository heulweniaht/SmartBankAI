package com.smartbank.transaction.dto.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record PaymentOrderResponse(
        UUID transactionId,
        String provider,
        String providerReference,
        String type,
        String status,
        BigDecimal amount,
        String currency,
        String sandboxCheckoutUrl,
        OffsetDateTime createdAt) {
}
