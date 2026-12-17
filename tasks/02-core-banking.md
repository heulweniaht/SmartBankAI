# Phase 2 — Core Banking

> **Mục tiêu:** Wallet, Ledger Engine, Transfer với Concurrency và Idempotency.
> Đây là trái tim hệ thống — phải đúng hoàn toàn trước khi tiến sang Phase 3.
> Không được sang Phase 3 khi chưa pass concurrent test và ledger reconcile.

---

## Task 4: Wallet Management

**Status:** ⬜ TODO

**Objective:** Tạo và quản lý ví, enforce business rules BR-01 đến BR-04

### Implementation

**Endpoints:**
- `POST /api/v1/wallets`
  - Chỉ tạo được 1 ví/user (BR-01) — check cả DB unique constraint lẫn application-level
  - Tự động tạo `ledger_accounts` (ASSET type) cho ví mới trong cùng transaction
  - Sinh `wallet_number` unique: format `WALLET{8 digits zero-padded}`, dùng sequence hoặc UUID-based
  - Balance khởi tạo = 0
  - Response: `{ walletId, walletNumber, currency, balance, status, createdAt }`

- `GET /api/v1/wallets/me`
  - Thông tin ví của user đang đăng nhập
  - 404 nếu chưa tạo ví

- `GET /api/v1/wallets/me/balance`
  - Trả số dư hiện tại
  - Response: `{ walletId, balance, currency, updatedAt }`

**Wallet Status Enum:** `ACTIVE`, `SUSPENDED`, `CLOSED`

**Domain logic:**
- `WalletService.createWallet(userId)` — transactional, tạo wallet + ledger_account
- `WalletService.getBalance(walletId)` — query trực tiếp từ `wallets.balance`

### Test Requirements

- [ ] Test: tạo ví thành công → wallet_number unique, balance = 0.0000, ledger_account được tạo
- [ ] Test: tạo ví lần 2 cùng user → 409 Conflict với error code `WALLET_001`
- [ ] Test: wallet_number không được trùng lặp giữa các users
- [ ] Test: GET /wallets/me khi chưa có ví → 404
- [ ] Test: GET balance trả đúng giá trị
- [ ] Test: ledger_account type = ASSET được tạo đúng

### Definition of Done

Tạo ví thành công, xem balance = 0, tạo lần 2 bị lỗi 409, verify ledger_account tồn tại trong DB

---

## Task 5: Double-Entry Ledger Engine

**Status:** ⬜ TODO

**Objective:** Xây dựng Ledger Engine — không thể sai một con số

### Implementation

**Core: `LedgerService`**

```java
// Method chính — atomic, tất cả entries trong 1 DB operation
void post(UUID transactionId, List<LedgerEntryCommand> entries);

// Validation trước khi persist:
// Sum of DEBIT amounts == Sum of CREDIT amounts (BR-07)
// Nếu không: throw UnbalancedLedgerException

// Immutability:
// Chỉ có INSERT — không có UPDATE/DELETE trên ledger_entries
// DB-level: có thể dùng trigger hoặc revoke UPDATE/DELETE privilege
```

**Entry patterns cho từng transaction type:**

| Transaction Type | Debit | Credit |
|---|---|---|
| Transfer (gửi) | sender_asset_account | receiver_asset_account |
| Deposit | — | wallet_asset_account |
| Withdrawal | wallet_asset_account | — |

> Lưu ý: Mỗi entry type luôn có cặp đối nghịch. Deposit credit vào asset account của ví (tăng balance). Withdrawal debit từ asset account (giảm balance).

**Balance calculation từ Ledger:**
```sql
SELECT
  SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE -amount END) AS calculated_balance
FROM ledger_entries le
JOIN ledger_accounts la ON le.account_id = la.id
WHERE la.wallet_id = :walletId
```

**`LedgerReconciliationService`:**
```java
// So sánh wallets.balance vs sum từ ledger_entries
ReconciliationResult reconcile(UUID walletId);

// Scheduled job: chạy mỗi giờ, log discrepancy dạng WARN
// Nếu discrepancy > 0: publish alert event
void reconcileAll();
```

**Exceptions:**
- `UnbalancedLedgerException` — tổng DEBIT ≠ tổng CREDIT
- `LedgerPostingException` — lỗi khi persist entries

### Test Requirements

- [ ] Unit test: `post()` với entries cân bằng → persist thành công
- [ ] Unit test: `post()` với entries không cân bằng → `UnbalancedLedgerException`
- [ ] Unit test: balance tính từ ledger entries khớp với `wallets.balance`
- [ ] Test: thử UPDATE ledger_entry → bị reject (DB constraint hoặc application guard)
- [ ] Test: thử DELETE ledger_entry → bị reject
- [ ] Property-based test (jqwik): với bất kỳ sequence N transfers hợp lệ, tổng tất cả ledger entries trong hệ thống = 0 (zero-sum)
- [ ] Integration test: post entries → `reconcile()` → `ReconciliationResult.isBalanced() == true`
- [ ] Test: `reconcile()` phát hiện discrepancy khi balance bị sửa trực tiếp trong DB (simulate bug)

