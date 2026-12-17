package com.smartbank.accounting.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import com.smartbank.accounting.entity.LedgerTransaction;
import java.math.BigDecimal;
import java.util.UUID;

public record LedgerPostingRequest(
    @NotNull UUID transactionId,
    @NotNull UUID senderWalletId,
    @NotNull UUID receiverWalletId,
    @NotNull @DecimalMin("0.0001") @Digits(integer = 15, fraction = 4) BigDecimal amount,
    @NotNull @Pattern(regexp = "[A-Z]{3}") String currency,
    @NotNull LedgerTransaction.Type transactionType,
    UUID reversalOfTransactionId
) {
    public LedgerPostingRequest(
        UUID transactionId,
        UUID senderWalletId,
        UUID receiverWalletId,
        BigDecimal amount,
        String currency
    ) {
        this(transactionId, senderWalletId, receiverWalletId, amount, currency, LedgerTransaction.Type.TRANSFER, null);
    }

    public LedgerPostingRequest {
        if (transactionType == null) {
            transactionType = LedgerTransaction.Type.TRANSFER;
        }
    }
}