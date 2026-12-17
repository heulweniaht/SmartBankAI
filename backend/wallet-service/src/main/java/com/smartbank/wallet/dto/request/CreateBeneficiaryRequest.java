package com.smartbank.wallet.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateBeneficiaryRequest(
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(max = 50) String accountNumber,
        @Size(max = 100) String bankName) {}
