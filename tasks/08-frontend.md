# Phase 8 — Frontend

> **Mục tiêu:** Customer UI + Admin Dashboard hoàn chỉnh với React + TypeScript.
> Prerequisite: Tất cả backend phases (1–7) phải complete và stable.

---

## Task 15: Customer Frontend

**Status:** ⬜ TODO

**Objective:** Customer UI đầy đủ — từ auth đến analytics

### Setup & Dependencies

```bash
npm create vite@latest smartbank-frontend -- --template react-ts
cd smartbank-frontend
npm install \
  @tanstack/react-query \
  react-router-dom \
  react-hook-form \
  @hookform/resolvers \
  zod \
  axios \
  recharts \
  @radix-ui/react-* \        # hoặc shadcn/ui
  tailwindcss \
  lucide-react \
  date-fns \
  clsx \
  tailwind-merge
```

**Folder structure:**
```
src/
├── api/
│   ├── client.ts           # Axios instance + interceptors
│   ├── auth.ts
│   ├── wallet.ts
│   ├── transactions.ts
│   ├── payments.ts
│   └── analytics.ts
├── components/
│   ├── ui/                 # shadcn/ui hoặc custom base components
│   ├── layout/             # AppLayout, Sidebar, Header
│   └── features/           # feature-specific components
├── hooks/
│   ├── useAuth.ts
│   ├── useWallet.ts
│   └── ...
├── pages/
│   ├── auth/
│   ├── dashboard/
│   ├── transfer/
│   ├── transactions/
│   ├── analytics/
│   ├── payments/
│   └── profile/
├── store/
│   └── authStore.ts        # Zustand hoặc Context
├── types/
│   └── api.ts              # TypeScript types khớp với API response
└── utils/
    └── currency.ts         # VND format, số tiền utilities
```

---

### Axios Interceptors

```typescript
// client.ts
const apiClient = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
});

// Request interceptor: đính kèm Authorization header
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();  // from memory store
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor: auto-refresh token khi nhận 401
let isRefreshing = false;
let failedQueue: Array<...> = [];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      if (isRefreshing) {
        // Queue request, chờ refresh xong
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        });
      }
      error.config._retry = true;
      isRefreshing = true;
      try {
        const newTokens = await refreshTokenApi();
        setAccessToken(newTokens.accessToken);
        processQueue(null, newTokens.accessToken);
        return apiClient(error.config);  // retry original request
      } catch (refreshError) {
        processQueue(refreshError, null);
        logout();  // redirect to login
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
```

---

### Pages & Components

**Auth Pages:**

`/register`:
- Fields: fullName, email, password (với strength indicator), confirmPassword
- Zod schema validation
- Error messages rõ ràng (email exists, password mismatch...)
- Redirect sang /login sau khi register thành công

`/login`:
- Fields: email, password
- Lưu accessToken trong memory (không localStorage)
- Lưu refreshToken trong localStorage (hoặc httpOnly cookie nếu backend hỗ trợ)
- Redirect sang dashboard

---

**Dashboard (`/`):**
```
┌─────────────────────────────────────────────┐
│  Wallet Card                                 │
│  WALLET00000001          [👁 Show/Hide]      │
│  Balance: ****  |  12,500,000 ₫             │
│  Status: ACTIVE                             │
├─────────────────────────────────────────────┤
│  Quick Actions                              │
│  [Transfer] [Deposit] [Withdraw]            │
├─────────────────────────────────────────────┤
│  Recent Transactions (5 items)             │
│  → Transfer to Tran Thi B  -1,000,000₫    │
│  ← Deposit                +500,000₫       │
│  ...                       [View all →]    │
├─────────────────────────────────────────────┤
│  Spending This Month                        │
│  [Mini donut chart by category]            │
└─────────────────────────────────────────────┘
```

---

**Transfer Page (`/transfer`):**
- Form fields: receiverWalletNumber, amount (formatted VND), description
- **Idempotency Key:** UUID tự sinh khi mở form, hiển thị ẩn, regenerate sau submit thành công hoặc khi user reset form
- Preview receiver: sau khi nhập wallet number và blur → gọi API lookup → hiển thị tên người nhận
- Confirm step: hiện modal xác nhận trước khi submit
- Loading state: spinner + disable form trong khi processing
- Success: hiện transaction ID, balance mới, offer "Transfer again" (regenerate idempotency key)
- Error: hiện error message rõ ràng per error code

