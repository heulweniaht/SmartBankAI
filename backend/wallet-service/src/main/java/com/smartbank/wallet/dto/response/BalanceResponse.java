package com.smartbank.wallet.dto.response;

import com.smartbank.wallet.entity.Wallet;
import java.math.BigDecimal;
import java.util.UUID;

public record BalanceResponse(UUID walletId, BigDecimal balance, String currency, String state) {
    public static BalanceResponse from(Wallet wallet) {
        return new BalanceResponse(
                wallet.getId(), wallet.getAvailableBalance(), wallet.getCurrency(), wallet.getStatus().name());
    }
}
