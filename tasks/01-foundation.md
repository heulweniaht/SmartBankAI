# Phase 1 — Foundation

> **Mục tiêu:** Nền móng chạy được với Docker Compose, DB schema đầy đủ, Auth hoàn chỉnh.
> Không được sang Phase 2 khi chưa pass hết test của Phase này.

---

## Task 1: Khởi tạo Project & Infrastructure

**Status:** ⬜ TODO

**Objective:** Tạo nền móng chạy được với Docker Compose

### Implementation

- Khởi tạo Spring Boot 3 project với Java 21
  - Bật Virtual Threads: `spring.threads.virtual.enabled=true`
  - Dependencies: Spring Web, Spring Security, Spring Data JPA, Flyway, Actuator, Validation, Lombok
- Cấu hình `docker-compose.yml` với các service:
  - PostgreSQL 16 (port 5432)
  - Redis 7 (port 6379)
  - Zookeeper (port 2181)
  - Kafka 3 (port 9092)
- Setup Flyway migration — schema rỗng ban đầu, verify chạy được
- Cấu hình Structured Logging với Logback JSON encoder (logstash-logback-encoder)
- Health check endpoint `/actuator/health`
- `.env.example` với tất cả biến môi trường cần thiết (DB_URL, DB_USER, DB_PASS, REDIS_HOST, KAFKA_BOOTSTRAP...)
- Application properties profile: `local` (docker-compose), `test` (Testcontainers)

### Test Requirements

- [ ] Container startup test dùng Testcontainers — tất cả service khởi động được
- [ ] DB connection test — application kết nối PostgreSQL thành công
- [ ] Health check `/actuator/health` trả về HTTP 200, status = UP
- [ ] Flyway baseline migration chạy thành công

### Definition of Done

`docker-compose up` → tất cả service healthy, `/actuator/health` trả về `{"status":"UP"}`

---

## Task 2: Database Schema — Full ERD Migration

**Status:** ⬜ TODO

**Objective:** Tạo đầy đủ migration SQL cho toàn bộ ERD — đây là bản thiết kế dữ liệu cuối cùng

### Implementation

**Migration V1 — Identity Group:**
```sql
users:
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid()
  email         VARCHAR(255) UNIQUE NOT NULL
  password_hash VARCHAR(255) NOT NULL
  full_name     VARCHAR(255) NOT NULL
  status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'  -- ACTIVE, SUSPENDED, CLOSED
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()

roles:
  id   SMALLINT PRIMARY KEY
  name VARCHAR(50) UNIQUE NOT NULL  -- CUSTOMER, ADMIN

user_roles:
  user_id UUID REFERENCES users(id)
  role_id SMALLINT REFERENCES roles(id)
  PRIMARY KEY (user_id, role_id)
```

**Migration V2 — Wallet Group:**
```sql
wallets:
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid()
  user_id        UUID UNIQUE NOT NULL REFERENCES users(id)   -- BR-01: 1 ví/user
  wallet_number  VARCHAR(20) UNIQUE NOT NULL
  currency       VARCHAR(10) NOT NULL DEFAULT 'VND'
  balance        NUMERIC(19,4) NOT NULL DEFAULT 0 CHECK (balance >= 0)  -- BR-02
  status         VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'  -- ACTIVE, SUSPENDED, CLOSED
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()

beneficiaries:
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid()
  owner_user_id    UUID NOT NULL REFERENCES users(id)
  target_wallet_id UUID NOT NULL REFERENCES wallets(id)
  alias            VARCHAR(100)
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
  UNIQUE (owner_user_id, target_wallet_id)
```

