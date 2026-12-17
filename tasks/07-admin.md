# Phase 7 — Admin & Risk Management

> **Mục tiêu:** Công cụ quản trị đầy đủ cho admin, Audit Trail không thể xóa, risk management workflow.
> Prerequisite: Phase 4 (AI Pipeline) phải complete — cần fraud_alerts từ AI assessment.

---

## Task 14: Admin Backend & Risk Management

**Status:** ⬜ TODO

**Objective:** Admin endpoints hoàn chỉnh, Audit Log cho mọi admin action (BR-12)

### Implementation

**Tất cả endpoints trong section này yêu cầu `ROLE_ADMIN`.**

---

#### Fraud Alert Management

```
GET /api/v1/admin/fraud-alerts
Query params:
  - status: PENDING | APPROVED | REJECTED (default: PENDING)
  - riskLevel: HIGH | MEDIUM | LOW
  - from, to: date range
  - page, size, sort (default: created_at DESC)

Response:
{
  "content": [
    {
      "alertId": "uuid",
      "transactionId": "uuid",
      "transactionRef": "TXN-...",
      "amount": 5000000,
      "senderName": "Nguyen Van A",
      "receiverName": "Tran Thi B",
      "fraudProbability": 0.87,
      "riskLevel": "HIGH",
      "modelVersion": "1",
      "status": "PENDING",
      "createdAt": "2026-12-13T21:00:00Z"
    }
  ],
  "totalElements": 15,
  "totalPages": 2,
  "page": 0,
  "size": 10
}
```

```
GET /api/v1/admin/fraud-alerts/{alertId}
Response: full detail gồm transaction + fraud assessment + user info
```

```
POST /api/v1/admin/fraud-alerts/{alertId}/review
Request:
{
  "decision": "APPROVE",   // APPROVE | REJECT
  "notes": "Verified with user. Transaction is legitimate."
}

APPROVE flow (Saga; không có transaction xuyên service):
1. Claim review idempotently trong Transaction DB.
2. Accounting ghi cặp ledger nếu chưa được ghi.
3. Wallet commit reservation đã giữ cho giao dịch.
4. Chỉ sau khi hai service xác nhận, Transaction chuyển `FLAGGED` → `SUCCESS`.
5. Ghi audit/outbox cùng local transaction với cập nhật fraud_alert.

REJECT flow:
1. Claim review idempotently trong Transaction DB.
2. Wallet release reservation; nếu đã ghi ledger thì Accounting ghi bút toán đảo, không sửa/xóa bút toán cũ.
3. Chuyển Transaction → `CANCELLED` sau khi compensation thành công; nếu service phụ thuộc lỗi, giữ Saga ở `PENDING`.
4. Ghi audit/outbox trong local transaction.
```

---

#### Transaction Management

```
GET /api/v1/admin/transactions
Query params:
  - type: TRANSFER | DEPOSIT | WITHDRAWAL
  - status: SUCCESS | FAILED | FLAGGED | PENDING | CANCELLED
  - from, to: date range
  - userId: filter by user
  - amountMin, amountMax
  - page, size, sort

GET /api/v1/admin/transactions/{transactionId}
Response: full detail gồm ledger entries + fraud assessment + payment order (nếu có)
```

---

#### User Management

```
GET /api/v1/admin/users
Query params: status, page, size, sort, search (email/name)

GET /api/v1/admin/users/{userId}
Response: user detail + wallet info + recent transactions summary

PATCH /api/v1/admin/users/{userId}/status
Request: { "status": "SUSPENDED", "reason": "Suspicious activity" }
Effect:
- Cập nhật users.status
- Ghi audit_log
- Nếu SUSPENDED: revoke tất cả refresh tokens của user (force logout)
```

---

#### Wallet Management

```
POST /api/v1/admin/wallets/{walletId}/lock
Request: { "reason": "Admin investigation" }
Effect (local transaction trong Wallet Service):
- wallets.status = SUSPENDED
- Ghi audit_log với reason
- BR-03: transfer từ ví này sẽ bị reject

POST /api/v1/admin/wallets/{walletId}/unlock
Request: { "reason": "Investigation complete, cleared" }
Effect:
- wallets.status = ACTIVE
- Ghi audit_log
```

---

#### Audit Log

```
GET /api/v1/admin/audit-logs
Query params:
  - actorId: UUID
  - action: REVIEW_FRAUD_ALERT | LOCK_WALLET | UNLOCK_WALLET | SUSPEND_USER | ...
  - resourceType: FraudAlert | Wallet | User | Transaction
  - resourceId: UUID
  - from, to: date range
  - page, size (default sort: created_at DESC)

Response: paginated audit log entries
// Không có DELETE/UPDATE endpoint cho audit_log
```

---

#### Audit Log — AOP Implementation

```java
@Aspect
@Component
class AuditLogAspect {
    // @Around advice trên tất cả methods trong AdminService
    // Tự động ghi audit_log trước và sau mỗi admin action
    // Capture: actorId (từ SecurityContext), action name, resource info
    // Capture old_value và new_value nếu có thay đổi entity
    // Exception: nếu action fail → không ghi audit log (hoặc ghi với status = FAILED)
}

// Annotation custom:
@AuditLog(action = "REVIEW_FRAUD_ALERT", resourceType = "FraudAlert")
public void reviewFraudAlert(UUID alertId, ReviewRequest request) { ... }
```

---

#### Risk Policy Config

```yaml
# application.yml
fraud:
  high-risk:
    auto-flag: true        # transaction HIGH risk → tự động FLAGGED
    notify-admin: true     # gửi notification event cho admin
  medium-risk:
    log-warning: true      # chỉ log, không flag
    notify-admin: false
  review:
    auto-expire-hours: 48  # alert PENDING quá 48h → escalate (future)
```

### Test Requirements

**Authorization:**
- [ ] Test: CUSTOMER gọi bất kỳ `/api/v1/admin/**` → 403 `AUTHZ_001`
- [ ] Test: unauthenticated request → 401

**Fraud Alert Review:**
- [ ] Test: APPROVE alert → transaction SUCCESS + balance thay đổi đúng + audit_log tạo
- [ ] Test: REJECT alert → transaction CANCELLED + balance không đổi + audit_log tạo
- [ ] Test: review alert đã APPROVED lại → 409 (không thể review lần 2)
- [ ] Test: `reviewed_by` trong audit_log đúng là admin đang thực hiện

**Wallet Management:**
- [ ] Test: lock wallet → `POST /api/v1/transactions/transfer` từ ví đó → 422
- [ ] Test: unlock wallet → transfer hoạt động lại
- [ ] Test: lock action ghi audit_log với reason đúng
- [ ] Test: unlock action ghi audit_log

**User Management:**
- [ ] Test: suspend user → user bị force logout (refresh token revoked)
- [ ] Test: suspend user → ghi audit_log

**Audit Log:**
- [ ] Test: không có endpoint DELETE hoặc UPDATE cho audit_log
- [ ] Test: mọi admin action đều tạo audit_log (AOP coverage test)
- [ ] Test: audit_log có đủ fields: actorId, action, resourceType, resourceId, old/new value, timestamp

### Definition of Done

Admin login → xem fraud alerts → APPROVE/REJECT từng alert → lock/unlock wallet → xem audit log đầy đủ → tất cả actions có record
