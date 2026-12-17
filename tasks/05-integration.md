# Phase 5 — Event Architecture

> **Mục tiêu:** Đảm bảo event delivery đúng "at-least-once", hệ thống resilient khi có failure, Redis cho performance.
> Prerequisite: Phase 3 phải complete — cần biết đầy đủ event types từ Transfer, Deposit, Withdrawal.

---

## Task 11: Transactional Outbox + Kafka Event Processing

**Status:** ⬜ TODO

**Objective:** Đảm bảo không mất event, consumer xử lý idempotently

### Background: Tại sao cần Outbox Pattern?

**Vấn đề:** Nếu publish Kafka _sau_ DB commit, app có thể crash giữa hai bước → DB committed nhưng event không được publish.

**Giải pháp:** Ghi `outbox_events` trong cùng DB transaction với business logic. Poller đọc và publish Kafka. Tính nhất quán được đảm bảo bởi DB transaction, không cần 2PC.

### Implementation

**Outbox Writer** (đã có placeholder từ Task 6, 7, 8):

```java
// Gọi trong cùng @Transactional với business logic
outboxEventRepository.save(OutboxEvent.builder()
    .aggregateType("Transaction")
    .aggregateId(transaction.getId().toString())
    .eventType("transaction.completed")
    .payload(objectMapper.writeValueAsString(payload))
    .build());
// published_at = NULL khi mới tạo
```

**Outbox Poller** (Scheduled task):

```java
@Scheduled(fixedDelay = 1000)  // mỗi 1 giây
@Transactional
void pollAndPublish() {
    // SELECT ... WHERE published_at IS NULL
    // ORDER BY created_at ASC LIMIT 100
    // FOR UPDATE SKIP LOCKED  ← quan trọng: cho phép chạy nhiều instance
    
    for (OutboxEvent event : unpublishedEvents) {
        kafkaTemplate.send(topicFor(event.getEventType()), event.getAggregateId(), event.getPayload());
        event.setPublishedAt(Instant.now());
        // Update ngay sau publish
    }
}
```

**Kafka Topics & Event Schemas:**

```
Topic: transaction.completed
Payload: {
  "eventId": "uuid",
  "eventType": "transaction.completed",
  "transactionId": "uuid",
  "type": "TRANSFER",
  "amount": 1000000,
  "currency": "VND",
  "senderWalletId": "uuid",
  "receiverWalletId": "uuid",
  "senderId": "uuid",
  "receiverId": "uuid",
  "fraudRiskLevel": "LOW",
  "occurredAt": "2026-12-13T21:00:00Z"
}

Topic: transaction.flagged
Payload: {
  "eventId": "uuid",
  "eventType": "transaction.flagged",
  "transactionId": "uuid",
  "fraudAlertId": "uuid",
  "riskLevel": "HIGH",
  "fraudProbability": 0.85,
  "occurredAt": "2026-12-13T21:00:00Z"
}

Topic: payment.deposited
Payload: {
  "eventId": "uuid",
  "eventType": "payment.deposited",
  "orderId": "uuid",
  "userId": "uuid",
  "walletId": "uuid",
  "amount": 500000,
  "occurredAt": "2026-12-13T21:00:00Z"
}

Topic: payment.withdrawn
Payload: {
  "eventId": "uuid",
  "eventType": "payment.withdrawn",
  "orderId": "uuid",
  "userId": "uuid",
  "walletId": "uuid",
  "amount": 200000,
  "occurredAt": "2026-12-13T21:00:00Z"
}
```

**Kafka Consumers:**

```java
// Consumer 1: Notification
@KafkaListener(topics = {"transaction.completed", "transaction.flagged"}, groupId = "notification-service")
class NotificationConsumer {
    // Idempotency check: Redis SET NX với key "processed:{eventId}" TTL 24h
    // Nếu đã xử lý → skip
    // Log notification message (placeholder cho real push notification)
    // Manual commit offset
}

// Consumer 2: Spending Intelligence
@KafkaListener(topics = {"transaction.completed"}, groupId = "spending-service")
class SpendingEventConsumer {
    // Idempotency check tương tự
    // Enqueue for categorization (Phase 6)
}
```

**Dead Letter Queue:**
```yaml
# Kafka config
spring:
  kafka:
    listener:
      ack-mode: manual
    consumer:
      enable-auto-commit: false
# Sau 3 lần retry → publish sang topic: {originalTopic}.DLT
# DLT consumer: log error + alert (không xử lý lại tự động)
```