### Definition of Done

Ghi sổ thủ công qua service test với nhiều scenarios → reconcile pass hoàn toàn, unbalanced input luôn bị reject

---

## Task 6: Money Transfer — Concurrency & Idempotency

**Status:** ⬜ TODO

**Objective:** Chuyển tiền an toàn, không double-spend, không duplicate request

### Implementation

**Endpoint:**
```
POST /api/v1/transactions/transfer
Authorization: Bearer <access_token>
Idempotency-Key: <UUID>   (Header — required)
Content-Type: application/json

{
  "receiverWalletNumber": "WALLET00000002",
  "amount": 1000000,
  "description": "Transfer money"
}
```

**Transfer Flow (thứ tự quan trọng):**

```
1. Validate request body (amount > 0, receiverWalletNumber not blank)
2. Check Idempotency Key (BR-08):
   - Lookup Redis cache (SET NX) + DB
   - Nếu đã tồn tại → trả cached response ngay
3. Load sender wallet (từ JWT user) → 404 nếu không có ví
4. Load receiver wallet (từ walletNumber) → 404 nếu không tồn tại
5. Business rule validation:
   - BR-03: sender.status == ACTIVE, không chấp nhận SUSPENDED/CLOSED
   - BR-04: receiver.status == ACTIVE
   - BR-05: sender != receiver (cùng walletId)
   - BR-06: amount > 0 (đã validate ở step 1)
6. Gọi AI Fraud Detection trước khi giữ tài nguyên:
   - Timeout 5s, nếu fail → riskLevel = UNKNOWN, tiếp tục
7. Tạo Transaction/Saga record `PENDING` và claim Idempotency Key trong Transaction DB.
8. Wallet Service trong local transaction: lock sender/receiver theo wallet ID tăng dần, kiểm tra trạng thái/số dư, rồi tạo reservation idempotent.
9. Nếu risk HIGH: giữ reservation, chuyển trạng thái `FLAGGED`, phát outbox event; chỉ tiếp tục sau admin review.
10. Với risk LOW/MEDIUM/UNKNOWN: Accounting Service ghi cả Debit và Credit trong cùng local DB transaction, unique theo transactionId.
11. Wallet Service commit reservation trong một local transaction: debit sender, credit receiver; thao tác phải idempotent.
12. Transaction Service đánh dấu `SUCCESS` và ghi outbox event trong local transaction sau khi Accounting và Wallet xác nhận.
```

**Error handling / Saga recovery:**
- Lỗi trước khi ghi ledger: retry có giới hạn; nếu hủy thì Wallet release reservation và Transaction thành `FAILED`.
- Ledger đã ghi nhưng Wallet commit lỗi: giữ `PENDING`, retry commit; không trả `SUCCESS` và không xóa ledger. Nếu phải hủy sau ghi sổ, dùng bút toán đảo.
- Không có `@Transactional` nào bao trùm qua HTTP/Kafka hoặc database của service khác.

**Response:**
```json
{
  "transactionId": "TXN-...",
  "status": "SUCCESS",
  "amount": 1000000,
  "currency": "VND",
  "fraudRiskLevel": "LOW",
  "createdAt": "2026-12-13T21:00:00Z"
}
```

**Listing endpoints:**
- `GET /api/v1/transactions` — danh sách giao dịch của user (cả gửi lẫn nhận)
  - Query params: `page`, `size`, `sort`, `type`, `status`, `from`, `to`
  - Phân trang, sort theo created_at DESC mặc định
- `GET /api/v1/transactions/{id}` — chi tiết 1 giao dịch, chỉ xem được của chính mình

### Test Requirements

**Concurrency test (quan trọng nhất):**
- [ ] 50 thread đồng thời transfer từ cùng 1 sender (balance 1,000,000 VND, mỗi lần 100,000 VND)
  - Kết quả: balance không âm
  - Kết quả: đúng 10 giao dịch SUCCESS, 40 giao dịch FAILED
  - Kết quả: ledger reconcile pass sau tất cả

**Idempotency test:**
- [ ] Gửi 10 request đồng thời với cùng Idempotency-Key → đúng 1 transaction trong DB, 10 response giống nhau

**Business rules:**
- [ ] Transfer amount > balance → 422 với error code `TXN_001`
- [ ] Transfer từ ví SUSPENDED → 422 `TXN_002`
- [ ] Transfer đến walletNumber không tồn tại → 404 `TXN_003`
- [ ] Transfer cho chính mình → 422 `TXN_004`
- [ ] Amount = 0 → 400 `VAL_001`
- [ ] Thiếu Idempotency-Key header → 400 `VAL_002`

**Ledger integrity:**
- [ ] Sau mỗi transfer thành công: `sender.balance + receiver.balance` không đổi so với trước
- [ ] Ledger entries cho transfer: 1 DEBIT + 1 CREDIT, cân bằng
- [ ] Reconcile pass sau 100 giao dịch liên tiếp

### Definition of Done

Concurrent test pass hoàn toàn, idempotency test pass, ledger reconcile pass sau stress test
