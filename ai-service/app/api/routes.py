import logging
from datetime import datetime, UTC

from fastapi import APIRouter
import structlog

from app.models.fraud_detector import fraud_detector
from app.schemas.prediction import PredictRequest, PredictResponse, HealthResponse
from app.schemas.spending import (
    CategorizeRequest,
    CategorizeResponse,
    SpendingDataRequest,
    SpendingForecastResponse,
    SpendingSummaryResponse,
)
from app.services.spending_intelligence import (
    categorize_description,
    forecast_spending,
    summarize_spending,
)

logger = logging.getLogger(__name__)
spending_logger = structlog.get_logger(__name__)

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="healthy" if fraud_detector.is_loaded else "degraded",
        model_version=fraud_detector.model_version,
        model_stage="Production",
        model_name=None,
        loaded_at=fraud_detector.loaded_at,
    )


@router.post("/predict", response_model=PredictResponse)
async def predict(request: PredictRequest):
    logger.info(f"Predict request for transaction: {request.transaction_id}, amount: {request.amount}")
    response = fraud_detector.predict(request)
    logger.info(f"Prediction result: txn={request.transaction_id}, risk={response.risk_level}, prob={response.fraud_probability}")
    return response


@router.post("/spending/categorize", response_model=CategorizeResponse)
async def categorize(request: CategorizeRequest):
    response = categorize_description(request.description)
    spending_logger.info("spending_categorized", status=response.status, category=response.category)
    return response


@router.post("/spending/summary", response_model=SpendingSummaryResponse)
async def spending_summary(request: SpendingDataRequest):
    response = summarize_spending(request)
    spending_logger.info(
        "spending_summary_created",
        status=response.status,
        transaction_count=response.transaction_count,
        currency=response.currency,
    )
    return response


@router.post("/spending/forecast", response_model=SpendingForecastResponse)
async def spending_forecast(request: SpendingDataRequest):
    response = forecast_spending(request)
    spending_logger.info(
        "spending_forecast_created",
        status=response.status,
        observed_months=response.observed_months,
        currency=response.currency,
    )
    return response