**Kafka Producer config:**
```yaml
spring:
  kafka:
    producer:
      acks: all           # wait for all replicas
      retries: 3
      enable-idempotence: true
      compression-type: snappy
```

### Test Requirements

- [ ] Test: transfer thành công → outbox_event tồn tại trong DB với `published_at = NULL` ngay sau commit
- [ ] Test: sau Outbox Poller chạy → `published_at` được set
- [ ] Test: DB transaction rollback → outbox_event **không** tồn tại (đây là guarantee của pattern)
- [ ] Integration test với EmbeddedKafka: transfer → Kafka consumer nhận event với đúng payload schema
- [ ] Test: consumer nhận event với `eventId` đã xử lý → skip (idempotency)
- [ ] Test: consumer fail 3 lần → event xuất hiện trong DLT topic
- [ ] Test: `SKIP LOCKED` trong Poller — 2 instance Poller chạy song song không publish cùng 1 event
- [ ] Test: restart consumer sau crash → không xử lý lại event đã committed offset

### Definition of Done

Transfer → event xuất hiện trong consumer log → restart consumer → không có event nào bị xử lý lại

---

## Task 12: Redis Caching & Rate Limiting

**Status:** ⬜ TODO

**Objective:** Tăng performance cho hot paths, bảo vệ API khỏi abuse

### Implementation

**Caching Strategy:**

```java
// 1. Wallet balance cache
// Key: "wallet:balance:{walletId}"
// TTL: 5 giây (ngắn — balance thay đổi thường xuyên)
// @Cacheable trên getBalance()
// @CacheEvict sau mỗi debit/credit operation

@Cacheable(value = "walletBalance", key = "#walletId")
BigDecimal getBalance(UUID walletId);

@CacheEvict(value = "walletBalance", key = "#walletId")
void updateBalance(UUID walletId, BigDecimal newBalance);

// 2. User info cache
// Key: "user:{userId}"
// TTL: 5 phút
// @Cacheable trên getUserById()
// @CacheEvict khi user update profile

// 3. Wallet info cache (number lookup)
// Key: "wallet:number:{walletNumber}"
// TTL: 1 giờ (wallet number không đổi)
// Dùng cho Transfer — lookup receiver wallet thường xuyên
```

**Idempotency Key Cache (Redis-first):**

```java
// Dùng Redis SET NX thay vì DB lookup cho hot path
// Key: "idempotency:{userId}:{endpoint}:{key}"
// TTL: 24 giờ
// Value: serialized response JSON

// Flow:
// 1. Redis SET NX → nếu fail (key exists) → trả cached response
// 2. Nếu success → process request
// 3. Sau process → update Redis value với response
// 4. Persist vào DB idempotency_keys (async hoặc sync)
```

**Rate Limiting (Bucket4j + Redis):**

```java
// General API: 100 req/phút per user
// Transfer endpoint: 10 req/phút per user (stricter)
// Registration: 5 req/phút per IP (không có userId)

// Response headers:
// X-RateLimit-Limit: 100
// X-RateLimit-Remaining: 97
// X-RateLimit-Reset: 1704067200  (Unix timestamp)

// 429 response:
{
  "code": "RATE_LIMIT_001",
  "message": "Too many requests. Please retry after {retryAfter} seconds.",
  "retryAfter": 45
}
```

**Redis config:**
```yaml
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: ${REDIS_PORT:6379}
      password: ${REDIS_PASSWORD:}
      timeout: 2000ms
      lettuce:
        pool:
          max-active: 20
          max-idle: 10
          min-idle: 5
```

**Cache miss handling:**
- Nếu Redis down → fallback sang DB query (không throw exception)
- Log WARN khi fallback sang DB
- Circuit breaker cho Redis connection (optional)

### Test Requirements

- [ ] Test: GET balance → cache miss → DB hit → response đúng
- [ ] Test: GET balance lần 2 → cache hit (verify không gọi DB)
- [ ] Test: sau transfer → cache invalidate → GET balance trả giá trị mới (không stale)
- [ ] Test: idempotency Redis SET NX — concurrent requests → chỉ 1 được process
- [ ] Test: rate limit general — 101 req trong 1 phút → 101st bị 429
- [ ] Test: rate limit transfer — 11 req trong 1 phút → 11th bị 429
- [ ] Test: rate limit counter reset sau window hết hạn
- [ ] Test: Redis down → cache fallback sang DB, không throw 500

### Definition of Done

Benchmark GET balance: cache hit < 5ms vs DB query ~20ms. Rate limit reject đúng. Cache invalidation sau transfer hoạt động.
