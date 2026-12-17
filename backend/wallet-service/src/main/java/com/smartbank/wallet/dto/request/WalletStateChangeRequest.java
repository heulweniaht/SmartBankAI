package com.smartbank.wallet.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record WalletStateChangeRequest(@NotBlank @Size(max = 500) String reason) {}