---

**Transactions Page (`/transactions`):**
- Table với columns: Date, Type, Description, Amount (màu đỏ/xanh), Status badge
- Filter: type (dropdown), status (dropdown), date range (date picker)
- Phân trang: page size 20, navigation
- Status badge màu: SUCCESS (xanh), FAILED (đỏ), FLAGGED (cam), PENDING (xám)
- Click row → slide-over panel với chi tiết giao dịch

---

**Analytics Page (`/analytics`):**
- Tab: "This Month" | "Last Month" | "Custom Range"
- Spending by Category:
  - Pie chart (Recharts) với legend
  - Table breakdown: category, amount, %, so sánh tháng trước
- Spending Trend:
  - Line chart theo ngày (tháng hiện tại)
  - Option: theo tuần hoặc theo tháng (3 tháng gần nhất)
- Forecast Card:
  - "Dự báo chi tiêu cuối tháng: 8,200,000 ₫"
  - Progress bar: đã chi / dự báo
  - Confidence range
- Anomaly Alerts (nếu có):
  - Alert banner với category và mức độ

---

**Payments Page (`/payments`):**

Deposit tab:
- Input amount
- Nút "Nạp tiền" → simulate redirect (sandbox: hiện mock VNPay page hoặc thông báo)
- Polling trạng thái payment_order mỗi 3 giây

Withdraw tab:
- Input: amount, bankAccountNumber, bankCode (dropdown)
- Submit → pending state → polling trạng thái

---

**Profile Page (`/profile`):**
- Thông tin: fullName, email, createdAt
- Form đổi mật khẩu: currentPassword, newPassword, confirmPassword
- Wallet info: wallet number, currency, created date

---

### Test Requirements

- [ ] Component test (Vitest + Testing Library): Transfer form — submit với amount = 0 → validation error hiển thị
- [ ] Component test: Idempotency Key được sinh mới mỗi lần render transfer form
- [ ] Component test: balance hiển thị đúng format VND
- [ ] Test: auto-refresh interceptor — mock 401 → trigger refresh → retry original request
- [ ] Test: auth interceptor → failed refresh → logout + redirect to /login
- [ ] E2E (Playwright): Login → Dashboard (xem balance) → Transfer → xem trong Transaction History

### Definition of Done

Full user journey: Register → Login → Create Wallet → Deposit (simulate) → Transfer → View Analytics → tất cả UI states đúng

---

## Task 16: Admin Frontend

**Status:** ⬜ TODO

**Objective:** Admin Dashboard hoàn chỉnh cho risk management workflow

### Setup

Tách thành app riêng hoặc route riêng trong cùng Vite project (`/admin`).
- Route guard: redirect nếu không có `ROLE_ADMIN`
- Shared components với customer app (ui/, layout/)

---

### Pages & Components

**Admin Layout:**
```
┌──────────┬────────────────────────────────┐
│ Sidebar  │ Header (admin name | logout)   │
│          ├────────────────────────────────│
│ Dashboard│                                │
│ Fraud    │  [Page Content]               │
│ Txns     │                                │
│ Users    │                                │
│ Wallets  │                                │
│ Audit    │                                │
└──────────┴────────────────────────────────┘
```

---

**Admin Dashboard (`/admin`):**
- Stats cards: Total Users, Active Wallets, Pending Alerts (badge đỏ nếu > 0), Today's Transactions
- Recent Fraud Alerts list (top 5 PENDING, link đến full list)
- Transaction volume chart: bar chart theo ngày (7 ngày gần nhất)

---

**Fraud Alerts (`/admin/fraud-alerts`):**

List view:
- Table: Date, Transaction Ref, Amount, Sender, Risk Level badge, Status badge, Actions
- Filter: status, riskLevel, date range
- Risk badge: HIGH = red, MEDIUM = yellow, LOW = green
- Bulk actions: "Mark all as reviewed" (future)

