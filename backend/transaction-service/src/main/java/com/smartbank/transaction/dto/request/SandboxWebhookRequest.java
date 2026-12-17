package com.smartbank.transaction.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;

public record SandboxWebhookRequest(
        @NotBlank String providerReference,
        @NotBlank String status,
        @NotNull @Positive BigDecimal amount,
        @NotBlank String currency,
        @NotBlank String eventId) {
}
