package com.smartbank.wallet.controller;

import com.smartbank.wallet.dto.request.WalletStateChangeRequest;
import com.smartbank.wallet.dto.response.WalletResponse;
import com.smartbank.wallet.service.WalletService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/wallets")
public class AdminWalletController {
    private final WalletService walletService;

    public AdminWalletController(WalletService walletService) {
        this.walletService = walletService;
    }

    @PostMapping("/{walletId}/lock")
    public WalletResponse lock(
            HttpServletRequest request,
            @PathVariable UUID walletId,
            @Valid @RequestBody WalletStateChangeRequest body) {
        return walletService.lockWallet(adminId(request), walletId, body.reason());
    }

    @PostMapping("/{walletId}/unlock")
    public WalletResponse unlock(
            HttpServletRequest request,
            @PathVariable UUID walletId,
            @Valid @RequestBody WalletStateChangeRequest body) {
        return walletService.unlockWallet(adminId(request), walletId, body.reason());
    }

    private UUID adminId(HttpServletRequest request) {
        Object rolesAttribute = request.getAttribute("authenticatedRoles");
        if (!(rolesAttribute instanceof Set<?> roles) || !roles.contains("ROLE_ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ROLE_ADMIN is required");
        }
        return (UUID) request.getAttribute("authenticatedUserId");
    }
}
