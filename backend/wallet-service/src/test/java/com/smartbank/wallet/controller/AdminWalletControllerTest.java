package com.smartbank.wallet.controller;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.smartbank.wallet.dto.request.WalletStateChangeRequest;
import com.smartbank.wallet.service.WalletService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class AdminWalletControllerTest {
    @Test
    void deniesNonAdminRole() {
        WalletService walletService = mock(WalletService.class);
        AdminWalletController controller = new AdminWalletController(walletService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        UUID walletId = UUID.randomUUID();

        org.mockito.Mockito.when(request.getAttribute("authenticatedRoles")).thenReturn(Set.of("ROLE_USER"));

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> controller.lock(request, walletId, new WalletStateChangeRequest("review")));

        org.junit.jupiter.api.Assertions.assertEquals(403, error.getStatusCode().value());
    }

    @Test
    void allowsAdminRoleAndUsesAdminSubjectForAudit() {
        WalletService walletService = mock(WalletService.class);
        AdminWalletController controller = new AdminWalletController(walletService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        UUID adminId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        org.mockito.Mockito.when(request.getAttribute("authenticatedRoles")).thenReturn(Set.of("ROLE_ADMIN"));
        org.mockito.Mockito.when(request.getAttribute("authenticatedUserId")).thenReturn(adminId);

        controller.lock(request, walletId, new WalletStateChangeRequest("review"));

        verify(walletService).lockWallet(adminId, walletId, "review");
    }
}
