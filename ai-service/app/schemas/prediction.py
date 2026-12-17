from datetime import datetime
from enum import Enum
from pydantic import BaseModel, Field, UUID4


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    UNKNOWN = "UNKNOWN"


class TransactionType(str, Enum):
    TRANSFER = "TRANSFER"
    DEPOSIT = "DEPOSIT"
    WITHDRAWAL = "WITHDRAWAL"


class PredictRequest(BaseModel):
    transaction_id: str = Field(..., description="Transaction UUID")
    amount: float = Field(..., gt=0, description="Transaction amount in VND")
    sender_old_balance: float = Field(..., ge=0)
    sender_new_balance: float = Field(..., ge=0)
    receiver_old_balance: float = Field(..., ge=0)
    receiver_new_balance: float = Field(..., ge=0)
    transaction_type: TransactionType
    step: int = Field(default=1, ge=1, description="Time step")
    description: str = Field(default="", max_length=500)


class PredictResponse(BaseModel):
    transaction_id: str
    fraud_probability: float = Field(..., ge=0.0, le=1.0)
    risk_level: RiskLevel
    model_version: str
    model_name: str
    assessed_at: datetime


class HealthResponse(BaseModel):
    status: str
    model_version: str | None
    model_stage: str | None
    model_name: str | None
    loaded_at: datetime | None
