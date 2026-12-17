package com.smartbank.wallet.dto.response;

import com.smartbank.wallet.entity.WalletTransfer;
import java.math.BigDecimal;
import java.util.UUID;

public record TransferOperationResponse(
        String transferReference,
        UUID senderWalletId,
        String senderWalletNumber,
        UUID receiverWalletId,
        String receiverWalletNumber,
        BigDecimal amount,
        String state) {
    public static TransferOperationResponse from(
            WalletTransfer transfer, String senderWalletNumber, String receiverWalletNumber) {
        return new TransferOperationResponse(
                transfer.getTransferReference(),
                transfer.getSenderWalletId(),
                senderWalletNumber,
                transfer.getReceiverWalletId(),
                receiverWalletNumber,
                transfer.getAmount(),
                transfer.getStatus().name());
    }
}