**Migration V3 — Transaction Group:**
```sql
transactions:
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid()
  reference          VARCHAR(50) UNIQUE NOT NULL
  type               VARCHAR(20) NOT NULL  -- TRANSFER, DEPOSIT, WITHDRAWAL
  amount             NUMERIC(19,4) NOT NULL CHECK (amount > 0)  -- BR-06
  currency           VARCHAR(10) NOT NULL DEFAULT 'VND'
  status             VARCHAR(20) NOT NULL  -- PENDING, SUCCESS, FAILED, FLAGGED, CANCELLED
  sender_wallet_id   UUID REFERENCES wallets(id)
  receiver_wallet_id UUID REFERENCES wallets(id)
  description        TEXT
  category           VARCHAR(50)  -- populated by Spending Intelligence
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()

idempotency_keys:
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid()
  user_id          UUID NOT NULL REFERENCES users(id)
  endpoint         VARCHAR(100) NOT NULL
  idempotency_key  VARCHAR(255) NOT NULL
  response_body    JSONB
  response_status  SMALLINT
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
  UNIQUE (user_id, endpoint, idempotency_key)
```

**Migration V4 — Accounting Group:**
```sql
ledger_accounts:
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid()
  wallet_id    UUID UNIQUE NOT NULL REFERENCES wallets(id)
  account_type VARCHAR(20) NOT NULL DEFAULT 'ASSET'  -- ASSET, LIABILITY
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()

ledger_entries:
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid()
  transaction_id UUID NOT NULL REFERENCES transactions(id)
  account_id     UUID NOT NULL REFERENCES ledger_accounts(id)
  entry_type     VARCHAR(10) NOT NULL  -- DEBIT, CREDIT
  amount         NUMERIC(19,4) NOT NULL CHECK (amount > 0)
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- Không có UPDATE/DELETE — append-only
```

**Migration V5 — Payment Group:**
```sql
payment_orders:
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid()
  transaction_id       UUID REFERENCES transactions(id)
  provider             VARCHAR(20) NOT NULL DEFAULT 'VNPAY'
  provider_reference   VARCHAR(255)
  amount               NUMERIC(19,4) NOT NULL
  status               VARCHAR(20) NOT NULL  -- PENDING, COMPLETED, FAILED, CANCELLED
  callback_received_at TIMESTAMPTZ
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()

outbox_events:
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid()
  aggregate_type VARCHAR(50) NOT NULL
  aggregate_id   VARCHAR(255) NOT NULL
  event_type     VARCHAR(100) NOT NULL
  payload        JSONB NOT NULL
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
  published_at   TIMESTAMPTZ  -- NULL = chưa publish
```

**Migration V6 — AI & Audit Group:**
```sql
fraud_assessments:
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid()
  transaction_id    UUID UNIQUE NOT NULL REFERENCES transactions(id)
  model_version     VARCHAR(50) NOT NULL
  fraud_probability NUMERIC(5,4) NOT NULL  -- 0.0000 – 1.0000
  risk_level        VARCHAR(10) NOT NULL  -- LOW, MEDIUM, HIGH, UNKNOWN
  assessed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()

fraud_alerts:
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
  assessment_id UUID NOT NULL REFERENCES fraud_assessments(id)
  status      VARCHAR(20) NOT NULL DEFAULT 'PENDING'  -- PENDING, APPROVED, REJECTED
  reviewed_by UUID REFERENCES users(id)
  reviewed_at TIMESTAMPTZ
  notes       TEXT
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()

audit_logs:
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid()
  actor_id      UUID NOT NULL REFERENCES users(id)
  action        VARCHAR(100) NOT NULL
  resource_type VARCHAR(50) NOT NULL
  resource_id   VARCHAR(255)
  old_value     JSONB
  new_value     JSONB
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- Append-only: không có UPDATE/DELETE
```

**Indexes cần tạo:**
```sql
-- Performance indexes
CREATE INDEX idx_transactions_sender   ON transactions(sender_wallet_id);
CREATE INDEX idx_transactions_receiver ON transactions(receiver_wallet_id);
CREATE INDEX idx_transactions_created  ON transactions(created_at DESC);
CREATE INDEX idx_ledger_entries_txn    ON ledger_entries(transaction_id);
CREATE INDEX idx_ledger_entries_acct   ON ledger_entries(account_id);
CREATE INDEX idx_outbox_unpublished    ON outbox_events(created_at) WHERE published_at IS NULL;
CREATE INDEX idx_fraud_alerts_status   ON fraud_alerts(status);
CREATE INDEX idx_audit_logs_actor      ON audit_logs(actor_id, created_at DESC);
```

