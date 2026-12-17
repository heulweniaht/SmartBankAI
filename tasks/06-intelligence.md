# Phase 6 — Spending Intelligence

> **Mục tiêu:** Tự động phân loại giao dịch, thống kê chi tiêu, dự báo tháng tới, phát hiện bất thường.
> Prerequisite: Phase 5 phải complete — cần Kafka consumer `transaction.completed`.

---

## Task 13: Spending Intelligence Service

**Status:** ⬜ TODO

**Objective:** Phân loại giao dịch tự động, thống kê và dự báo chi tiêu từ dữ liệu thực tế

### Part A — ML Models (Python, mở rộng FastAPI từ Task 10)

**Transaction Categorization:**

```python
# Dataset: tự tạo labeled dataset từ description patterns
# Minimum 500 samples, 7 categories, cân bằng các class
# Có thể augment bằng template-based generation

CATEGORIES = [
    "FOOD_DINING",       # "Grab Food", "bữa ăn", "coffee", "nhà hàng"
    "TRANSFER",          # "chuyển tiền", "transfer", tên người
    "SHOPPING",          # "mua sắm", "Shopee", "Lazada", "siêu thị"
    "BILLS_UTILITIES",   # "điện", "nước", "internet", "điện thoại"
    "ENTERTAINMENT",     # "xem phim", "game", "spotify"
    "HEALTH",            # "thuốc", "bệnh viện", "phòng khám"
    "OTHER",             # không khớp các category trên
]

# Pipeline: TF-IDF (max_features=5000, ngram_range=(1,2)) + Logistic Regression
# Vietnamese text: lowercase, remove special chars, basic tokenization
# Confidence threshold: 0.6 — dưới ngưỡng → UNCATEGORIZED

# Endpoint: POST /categorize
# Request: { "transactionId": "uuid", "description": "Grab Food order #12345" }
# Response: { "transactionId": "uuid", "category": "FOOD_DINING", "confidence": 0.92 }
```

**Spending Forecasting:**

```python
# Input: daily spending amounts của user trong 90 ngày qua
# Model option A: XGBoost Regressor với lag features (simpler, more robust với ít data)
# Model option B: Holt-Winters Exponential Smoothing (tốt cho time series có seasonality)
# → Chọn dựa trên cross-validation trên historical data

# Features (nếu dùng XGBoost Regressor):
# - lag_1 đến lag_7 (7 ngày trước)
# - rolling_mean_7, rolling_mean_30
# - day_of_week, day_of_month
# - month

# Predict: tổng chi tiêu từ hôm nay đến cuối tháng
# Confidence interval: bootstrap hoặc quantile regression

# Endpoint: POST /forecast
# Request: {
#   "userId": "uuid",
#   "historicalSpending": [{"date": "2026-12-01", "amount": 150000}, ...],
#   "targetDate": "2026-12-31"
# }
# Response: {
#   "forecastAmount": 2500000,
#   "confidenceInterval": {"lower": 2000000, "upper": 3100000},
#   "confidence": 0.78
# }
```

**Anomaly Detection:**

```python
# Method: Statistical — so sánh với rolling average + standard deviation
# Không cần ML model riêng — đơn giản nhưng hiệu quả

# Algorithm:
# 1. Tính average và std của daily spending per category trong 30 ngày qua
# 2. Nếu spending hôm nay > mean + 2*std → anomaly
# 3. Severity: WARNING (2-3 std), CRITICAL (>3 std)

# Endpoint: POST /anomaly-check
# Request: {
#   "userId": "uuid",
#   "recentSpending": {"FOOD_DINING": 500000, "SHOPPING": 2000000, ...},
#   "historicalBaseline": {"FOOD_DINING": {"mean": 150000, "std": 30000}, ...}
# }
# Response: {
#   "anomalies": [
#     {"category": "SHOPPING", "currentAmount": 2000000, "baseline": 300000, "severity": "CRITICAL", "deviationSigma": 5.67}
#   ]
# }
```

### Part B — Spring Boot Integration

**Kafka Consumer — `SpendingEventConsumer`:**

```java
@KafkaListener(topics = "transaction.completed", groupId = "spending-service")
void handleTransactionCompleted(TransactionCompletedEvent event) {
    // 1. Idempotency check (Redis)
    // 2. Chỉ xử lý giao dịch của sender (chi tiêu)
    // 3. Gọi POST /categorize với description
    // 4. Update transactions.category trong DB
    // 5. Check anomaly (async, không block consumer)
    // 6. Commit offset
}
```

**Endpoints:**

```
GET /api/v1/analytics/spending
Authorization: Bearer <access_token>
Query params:
  - from: ISO date (default: đầu tháng hiện tại)
  - to: ISO date (default: hôm nay)
  - groupBy: category | day | week | month (default: category)

Response:
{
  "period": {"from": "2026-12-01", "to": "2026-12-13"},
  "totalSpent": 3500000,
  "currency": "VND",
  "breakdown": [
    {
      "label": "FOOD_DINING",
      "amount": 800000,
      "percentage": 22.9,
      "transactionCount": 12,
      "vsLastPeriod": "+15.3%"
    },
    ...
  ]
}
```

```
GET /api/v1/analytics/forecast
Authorization: Bearer <access_token>

Response:
{
  "currentMonthSpent": 3500000,
  "forecastEndOfMonth": 8200000,
  "remainingDays": 18,
  "dailyAverage": 269230,
  "confidenceInterval": {"lower": 7000000, "upper": 9500000},
  "lastUpdated": "2026-12-13T21:00:00Z"
}
```

```
GET /api/v1/analytics/anomalies
Authorization: Bearer <access_token>

Response:
{
  "month": "2026-12",
  "anomalies": [
    {
      "category": "SHOPPING",
      "currentAmount": 2000000,
      "baselineAmount": 300000,
      "severity": "CRITICAL",
      "detectedAt": "2026-12-10T14:30:00Z"
    }
  ]
}
```

**DB change:** Thêm cột `category VARCHAR(50)` vào bảng `transactions` (Migration V7)

### Test Requirements

**Categorization:**
- [ ] Test: "Grab Food order #12345" → `FOOD_DINING` với confidence > 0.8
- [ ] Test: "Transfer to Nguyen Van A" → `TRANSFER`
- [ ] Test: "Shopee đơn hàng ABC" → `SHOPPING`
- [ ] Test: "Tiền điện tháng 12" → `BILLS_UTILITIES`
- [ ] Test: description ngẫu nhiên không khớp → `OTHER` hoặc `UNCATEGORIZED`

**Spending Analytics:**
- [ ] Test: 10 giao dịch FOOD_DINING tổng 500k → spending summary trả đúng breakdown
- [ ] Test: `groupBy=day` trả đúng aggregation theo ngày
- [ ] Test: `vsLastPeriod` tính đúng % thay đổi

**Forecast:**
- [ ] Test: forecast amount > 0
- [ ] Test: forecast amount >= currentMonthSpent (không dự báo về quá khứ)
- [ ] Test: confidence interval lower <= forecastAmount <= upper

**Anomaly:**
- [ ] Test: chi tiêu tăng đột biến 5x so với baseline → flagged CRITICAL
- [ ] Test: chi tiêu bình thường → không có anomaly

**Integration:**
- [ ] Test: transfer hoàn thành → Kafka event → consumer xử lý → transaction.category được set trong DB

### Definition of Done

Tạo 20+ giao dịch đa dạng → xem spending breakdown → forecast cuối tháng hợp lý → anomaly report đúng
