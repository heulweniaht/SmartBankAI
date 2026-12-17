package com.smartbank.wallet.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TransferReferenceRequest(
        @NotBlank @Size(max = 100) String transferReference) {}
