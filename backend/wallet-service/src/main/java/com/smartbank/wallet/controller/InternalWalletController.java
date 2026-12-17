package com.smartbank.wallet.controller;

import com.smartbank.wallet.dto.request.TransferReferenceRequest;
import com.smartbank.wallet.dto.request.TransferReserveRequest;
import com.smartbank.wallet.dto.response.InternalWalletResponse;
import com.smartbank.wallet.dto.response.TransferOperationResponse;
import com.smartbank.wallet.service.WalletService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/wallets")
public class InternalWalletController {
    private final WalletService walletService;

    public InternalWalletController(WalletService walletService) {
        this.walletService = walletService;
    }

    @GetMapping("/by-number/{walletNumber}")
    public InternalWalletResponse findByNumber(@PathVariable String walletNumber) {
        return walletService.findInternalWallet(walletNumber);
    }

    @PostMapping("/{walletId}/reserve")
    public TransferOperationResponse reserve(
            @PathVariable UUID walletId, @Valid @RequestBody TransferReserveRequest request) {
        return walletService.reserve(walletId, request);
    }

    @PostMapping("/{walletId}/commit")
    public TransferOperationResponse commit(
            @PathVariable UUID walletId, @Valid @RequestBody TransferReferenceRequest request) {
        return walletService.commit(walletId, request.transferReference());
    }

    @PostMapping("/{walletId}/release")
    public TransferOperationResponse release(
            @PathVariable UUID walletId, @Valid @RequestBody TransferReferenceRequest request) {
        return walletService.release(walletId, request.transferReference());
    }
}
