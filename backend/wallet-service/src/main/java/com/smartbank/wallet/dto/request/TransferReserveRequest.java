package com.smartbank.wallet.dto.request;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

public record TransferReserveRequest(
        @NotBlank @Size(max = 100) String transferReference,
        @NotNull @Positive @Digits(integer = 18, fraction = 0) BigDecimal amount,
        @NotNull UUID receiverWalletId) {}