Detail modal/page (khi click một alert):
```
┌─────────────────────────────────────────┐
│ Fraud Alert #...                        │
├─────────────────────────────────────────┤
│ Transaction Info                        │
│ Amount: 5,000,000 ₫                    │
│ From: Nguyen Van A (WALLET00000001)    │
│ To: Tran Thi B (WALLET00000002)        │
│ Time: 2026-12-13 21:00:00              │
├─────────────────────────────────────────┤
│ AI Assessment                           │
│ Fraud Probability: [████████░░] 87%    │  ← gauge/progress bar
│ Risk Level: HIGH                        │
│ Model Version: v1 (FraudDetectionModel)│
├─────────────────────────────────────────┤
│ Review                                  │
│ Decision: [● Approve] [○ Reject]       │
│ Notes: [textarea]                      │
│ [Submit Review]                         │
└─────────────────────────────────────────┘
```
- Submit → optimistic update (status badge thay đổi ngay) → confirm với server response
- Nếu server error → rollback + hiện error toast

---

**Transactions (`/admin/transactions`):**
- Full transaction list với advanced filter (tất cả params)
- Detail view: full transaction info + ledger entries breakdown table + fraud assessment (nếu có)

---

**Users (`/admin/users`):**
- Table: Name, Email, Status badge, Wallet Balance, Created At, Actions
- Search: email hoặc tên
- Click user → detail panel: full info + wallet + recent 10 transactions
- Action: Suspend / Activate với confirm dialog:
  ```
  "Are you sure you want to suspend Nguyen Van A?
  This will force logout and block all transactions."
  [Cancel] [Suspend]
  ```

---

**Wallets (`/admin/wallets`):**
- Table: Wallet Number, Owner, Balance, Status, Created At, Actions
- Lock action: confirm dialog + reason input (required)
- Unlock action: confirm dialog + reason input

---

**Audit Logs (`/admin/audit-logs`):**
- Table: Time, Actor (admin name), Action, Resource Type, Resource ID, Details
- Filter: actor, action, resource type, date range
- Click row → hiện old_value và new_value JSON (diff view nếu có)
- Không có edit/delete button — read-only

---

### Test Requirements

- [ ] Component test: fraud alert review form — submit APPROVE → gọi đúng API endpoint
- [ ] Component test: confirm dialog xuất hiện trước lock wallet action
- [ ] Test: role guard — user không có ROLE_ADMIN → redirect về /login hoặc /unauthorized
- [ ] Test: optimistic update — submit review → status badge thay đổi ngay trước khi server respond
- [ ] Test: server error → optimistic update rollback, error toast hiển thị

### Definition of Done

Admin full workflow: Login → Dashboard stats đúng → Xem fraud alerts → Review HIGH risk alert → Lock wallet → Verify audit log có đủ record

---

## Task 17: Docker Compose, Observability & Final Integration

**Status:** ⬜ TODO

**Objective:** Hệ thống chạy hoàn toàn từ 1 lệnh, tất cả Acceptance Criteria pass

### docker-compose.yml

```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD}
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s

  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    depends_on: [zookeeper]
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
      KAFKA_AUTO_CREATE_TOPICS_ENABLE: "true"
    healthcheck:
      test: ["CMD", "kafka-topics", "--bootstrap-server", "localhost:9092", "--list"]
      interval: 30s

  mlflow:
    image: ghcr.io/mlflow/mlflow:latest
    command: mlflow server --host 0.0.0.0 --port 5000 --backend-store-uri postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres/${MLFLOW_DB}
    depends_on:
      postgres:
        condition: service_healthy
    ports:
      - "5000:5000"

  ai-service:
    build: ./ai-service
    environment:
      MLFLOW_TRACKING_URI: http://mlflow:5000
      MODEL_NAME: FraudDetectionModel
      MODEL_STAGE: Production
    depends_on: [mlflow]
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]

  backend:
    build: ./backend
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://postgres:5432/${POSTGRES_DB}
      SPRING_REDIS_HOST: redis
      SPRING_KAFKA_BOOTSTRAP_SERVERS: kafka:9092
      AI_SERVICE_URL: http://ai-service:8000
      VNPAY_TMN_CODE: ${VNPAY_TMN_CODE}
      VNPAY_HASH_SECRET: ${VNPAY_HASH_SECRET}
      JWT_SECRET: ${JWT_SECRET}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      kafka:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080/actuator/health"]

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      backend:
        condition: service_healthy

volumes:
  postgres_data:
```

