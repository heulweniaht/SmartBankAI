# Phase 4 — AI Pipeline

> **Mục tiêu:** Train Fraud Detection model đúng quy trình ML, serve qua FastAPI, tích hợp với Spring Boot.
> Phase này độc lập với Phase 3 — có thể làm **song song** với Task 7–8.
> Prerequisite: Phase 2 phải complete (cần Transfer flow để tích hợp).

---

## Task 9: AI Training Pipeline — Fraud Detection

**Status:** ⬜ TODO

**Objective:** Train và evaluate Fraud Detection model đúng quy trình, có reproducibility qua MLflow

### Environment

```
Python 3.11+
Libraries: pandas, numpy, scikit-learn, xgboost, imbalanced-learn, mlflow, matplotlib, seaborn, jupyter
```

### Implementation

**1. Data Preparation**

- Download PaySim dataset từ Kaggle (`paysim1.csv` hoặc `PS_20174392719_1491204439457_log.csv`)
- EDA (Exploratory Data Analysis):
  - Phân phối class: fraudulent vs legitimate (imbalanced ~0.1% fraud)
  - Phân phối `amount` (log scale)
  - Transaction types: CASH_IN, CASH_OUT, DEBIT, PAYMENT, TRANSFER
  - Fraud chỉ xảy ra trong CASH_OUT và TRANSFER
- Train/Validation/Test split: **60/20/20**, stratified by label `isFraud`
- Lưu splits ra file để reproducibility

**Feature Engineering:**
```python
features = [
    'amount',                          # raw amount
    'log_amount',                      # log1p transform
    'oldbalanceOrg',
    'newbalanceOrig',
    'oldbalanceDest',
    'newbalanceDest',
    'balance_diff_orig',               # newbalanceOrig - oldbalanceOrg + amount (should be 0 if honest)
    'balance_diff_dest',               # newbalanceDest - oldbalanceDest - amount (should be 0 if honest)
    'is_zero_balance_orig_after',      # newbalanceOrig == 0
    'is_zero_balance_dest_before',     # oldbalanceDest == 0
    'transaction_type_encoded',        # LabelEncoder
    'amount_to_orig_balance_ratio',    # amount / (oldbalanceOrg + 1)
    'step',                            # time step
    'hour_of_day',                     # step % 24
]
```

**2. Baseline Model**

```python
# Logistic Regression với class_weight='balanced'
# 5-fold cross-validation trên training set
# Log vào MLflow experiment: "fraud-detection-baseline"
# Log: params (C, solver), metrics (PR-AUC, ROC-AUC, F1, Recall@fraud)
```

**3. Main Model — XGBoost**

```python
# Hyperparameter grid:
params = {
    'scale_pos_weight': [10, 50, 100],  # handle imbalance
    'max_depth': [4, 6, 8],
    'learning_rate': [0.01, 0.1],
    'n_estimators': [100, 300, 500],
    'subsample': [0.8, 1.0],
    'colsample_bytree': [0.8, 1.0],
    'min_child_weight': [1, 5]
}

# RandomizedSearchCV (không FullGrid — quá lớn)
# Cross-validation: StratifiedKFold(n_splits=5), scoring='average_precision'
# Log từng experiment vào MLflow
# Best model evaluate trên holdout test set
```

**4. Supplementary — Isolation Forest**

```python
# Unsupervised anomaly detection
# Tune contamination: [0.001, 0.005, 0.01, 0.02]
# Evaluate: Precision@K, Recall@K trên fraud class
# Use case: detect novel fraud patterns không có trong training data
# Có thể dùng làm second-stage filter: nếu XGBoost score < threshold nhưng Isolation Forest score cao → review
```

**5. Metrics & Reporting — trên holdout test set**

```python
# Báo cáo đầy đủ:
- Confusion Matrix (normalized + raw counts)
- Precision-Recall Curve + PR-AUC score
- ROC Curve + ROC-AUC score
- Classification Report (precision, recall, F1 cho cả 2 class)
- Feature Importance (top 15 features)
- Threshold analysis: tradeoff Precision vs Recall tại các ngưỡng khác nhau

# Lưu tất cả plots làm MLflow artifacts
```

**6. MLflow Model Registry**

```python
# Register best XGBoost model:
mlflow.xgboost.log_model(model, "fraud_detector")
mlflow.register_model(model_uri, "FraudDetectionModel")

# Transition to Production stage
# Model card metadata:
{
    "dataset": "PaySim",
    "dataset_version": "v1.0",
    "training_date": "2026-12-13",
    "feature_count": 15,
    "pr_auc": 0.xxx,
    "roc_auc": 0.xxx,
    "threshold": 0.5,
    "risk_mapping": {"LOW": "<0.3", "MEDIUM": "0.3-0.7", "HIGH": ">0.7"}
}
```

### Test Requirements

- [ ] PR-AUC > 0.85 trên holdout test set (target minimum)
- [ ] Recall cho class fraud (isFraud=1) > 0.80
- [ ] XGBoost vượt Logistic Regression baseline về PR-AUC
- [ ] MLflow experiment tồn tại với đầy đủ: params, metrics, confusion matrix, PR curve
- [ ] Model registered trong MLflow Model Registry với stage = Production
- [ ] Model card đầy đủ metadata
- [ ] Training script chạy được end-to-end từ raw CSV → registered model

### Definition of Done

MLflow UI (`mlflow ui`) hiện experiment với metrics rõ ràng, model registered trong Model Registry, báo cáo evaluation đầy đủ

---

