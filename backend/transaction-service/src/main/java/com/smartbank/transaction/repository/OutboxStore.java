package com.smartbank.transaction.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartbank.transaction.dto.response.TransactionResponse;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class OutboxStore {
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public OutboxStore(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    public void addCompleted(TransactionResponse transaction) {
        try {
            jdbc.update("""
                    INSERT INTO outbox_events (id, aggregate_id, event_type, payload)
                    VALUES (?, ?, 'transaction.completed', CAST(? AS jsonb))
                    """, UUID.randomUUID(), transaction.transactionId(), objectMapper.writeValueAsString(transaction));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not serialize transaction event", e);
        }
    }
}