**Nginx config (frontend container):**
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    # SPA routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests
    location /api/v1 {
        proxy_pass http://backend:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Proxy webhook (không qua /api/v1 prefix)
    location /api/v1/payments/webhooks {
        proxy_pass http://backend:8080;
    }

    gzip on;
    gzip_types text/plain application/javascript text/css application/json;
}
```

---

### Observability

**Structured Logging (tất cả services):**
```json
{
  "timestamp": "2026-12-13T21:00:00.000Z",
  "level": "INFO",
  "logger": "c.s.transfer.TransferService",
  "traceId": "abc123",
  "spanId": "def456",
  "userId": "uuid",
  "transactionId": "uuid",
  "message": "Transfer completed successfully",
  "durationMs": 45
}
```

**Spring Boot Actuator endpoints:**
- `/actuator/health` — health status
- `/actuator/info` — app version, build info
- `/actuator/metrics` — micrometer metrics
- `/actuator/prometheus` — Prometheus format (optional scraping)

**Key metrics để monitor:**
- `transfer.success.count` / `transfer.failure.count`
- `transfer.duration.ms` (histogram)
- `fraud.assessment.highRisk.count`
- `ledger.reconcile.discrepancy` (gauge — phải = 0 luôn)
- `outbox.unpublished.count` (gauge — phải gần 0)

**Log tracing:** MDC với `traceId` và `spanId` trong mỗi request thread

---

### README.md

```markdown
# SmartBank AI

## Prerequisites
- Docker & Docker Compose v2
- Java 21 (for local backend dev)
- Python 3.11+ (for AI service dev / model training)
- Node.js 20+ (for frontend dev)

## Quick Start

git clone ...
cp .env.example .env
# Edit .env với VNPay sandbox credentials và JWT secret

# Train AI model trước (1 lần)
cd ai-service && python train.py

# Khởi động toàn bộ hệ thống
docker-compose up --build

# Truy cập:
# Frontend: http://localhost
# Backend Swagger: http://localhost:8080/swagger-ui.html
# MLflow UI: http://localhost:5000
# Actuator Health: http://localhost:8080/actuator/health

## Development Mode (không dùng Docker)
...

## Running Tests
...

## Architecture
See decisions/ADR.md
```

---

### Acceptance Criteria Verification Checklist

Chạy từng mục và verify thủ công hoặc bằng automated test:

- [ ] **Concurrent test:** `ConcurrentTransferTest.java` — 50 threads, verify balance >= 0, đúng số transaction SUCCESS
- [ ] **Idempotency test:** gửi 10 request cùng key, verify 1 transaction trong DB
- [ ] **Ledger reconcile:** `LedgerReconciliationService.reconcileAll()` — không có discrepancy
- [ ] **Invalid webhook:** POST webhook với HMAC sai → 400, balance không thay đổi
- [ ] **AI response có model version:** fraud_assessments.model_version không null sau transfer
- [ ] **Model evaluation report:** MLflow UI hiện PR-AUC, ROC-AUC, confusion matrix
- [ ] **Docker Compose:** `docker-compose up --build` từ clean state → tất cả service healthy

### Test Requirements

- [ ] `docker-compose up --build` từ clean state → tất cả service healthy trong 3 phút
- [ ] Flyway migrations chạy thành công tự động
- [ ] Spring Boot startup logs không có ERROR
- [ ] AI service health check pass (model loaded)
- [ ] Full acceptance criteria checklist pass
- [ ] Performance: transfer endpoint p99 < 500ms dưới 10 concurrent users

### Definition of Done

`docker-compose up` → mở browser → demo toàn bộ chức năng → tất cả 7 Acceptance Criteria từ SRS 2.9 pass