### Test Requirements

- [ ] Flyway migrate V1–V6 chạy thành công từ clean database
- [ ] `wallets.balance >= 0` constraint — insert âm bị reject
- [ ] `wallets(user_id)` unique constraint hoạt động
- [ ] `idempotency_keys` composite unique hoạt động
- [ ] `transactions.amount > 0` constraint hoạt động
- [ ] `ledger_entries.amount > 0` constraint hoạt động
- [ ] Tất cả indexes tồn tại (verify qua `pg_indexes`)
- [ ] Flyway rollback test

### Definition of Done

`flyway info` hiện tất cả 6 migration applied, schema đầy đủ verify bằng psql `\d`

---

## Task 3: Authentication & Authorization

**Status:** ⬜ TODO

**Objective:** Hệ thống Auth hoàn chỉnh với JWT, RBAC, chuẩn hóa error response

### Implementation

**Endpoints:**
- `POST /api/v1/auth/register`
  - Validate: email format, password >= 8 ký tự, fullName không rỗng
  - Check email unique → 409 nếu trùng
  - BCrypt hash password (strength = 12)
  - Gán `ROLE_CUSTOMER`
  - Response: `{ userId, email, fullName, createdAt }`

- `POST /api/v1/auth/login`
  - Xác thực credentials
  - Trả Access Token (JWT, 15 phút) + Refresh Token (UUID, 7 ngày, lưu DB)
  - Response: `{ accessToken, refreshToken, expiresIn, tokenType: "Bearer" }`

- `POST /api/v1/auth/refresh`
  - Validate Refresh Token từ DB (tồn tại + chưa revoked + chưa hết hạn)
  - Rotate: issue Access Token mới + Refresh Token mới, revoke token cũ
  - Nếu dùng token đã revoked → revoke toàn bộ sessions của user (theft detection)

- `GET /api/v1/users/me`
  - Yêu cầu valid Access Token
  - Response: `{ userId, email, fullName, status, createdAt }`

**Spring Security:**
- Stateless session (STATELESS)
- JWT filter: extract Bearer token → validate → set SecurityContext
- Role-based: `@PreAuthorize("hasRole('ADMIN')")` cho admin endpoints
- CORS config cho React dev server (localhost:3000)

**Error Response chuẩn hóa (GlobalExceptionHandler):**
```json
{
  "code": "AUTH_001",
  "message": "Email already exists",
  "timestamp": "2026-12-13T21:00:00Z",
  "path": "/api/v1/auth/register"
}
```

**Error codes:**
- `AUTH_001` — Email already exists (409)
- `AUTH_002` — Invalid credentials (401)
- `AUTH_003` — Token expired (401)
- `AUTH_004` — Token invalid (401)
- `AUTH_005` — Refresh token invalid/revoked (401)
- `AUTHZ_001` — Access denied (403)
- `VAL_001` — Validation error (400) — include field errors

### Test Requirements

- [ ] Unit test: JWT generation với claims đúng (sub, roles, exp)
- [ ] Unit test: JWT validation — valid token pass, expired token throw
- [ ] Integration test: register → login → GET /users/me thành công
- [ ] Test: expired Access Token (mock thời gian) → 401 AUTH_003
- [ ] Test: tampered JWT → 401 AUTH_004
- [ ] Test: dùng Refresh Token đã revoked → 401 + tất cả sessions bị revoke
- [ ] Test: CUSTOMER gọi `/api/v1/admin/**` → 403 AUTHZ_001
- [ ] Test: register email đã tồn tại → 409 AUTH_001
- [ ] Test: login sai password → 401 AUTH_002
- [ ] Test: register password < 8 ký tự → 400 VAL_001 với field error

### Definition of Done

Postman collection: register → login → GET /users/me → refresh → GET /users/me với token mới → tất cả pass
