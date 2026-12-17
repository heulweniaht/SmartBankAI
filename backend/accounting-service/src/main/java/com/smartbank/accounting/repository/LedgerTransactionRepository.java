package com.smartbank.accounting.repository;

import com.smartbank.accounting.entity.LedgerTransaction;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LedgerTransactionRepository extends JpaRepository<LedgerTransaction, UUID> {

    @Modifying
    @Query(value = """
        INSERT INTO ledger_transactions (
            transaction_id, sender_wallet_id, receiver_wallet_id, amount, currency, transaction_type,
            reversal_of_transaction_id
        )
        VALUES (
            :transactionId, :senderWalletId, :receiverWalletId, :amount, :currency, :transactionType,
            :reversalOfTransactionId
        )
        ON CONFLICT (transaction_id) DO NOTHING
        """, nativeQuery = true)
    int insertIfAbsent(
        @Param("transactionId") UUID transactionId,
        @Param("senderWalletId") UUID senderWalletId,
        @Param("receiverWalletId") UUID receiverWalletId,
        @Param("amount") BigDecimal amount,
        @Param("currency") String currency,
        @Param("transactionType") String transactionType,
        @Param("reversalOfTransactionId") UUID reversalOfTransactionId
    );
}
