# Phase 3 — Payment Integration

> **Mục tiêu:** Nạp tiền qua VNPay Sandbox, rút tiền mô phỏng, xử lý callback an toàn.
> Prerequisite: Phase 2 phải complete và pass tất cả tests.

---

## Task 7: Deposit via VNPay Sandbox

**Status:** ⬜ TODO

**Objective:** Nạp tiền qua Payment Gateway, xử lý callback an toàn với idempotency

### Implementation

**Endpoint tạo lệnh nạp:**
```
POST /api/v1/payments/deposit
Authorization: Bearer <access_token>

{
  "amount": 500000,
  "description": "Nạp tiền ví"
}
```

**Flow:**
1. Validate amount > 0
2. Lấy ví của user, check status ACTIVE
3. Tạo `payment_order` với status = PENDING, generate unique `orderId`
4. Sinh VNPay payment URL (sandbox):
   - Params: `vnp_Amount` (x100), `vnp_TxnRef` (orderId), `vnp_OrderInfo`, `vnp_ReturnUrl`, `vnp_IpAddr`, `vnp_CreateDate`, `vnp_ExpireDate`
   - Ký HMAC-SHA512 với `vnp_SecureHash`
5. Response: `{ orderId, paymentUrl, expiredAt }`

**Webhook endpoint (public, không cần JWT):**
```
POST /api/v1/payments/webhooks/vnpay
```

**Webhook processing flow:**
1. Log correlation/order ID và kết quả xác minh; không log toàn bộ headers, signature hoặc bí mật
2. Verify HMAC-SHA512 signature → 400 nếu sai, **không xử lý gì thêm**
3. Lookup `payment_order` bằng `vnp_TxnRef`
4. Check idempotency: nếu payment_order.status != PENDING → trả "00" (acknowledge) nhưng không xử lý
5. Nếu `vnp_ResponseCode == "00"` (success):
   - Transaction Service lưu callback đã xác thực và Saga `PENDING` idempotently
   - Accounting Service ghi cặp bút toán DEPOSIT cân bằng trong local transaction (debit settlement, credit wallet liability)
   - Wallet Service credit số dư trong local transaction idempotently
   - Chỉ sau khi cả hai xác nhận mới đặt transaction/payment_order = `SUCCESS`/`COMPLETED` và ghi outbox event
   - Nếu service phụ thuộc tạm lỗi, giữ `PENDING` và retry; callback trùng không được credit lần hai
6. Nếu `vnp_ResponseCode != "00"` (failed):
   - Update payment_order.status = FAILED
7. Luôn trả response "00" cho VNPay để acknowledge (tránh VNPay retry)

**Security:**
- `vnp_SecretKey` chỉ lưu trong environment variable, không log, không trong response
- Webhook endpoint không expose qua authentication filter
- IP whitelist cho webhook (optional nếu sandbox cho phép)

**VNPay config (application.yml):**
```yaml
vnpay:
  tmnCode: ${VNPAY_TMN_CODE}
  hashSecret: ${VNPAY_HASH_SECRET}
  payUrl: https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
  returnUrl: ${APP_BASE_URL}/payment/return
  apiUrl: https://sandbox.vnpayment.vn/merchant_webapi/api/transaction
```

### Test Requirements

- [ ] Test: callback với HMAC hợp lệ + response code "00" → balance tăng đúng, payment_order = COMPLETED
- [ ] Test: callback với HMAC sai → 400, balance không đổi, payment_order không thay đổi
- [ ] Test: duplicate callback cùng orderId (simulate VNPay retry) → idempotent, balance tăng đúng 1 lần
- [ ] Test: callback với response code != "00" (ví dụ "24" — user cancel) → payment_order = FAILED, balance không đổi
- [ ] Test: callback với orderId không tồn tại → 404
- [ ] Test: ledger entries sau deposit có đủ hai chân settlement/wallet và cân bằng
- [ ] Test: deposit vào ví SUSPENDED → 422
- [ ] Integration test: tạo payment_order → simulate callback → verify balance + ledger

### Definition of Done

Simulate VNPay callback thành công → balance tăng, ledger balanced; callback với signature giả → bị reject, balance không thay đổi

---

## Task 8: Withdrawal Flow

**Status:** ⬜ TODO

**Objective:** Rút tiền theo quy trình mô phỏng (không kết nối ngân hàng thật)

### Implementation

**Endpoint:**
```
POST /api/v1/payments/withdraw
Authorization: Bearer <access_token>
Idempotency-Key: <UUID>

{
  "amount": 200000,
  "bankAccountNumber": "1234567890",
  "bankCode": "VCB",
  "description": "Rút tiền về tài khoản"
}
```

**Withdrawal Flow:**
1. Validate request (amount > 0, bankAccountNumber not blank)
2. Check Idempotency Key
3. Load ví của user, check status ACTIVE
4. Pessimistic lock ví, check balance >= amount (BR-02)
5. Transaction Service tạo WITHDRAWAL Saga/payment_order `PENDING` idempotently
6. Wallet Service reserve số tiền (local transaction, pessimistic lock)
7. Accounting Service ghi cặp ledger cân bằng idempotently; sau đó Wallet Service commit debit
8. Ghi outbox `payment.withdrawal.initiated`; mỗi lần gọi service có retry/idempotency riêng
9. Response: `{ orderId, transactionId, status: "PENDING", amount, estimatedCompletionTime }`

**Async simulation (xử lý "ngân hàng"):**
- Scheduled job chạy mỗi 10 giây
- Lấy payment_orders với status = PENDING và type = WITHDRAWAL, created > 5 giây trước
- Simulate xử lý: 95% COMPLETED, 5% FAILED (random, có thể dùng seeded random cho test)
- Nếu COMPLETED: update transaction → SUCCESS, payment_order → COMPLETED
- Nếu FAILED: khởi tạo Saga hoàn tiền; Accounting ghi bút toán đảo bất biến và Wallet credit lại idempotently trước khi transaction thành FAILED
- Ghi outbox event: `payment.withdrawn` hoặc `payment.withdrawal.failed`

**Query endpoint:**
- `GET /api/v1/payments/{orderId}` — trạng thái lệnh thanh toán (cả deposit lẫn withdrawal)

### Test Requirements

- [ ] Test: rút số tiền > balance → 422 `TXN_001`, không tạo transaction, balance không đổi
- [ ] Test: rút thành công → balance giảm đúng, cặp ledger cân bằng
- [ ] Test: rút từ ví SUSPENDED → 422 `TXN_002`
- [ ] Test: idempotency — 2 request cùng key → 1 transaction
- [ ] Test: simulate async failure → balance được hoàn lại (reversal), ledger balanced
- [ ] Test: sau reversal, `sender.balance` trở về giá trị ban đầu
- [ ] Integration test: Deposit 500k → Transfer 200k → Withdraw 200k → verify balance = 100k, ledger reconcile pass

### Definition of Done

Full cycle: Deposit → Transfer → Withdraw, balance chính xác xuyên suốt, ledger reconcile pass sau tất cả operations
