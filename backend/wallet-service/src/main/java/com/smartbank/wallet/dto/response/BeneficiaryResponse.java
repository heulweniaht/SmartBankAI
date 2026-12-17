package com.smartbank.wallet.dto.response;

import com.smartbank.wallet.entity.Beneficiary;
import java.time.Instant;
import java.util.UUID;

public record BeneficiaryResponse(
        UUID id,
        String name,
        String accountNumber,
        String bankName,
        Instant createdAt) {
    public static BeneficiaryResponse from(Beneficiary beneficiary) {
        return new BeneficiaryResponse(
                beneficiary.getId(),
                beneficiary.getName(),
                beneficiary.getAccountNumber(),
                beneficiary.getBankName(),
                beneficiary.getCreatedAt());
    }
}
