package com.smartbank.transaction.outbox;

import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class OutboxPublisher {
    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);
    private final JdbcTemplate jdbc;
    private final KafkaTemplate<String, String> kafka;

    public OutboxPublisher(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    @Scheduled(fixedDelayString = "${outbox.poll-interval-ms:1000}")
    public void publishPending() {
        List<Event> events = jdbc.query("""
                SELECT id, aggregate_id, event_type, payload::text
                FROM outbox_events WHERE published_at IS NULL
                ORDER BY created_at LIMIT 50
                """, (rs, row) -> new Event(
                rs.getObject("id", UUID.class),
                rs.getObject("aggregate_id", UUID.class),
                rs.getString("event_type"),
                rs.getString("payload")));
        for (Event event : events) {
            try {
                kafka.send(event.type(), event.aggregateId().toString(), event.payload()).get();
                jdbc.update("UPDATE outbox_events SET published_at = NOW(), attempts = attempts + 1 "
                        + "WHERE id = ? AND published_at IS NULL", event.id());
            } catch (Exception failure) {
                jdbc.update("UPDATE outbox_events SET attempts = attempts + 1 WHERE id = ?", event.id());
                log.warn("Outbox publish failed for event {}", event.id());
            }
        }
    }

    private record Event(UUID id, UUID aggregateId, String type, String payload) {
    }
}