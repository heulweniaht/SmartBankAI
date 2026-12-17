from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field, field_validator, model_validator


class SpendingDirection(str, Enum):
    EXPENSE = "EXPENSE"
    INCOME = "INCOME"


class SpendingTransaction(BaseModel):
    transaction_id: str | None = None
    amount: float = Field(..., gt=0, allow_inf_nan=False)
    direction: SpendingDirection
    occurred_at: datetime
    description: str = Field(default="", max_length=500)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    currency: str = Field(default="VND", pattern=r"^[A-Z]{3}$")

    @field_validator("description")
    @classmethod
    def strip_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("category")
    @classmethod
    def strip_category(cls, value: str | None) -> str | None:
        if value is not None:
            value = value.strip()
            if not value:
                raise ValueError("Category must not be blank")
        return value


class SpendingDataRequest(BaseModel):
    transactions: list[SpendingTransaction] = Field(..., min_length=1, max_length=10000)

    @model_validator(mode="after")
    def require_single_currency(self):
        currencies = {transaction.currency for transaction in self.transactions}
        if len(currencies) != 1:
            raise ValueError("All transactions must use the same currency")
        return self


class CategorizeRequest(BaseModel):
    description: str = Field(..., min_length=1, max_length=500)

    @field_validator("description")
    @classmethod
    def require_nonblank_description(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Description must not be blank")
        return value


class CategorizeResponse(BaseModel):
    category: str
    status: str
    method: str = "keyword_rules"
    model_available: bool = False


class SpendingSummaryResponse(BaseModel):
    status: str
    transaction_count: int
    expense_count: int
    income_count: int
    total_expenses: float
    total_income: float
    by_category: dict[str, float]
    monthly_spending: dict[str, float]
    currency: str
    method: str = "request_data_aggregation"
    model_available: bool = False


class SpendingForecastResponse(BaseModel):
    status: str
    forecast_amount: float | None
    forecast_month: str | None
    observed_months: int
    currency: str
    method: str = "historical_monthly_average"
    model_available: bool = False
    limitation: str
