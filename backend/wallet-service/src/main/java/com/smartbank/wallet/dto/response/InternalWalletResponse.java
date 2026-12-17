package com.smartbank.wallet.dto.response;

import com.smartbank.wallet.entity.Wallet;
import java.util.UUID;

public record InternalWalletResponse(
        UUID walletId, UUID ownerUserId, String walletNumber, String currency, String state) {
    public static InternalWalletResponse from(Wallet wallet) {
        return new InternalWalletResponse(
                wallet.getId(),
                wallet.getUserId(),
                wallet.getWalletNumber(),
                wallet.getCurrency(),
                wallet.getStatus().name());
    }
}
