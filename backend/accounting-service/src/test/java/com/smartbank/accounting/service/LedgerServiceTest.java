package com.smartbank.accounting.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.smartbank.accounting.dto.request.LedgerPostingRequest;
import com.smartbank.accounting.entity.LedgerEntry;
import com.smartbank.accounting.entity.LedgerTransaction;
import com.smartbank.accounting.repository.LedgerEntryRepository;
import com.smartbank.accounting.repository.LedgerTransactionRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LedgerServiceTest {

    @Mock
    private LedgerTransactionRepository transactionRepository;

    @Mock
    private LedgerEntryRepository entryRepository;

    @InjectMocks
    private LedgerService ledgerService;

    @Test
    void postPersistsEqualDebitAndCreditAndReturnsEntries() {
        LedgerPostingRequest request = request("12.3400", "USD");
        LedgerTransaction transaction = transaction(request);
        when(transaction.getTransactionType()).thenReturn(request.transactionType());
        when(transaction.getReversalOfTransactionId()).thenReturn(null);
        when(transactionRepository.insertIfAbsent(
            request.transactionId(), request.senderWalletId(), request.receiverWalletId(),
            request.amount(), request.currency(), request.transactionType().name(), request.reversalOfTransactionId()
        )).thenReturn(1);
        when(transactionRepository.findById(request.transactionId())).thenReturn(Optional.of(transaction));
        when(entryRepository.findByTransactionIdOrderBySideAsc(request.transactionId()))
            .thenReturn(List.of(entry(request, LedgerEntry.Side.DEBIT), entry(request, LedgerEntry.Side.CREDIT)));

        var response = ledgerService.post(request);

        ArgumentCaptor<List<LedgerEntry>> entries = ArgumentCaptor.forClass(List.class);
        verify(entryRepository).saveAllAndFlush(entries.capture());
        assertEquals(2, entries.getValue().size());
        assertEquals(new BigDecimal("12.3400"), entries.getValue().get(0).getAmount());
        assertEquals(entries.getValue().get(0).getAmount(), entries.getValue().get(1).getAmount());
        assertEquals(LedgerEntry.Side.DEBIT, entries.getValue().get(0).getSide());
        assertEquals(request.senderWalletId(), entries.getValue().get(0).getWalletId());
        assertEquals(LedgerEntry.Side.CREDIT, entries.getValue().get(1).getSide());
        assertEquals(request.receiverWalletId(), entries.getValue().get(1).getWalletId());
        assertEquals(2, response.entries().size());
    }

    @Test
    void retryWithSameTransactionIdAndPayloadDoesNotWriteDuplicateEntries() {
        LedgerPostingRequest request = request("12.34", "USD");
        LedgerTransaction existing = transaction(request);
        when(existing.getTransactionType()).thenReturn(request.transactionType());
        when(existing.getReversalOfTransactionId()).thenReturn(null);
        when(existing.getTransactionId()).thenReturn(request.transactionId());
        when(transactionRepository.insertIfAbsent(
            request.transactionId(), request.senderWalletId(), request.receiverWalletId(),
            request.amount(), request.currency(), request.transactionType().name(), request.reversalOfTransactionId()
        )).thenReturn(0);
        when(transactionRepository.findById(request.transactionId())).thenReturn(Optional.of(existing));
        when(entryRepository.findByTransactionIdOrderBySideAsc(request.transactionId()))
            .thenReturn(List.of(entry(request, LedgerEntry.Side.DEBIT), entry(request, LedgerEntry.Side.CREDIT)));

        var response = ledgerService.post(request);

        verify(entryRepository, never()).saveAllAndFlush(anyList());
        assertEquals(request.transactionId(), response.transactionId());
        assertEquals(2, response.entries().size());
    }

    @Test
    void retryWithDifferentPayloadIsRejected() {
        LedgerPostingRequest request = request("12.34", "USD");
        LedgerPostingRequest original = new LedgerPostingRequest(
            request.transactionId(), request.senderWalletId(), request.receiverWalletId(),
            new BigDecimal("10.00"), request.currency()
        );
        LedgerTransaction existing = mock(LedgerTransaction.class);
        when(existing.getSenderWalletId()).thenReturn(original.senderWalletId());
        when(existing.getReceiverWalletId()).thenReturn(original.receiverWalletId());
        when(existing.getAmount()).thenReturn(original.amount());
        when(transactionRepository.insertIfAbsent(
            request.transactionId(), request.senderWalletId(), request.receiverWalletId(),
            request.amount(), request.currency(), request.transactionType().name(), request.reversalOfTransactionId()
        )).thenReturn(0);
        when(transactionRepository.findById(request.transactionId())).thenReturn(Optional.of(existing));

        assertThrows(LedgerConflictException.class, () -> ledgerService.post(request));
        verify(entryRepository, never()).saveAllAndFlush(anyList());
    }

    @Test
    void rejectsUnbalancedAmountsAndAcceptsEqualAmounts() {
        assertThrows(
            LedgerConflictException.class,
            () -> LedgerService.assertBalanced(new BigDecimal("1.00"), new BigDecimal("0.99"))
        );
        assertDoesNotThrow(
            () -> LedgerService.assertBalanced(new BigDecimal("1.0"), new BigDecimal("1.00"))
        );
    }

    @Test
    void reversalUsesNewTransactionIdAndOppositeWalletLegs() {
        LedgerPostingRequest originalRequest = request("2.50", "EUR");
        LedgerTransaction original = transaction(originalRequest);
        LedgerPostingRequest reversal = new LedgerPostingRequest(
            UUID.randomUUID(),
            originalRequest.receiverWalletId(),
            originalRequest.senderWalletId(),
            originalRequest.amount(),
            originalRequest.currency(),
            LedgerTransaction.Type.REVERSAL,
            originalRequest.transactionId()
        );
        LedgerTransaction storedReversal = transaction(reversal);
        when(storedReversal.getTransactionType()).thenReturn(LedgerTransaction.Type.REVERSAL);
        when(storedReversal.getReversalOfTransactionId()).thenReturn(originalRequest.transactionId());
        when(transactionRepository.findById(originalRequest.transactionId())).thenReturn(Optional.of(original));
        when(transactionRepository.insertIfAbsent(
            reversal.transactionId(), reversal.senderWalletId(), reversal.receiverWalletId(),
            reversal.amount(), reversal.currency(), reversal.transactionType().name(), reversal.reversalOfTransactionId()
        )).thenReturn(1);
        when(transactionRepository.findById(reversal.transactionId())).thenReturn(Optional.of(storedReversal));
        when(entryRepository.findByTransactionIdOrderBySideAsc(reversal.transactionId()))
            .thenReturn(List.of(entry(reversal, LedgerEntry.Side.DEBIT), entry(reversal, LedgerEntry.Side.CREDIT)));

        ledgerService.post(reversal);

        ArgumentCaptor<List<LedgerEntry>> entries = ArgumentCaptor.forClass(List.class);
        verify(entryRepository).saveAllAndFlush(entries.capture());
        assertEquals(originalRequest.receiverWalletId(), entries.getValue().get(0).getWalletId());
        assertEquals(originalRequest.senderWalletId(), entries.getValue().get(1).getWalletId());
    }

    @Test
    void acceptsDepositAndWithdrawalPostings() {
        for (LedgerTransaction.Type type : List.of(
            LedgerTransaction.Type.DEPOSIT,
            LedgerTransaction.Type.WITHDRAWAL
        )) {
            LedgerPostingRequest request = new LedgerPostingRequest(
                UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                new BigDecimal("5.00"), "USD", type, null
            );
            LedgerTransaction transaction = transaction(request);
            when(transaction.getTransactionType()).thenReturn(type);
            when(transaction.getReversalOfTransactionId()).thenReturn(null);
            when(transactionRepository.insertIfAbsent(
                request.transactionId(), request.senderWalletId(), request.receiverWalletId(),
                request.amount(), request.currency(), type.name(), null
            )).thenReturn(1);
            when(transactionRepository.findById(request.transactionId())).thenReturn(Optional.of(transaction));
            when(entryRepository.findByTransactionIdOrderBySideAsc(request.transactionId()))
                .thenReturn(List.of(entry(request, LedgerEntry.Side.DEBIT), entry(request, LedgerEntry.Side.CREDIT)));

            ledgerService.post(request);
        }

        ArgumentCaptor<List<LedgerEntry>> entries = ArgumentCaptor.forClass(List.class);
        verify(entryRepository, times(2)).saveAllAndFlush(entries.capture());
        assertEquals(2, entries.getAllValues().size());
        assertEquals(LedgerEntry.Side.DEBIT, entries.getAllValues().get(0).get(0).getSide());
        assertEquals(LedgerEntry.Side.CREDIT, entries.getAllValues().get(0).get(1).getSide());
    }

    private static LedgerPostingRequest request(String amount, String currency) {
        return new LedgerPostingRequest(
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            new BigDecimal(amount),
            currency
        );
    }

    private static LedgerTransaction transaction(LedgerPostingRequest request) {
        LedgerTransaction transaction = mock(LedgerTransaction.class);
        when(transaction.getSenderWalletId()).thenReturn(request.senderWalletId());
        when(transaction.getReceiverWalletId()).thenReturn(request.receiverWalletId());
        when(transaction.getAmount()).thenReturn(request.amount());
        when(transaction.getCurrency()).thenReturn(request.currency());
        return transaction;
    }

    private static LedgerEntry entry(LedgerPostingRequest request, LedgerEntry.Side side) {
        return new LedgerEntry(
            UUID.randomUUID(), request.transactionId(),
            side == LedgerEntry.Side.DEBIT ? request.senderWalletId() : request.receiverWalletId(),
            request.amount(), side, request.currency()
        );
    }
}