## Task 10: AI Fraud Detection Service (FastAPI) + Spring Boot Integration

**Status:** ⬜ TODO

**Objective:** Serve model qua REST API, tích hợp hoàn chỉnh với Core Banking

### Part A — FastAPI Service

**Project structure:**
```
ai-service/
├── app/
│   ├── main.py
│   ├── models/
│   │   └── fraud_detector.py    # Model loading + prediction
│   ├── schemas/
│   │   └── prediction.py        # Pydantic request/response schemas
│   ├── api/
│   │   └── routes.py
│   └── config.py
├── requirements.txt
├── Dockerfile
└── .env.example
```

**Endpoints:**

```
GET /health
Response: {
  "status": "healthy",
  "modelVersion": "1",
  "modelStage": "Production",
  "loadedAt": "2026-12-13T21:00:00Z"
}
```

```
POST /predict
Request:
{
  "transactionId": "uuid",
  "amount": 1000000.0,
  "senderOldBalance": 5000000.0,
  "senderNewBalance": 4000000.0,
  "receiverOldBalance": 0.0,
  "receiverNewBalance": 1000000.0,
  "transactionType": "TRANSFER",
  "step": 1,
  "description": "Transfer money"
}

Response:
{
  "transactionId": "uuid",
  "fraudProbability": 0.0234,
  "riskLevel": "LOW",          // LOW | MEDIUM | HIGH
  "modelVersion": "1",
  "modelName": "FraudDetectionModel",
  "assessedAt": "2026-12-13T21:00:00Z"
}
```

**Risk Level mapping:**
```python
def get_risk_level(probability: float) -> str:
    if probability < 0.3:
        return "LOW"
    elif probability < 0.7:
        return "MEDIUM"
    else:
        return "HIGH"
```

**Model loading:**
```python
# Load từ MLflow Model Registry khi startup
# Environment: MLFLOW_TRACKING_URI, MODEL_NAME, MODEL_STAGE
# Nếu load fail → service không start (fail fast)
# Reload model endpoint: POST /admin/reload-model (protected)
```

**Non-functional:**
- Request/response logging (không log sensitive financial data)
- Graceful shutdown: hoàn thành request đang xử lý trước khi stop
- Pydantic validation cho tất cả inputs

**Dockerfile:**
```dockerfile
FROM python:3.11-slim
# Multi-stage nếu cần giảm image size
# Health check: CMD curl -f http://localhost:8000/health
```

### Part B — Spring Boot Integration

**`FraudDetectionClient` (HTTP client):**
```java
// Dùng RestClient (Spring 6) hoặc WebClient
// Config:
// - connectTimeout: 3s
// - readTimeout: 5s
// - Retry: 2 lần, exponential backoff (1s, 2s), chỉ retry trên timeout/5xx
// - Fallback: nếu tất cả retry fail → FraudAssessment với riskLevel = UNKNOWN

FraudAssessment assess(TransactionContext context);
```

**Tích hợp vào Transfer flow (Task 6, bước 8):**
```java
// Trước khi debit/credit — sau khi lock wallets
FraudAssessment assessment = fraudDetectionClient.assess(transactionContext);

// Lưu vào fraud_assessments (trong cùng @Transactional)
fraudAssessmentRepository.save(assessment);

// Quyết định theo risk level:
switch (assessment.getRiskLevel()) {
    case HIGH:
        // Transaction status = FLAGGED
        // Tạo fraud_alert (status = PENDING)
        // KHÔNG debit/credit (tiền không di chuyển)
        // BR-09: AI chỉ đánh giá, không trực tiếp đổi balance
        // BR-10: HIGH risk phải chờ admin review
        break;
    case MEDIUM:
        log.warn("Medium risk transaction: {}", transactionId);
        // Tiếp tục xử lý bình thường, chỉ log warning
        break;
    case LOW:
    case UNKNOWN:
        // Tiếp tục bình thường
        break;
}
```

**Circuit Breaker (Resilience4j):**
```yaml
resilience4j:
  circuitbreaker:
    instances:
      fraudDetection:
        slidingWindowSize: 10
        failureRateThreshold: 50
        waitDurationInOpenState: 30s
        fallback: UNKNOWN_RISK_LEVEL
```

### Test Requirements

**FastAPI:**
- [ ] `GET /health` trả đúng schema với model version
- [ ] `POST /predict` với valid input → response đúng schema, `riskLevel` đúng mapping
- [ ] `POST /predict` với invalid input (amount < 0) → 422 validation error
- [ ] Model load từ MLflow thành công khi startup

**Spring Boot Integration:**
- [ ] Unit test: `FraudDetectionClient` mapping response → `FraudAssessment` đúng
- [ ] Test: transfer bình thường → `fraud_assessment` record tạo trong DB với `model_version`
- [ ] Test: mock AI trả HIGH risk → `fraud_alert` tạo, transaction status = FLAGGED, balance **không** thay đổi
- [ ] Test: mock AI trả MEDIUM risk → transaction tiếp tục SUCCESS, warning log
- [ ] Test: AI service timeout (mock slow response) → transaction tiếp tục với UNKNOWN, không block user
- [ ] Test: AI service connection refused → fallback UNKNOWN, transaction tiếp tục
- [ ] Test: circuit breaker open → không gọi AI service, dùng fallback ngay

### Definition of Done

Transfer → `fraud_assessment` trong DB có `model_version`, HIGH risk transfer → `fraud_alert` tạo + balance unchanged, AI service down → transfer vẫn hoạt động với UNKNOWN risk
