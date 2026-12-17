package com.smartbank.transaction.client;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class FraudDetectionClient {
    private final RestClient client;

    public FraudDetectionClient(@Qualifier("aiRestClient") RestClient client) {
        this.client = client;
    }

    public Assessment assess(
            UUID transactionId,
            BigDecimal amount,
            BigDecimal senderBalance,
            BigDecimal receiverBalance,
            String description) {
        try {
            Assessment result = client.post()
                    .uri("/predict")
                    .body(new PredictionRequest(
                            transactionId.toString(),
                            amount,
                            senderBalance,
                            senderBalance.subtract(amount),
                            receiverBalance,
                            receiverBalance.add(amount),
                            "TRANSFER",
                            1,
                            description == null ? "" : description))
                    .retrieve()
                    .body(Assessment.class);
            return result == null ? Assessment.unknown(transactionId) : result;
        } catch (RuntimeException unavailable) {
            return Assessment.unknown(transactionId);
        }
    }

    public record PredictionRequest(
            @JsonProperty("transaction_id") String transactionId,
            BigDecimal amount,
            @JsonProperty("sender_old_balance") BigDecimal senderOldBalance,
            @JsonProperty("sender_new_balance") BigDecimal senderNewBalance,
            @JsonProperty("receiver_old_balance") BigDecimal receiverOldBalance,
            @JsonProperty("receiver_new_balance") BigDecimal receiverNewBalance,
            @JsonProperty("transaction_type") String transactionType,
            int step,
            String description) {
    }

    public record Assessment(
            @JsonProperty("transaction_id") String transactionId,
            @JsonProperty("fraud_probability") BigDecimal fraudProbability,
            @JsonProperty("risk_level") String riskLevel,
            @JsonProperty("model_version") String modelVersion) {
        public static Assessment unknown(UUID transactionId) {
            return new Assessment(transactionId.toString(), BigDecimal.ZERO, "UNKNOWN", "unavailable");
        }
    }
}