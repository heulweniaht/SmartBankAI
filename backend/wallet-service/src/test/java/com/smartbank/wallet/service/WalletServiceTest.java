package com.smartbank.wallet.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.smartbank.wallet.dto.request.TransferReserveRequest;
import com.smartbank.wallet.entity.Wallet;
import com.smartbank.wallet.entity.WalletState;
import com.smartbank.wallet.entity.WalletTransfer;
import com.smartbank.wallet.entity.WalletTransferState;
import com.smartbank.wallet.repository.BeneficiaryRepository;
import com.smartbank.wallet.repository.WalletRepository;
import com.smartbank.wallet.repository.WalletStateAuditRepository;
import com.smartbank.wallet.repository.WalletTransferRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class WalletServiceTest {
    private WalletRepository walletRepository;
    private WalletTransferRepository transferRepository;
    private WalletStateAuditRepository stateAuditRepository;
    private WalletService walletService;

    @BeforeEach
    void setUp() {
        walletRepository = org.mockito.Mockito.mock(WalletRepository.class);
        transferRepository = org.mockito.Mockito.mock(WalletTransferRepository.class);
        stateAuditRepository = org.mockito.Mockito.mock(WalletStateAuditRepository.class);
        walletService = new WalletService(
                walletRepository,
                org.mockito.Mockito.mock(BeneficiaryRepository.class),
                transferRepository,
                stateAuditRepository);
    }

    @Test
    void reserveIsIdempotentForSameTransferReference() {
        UUID senderId = UUID.randomUUID();
        UUID receiverId = UUID.randomUUID();
        Wallet sender = wallet(senderId, BigDecimal.valueOf(100));
        Wallet receiver = wallet(receiverId, BigDecimal.ZERO);
        String reference = "transfer-123";
        TransferReserveRequest request =
                new TransferReserveRequest(reference, BigDecimal.valueOf(30), receiverId);
        WalletTransfer[] savedTransfer = new WalletTransfer[1];

        when(walletRepository.findAllByIdsForUpdate(any())).thenReturn(List.of(sender, receiver));
        when(walletRepository.findById(senderId)).thenReturn(Optional.of(sender));
        when(walletRepository.findById(receiverId)).thenReturn(Optional.of(receiver));
        when(transferRepository.findByTransferReference(reference))
                .thenAnswer(invocation -> savedTransfer[0] == null
                        ? Optional.empty()
                        : Optional.of(savedTransfer[0]));
        when(transferRepository.save(any(WalletTransfer.class))).thenAnswer(invocation -> {
            savedTransfer[0] = invocation.getArgument(0);
            return savedTransfer[0];
        });
        when(transferRepository.findByReferenceForUpdate(reference))
                .thenAnswer(invocation -> Optional.ofNullable(savedTransfer[0]));

        walletService.reserve(senderId, request);
        walletService.reserve(senderId, request);

        assertEquals(BigDecimal.valueOf(70), sender.getAvailableBalance());
        assertEquals(BigDecimal.valueOf(100), sender.getBalance());
        assertEquals(BigDecimal.valueOf(30), sender.getReservedBalance());
        assertEquals(WalletTransferState.RESERVED, savedTransfer[0].getStatus());
        verify(transferRepository, times(1)).save(any(WalletTransfer.class));
    }

    @Test
    void commitCreditsReceiverOnlyOnce() {
        UUID senderId = UUID.randomUUID();
        UUID receiverId = UUID.randomUUID();
        String reference = "transfer-456";
        Wallet receiver = wallet(receiverId, BigDecimal.ZERO);
        WalletTransfer transfer =
                new WalletTransfer(reference, senderId, receiverId, BigDecimal.valueOf(25));

        Wallet sender = wallet(senderId, BigDecimal.valueOf(25));
        sender.reserve(BigDecimal.valueOf(25));
        when(transferRepository.findByReferenceForUpdate(reference))
                .thenReturn(Optional.of(transfer), Optional.of(transfer));
        when(walletRepository.findAllByIdsForUpdate(any())).thenReturn(List.of(sender, receiver));
        when(walletRepository.findById(senderId)).thenReturn(Optional.of(sender));
        when(walletRepository.findById(receiverId)).thenReturn(Optional.of(receiver));

        walletService.commit(senderId, reference);
        walletService.commit(senderId, reference);

        assertEquals(BigDecimal.valueOf(25), receiver.getBalance());
        assertEquals(BigDecimal.ZERO, sender.getBalance());
        assertEquals(BigDecimal.ZERO, sender.getReservedBalance());
        assertEquals(WalletTransferState.COMMITTED, transfer.getStatus());
        verify(walletRepository, times(1)).findAllByIdsForUpdate(any());
    }

    @Test
    void lockCreatesAuditAndChangesState() {
        UUID walletId = UUID.randomUUID();
        Wallet wallet = wallet(walletId, BigDecimal.ZERO);
        when(walletRepository.findByIdForUpdate(walletId)).thenReturn(Optional.of(wallet));

        walletService.lockWallet(UUID.randomUUID(), walletId, "Fraud review");

        assertEquals(WalletState.LOCKED, wallet.getStatus());
        verify(stateAuditRepository).save(any());
    }

    @Test
    void reserveRejectsInsufficientBalance() {
        UUID senderId = UUID.randomUUID();
        UUID receiverId = UUID.randomUUID();
        Wallet sender = wallet(senderId, BigDecimal.TEN);
        when(walletRepository.findAllByIdsForUpdate(any()))
                .thenReturn(List.of(sender, wallet(receiverId, BigDecimal.ZERO)));
        when(transferRepository.findByTransferReference("transfer-low")).thenReturn(Optional.empty());

        assertThrows(
                ResponseStatusException.class,
                () -> walletService.reserve(
                        senderId,
                        new TransferReserveRequest(
                                "transfer-low", BigDecimal.valueOf(20), receiverId)));
        assertEquals(BigDecimal.TEN, sender.getBalance());
    }

    @Test
    void lockRejectsWalletThatIsNotActive() {
        UUID walletId = UUID.randomUUID();
        Wallet wallet = wallet(walletId, BigDecimal.ZERO);
        wallet.setStatus(WalletState.CLOSED);
        when(walletRepository.findByIdForUpdate(walletId)).thenReturn(Optional.of(wallet));

        assertThrows(
                ResponseStatusException.class,
                () -> walletService.lockWallet(UUID.randomUUID(), walletId, "Review"));
        verify(stateAuditRepository, times(0)).save(any());
    }

    @Test
    void releaseRestoresFundsToAvailableBalance() {
        UUID senderId = UUID.randomUUID();
        UUID receiverId = UUID.randomUUID();
        String reference = "transfer-release";
        Wallet sender = wallet(senderId, BigDecimal.valueOf(40));
        sender.reserve(BigDecimal.valueOf(15));
        Wallet receiver = wallet(receiverId, BigDecimal.ZERO);
        WalletTransfer transfer =
                new WalletTransfer(reference, senderId, receiverId, BigDecimal.valueOf(15));
        when(transferRepository.findByReferenceForUpdate(reference)).thenReturn(Optional.of(transfer));
        when(walletRepository.findByIdForUpdate(senderId)).thenReturn(Optional.of(sender));
        when(walletRepository.findById(receiverId)).thenReturn(Optional.of(receiver));

        walletService.release(senderId, reference);

        assertEquals(BigDecimal.valueOf(40), sender.getAvailableBalance());
        assertEquals(BigDecimal.valueOf(40), sender.getBalance());
        assertEquals(BigDecimal.ZERO, sender.getReservedBalance());
        assertEquals(WalletTransferState.RELEASED, transfer.getStatus());
    }

    private Wallet wallet(UUID id, BigDecimal balance) {
        Wallet wallet = new Wallet(UUID.randomUUID(), id.toString());
        ReflectionTestUtils.setField(wallet, "id", id);
        wallet.credit(balance);
        return wallet;
    }
}
