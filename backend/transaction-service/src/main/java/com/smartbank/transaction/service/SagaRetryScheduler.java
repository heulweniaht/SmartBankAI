package com.smartbank.transaction.service;

import com.smartbank.transaction.repository.TransactionStore;
import com.smartbank.transaction.repository.PaymentStore;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SagaRetryScheduler {
    private static final Logger log = LoggerFactory.getLogger(SagaRetryScheduler.class);
    private final TransactionStore transactions;
    private final TransferExecutionService execution;
    private final PaymentSagaService payments;
    private final PaymentStore paymentStore;

    public SagaRetryScheduler(
            TransactionStore transactions, TransferExecutionService execution,
            PaymentSagaService payments, PaymentStore paymentStore) {
        this.transactions = transactions;
        this.execution = execution;
        this.payments = payments;
        this.paymentStore = paymentStore;
    }

    @Scheduled(fixedDelayString = "${saga.retry-interval-ms:5000}")
    public void retryPendingTransfers() {
        for (UUID id : transactions.retryableTransfers(50)) {
            try {
                execution.execute(id);
            } catch (RuntimeException failure) {
                log.warn("Transfer saga retry failed for transaction {}", id);
            }
        }
        for (UUID id : paymentStore.retryablePayments(50)) {
            try {
                payments.execute(id);
            } catch (RuntimeException failure) {
                log.warn("Payment saga retry failed for transaction {}", id);
            }
        }
    }

}
