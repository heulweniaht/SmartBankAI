package com.smartbank.transaction.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TransferRequest(
        @NotBlank @Size(max = 100) String receiverWalletNumber,
        @NotNull @Positive BigDecimal amount,
        @Size(max = 500) String description) {
}