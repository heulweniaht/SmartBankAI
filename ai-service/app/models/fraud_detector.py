import logging
from datetime import datetime, UTC
from typing import Optional

import mlflow
import numpy as np

from app.core.config import settings
from app.schemas.prediction import RiskLevel, PredictRequest, PredictResponse

logger = logging.getLogger(__name__)


class FraudDetector:
    """Loads and serves the Fraud Detection model from MLflow Model Registry."""

    def __init__(self):
        self._model = None
        self._model_version: Optional[str] = None
        self._loaded_at: Optional[datetime] = None

    def load(self):
        """Load model from MLflow. Called at startup."""
        try:
            mlflow.set_tracking_uri(settings.mlflow_tracking_uri)
            model_uri = f"models:/{settings.model_name}/{settings.model_stage}"
            logger.info(f"Loading model from: {model_uri}")
            self._model = mlflow.sklearn.load_model(model_uri)

            # Get model version info
            client = mlflow.MlflowClient()
            versions = client.get_latest_versions(settings.model_name, stages=[settings.model_stage])
            if versions:
                self._model_version = versions[0].version
            else:
                self._model_version = "unknown"

            self._loaded_at = datetime.now(UTC)
            logger.info(f"Model loaded successfully. Version: {self._model_version}")
        except Exception as e:
            logger.error(f"Failed to load model: {e}")
            # Don't raise — service starts but returns UNKNOWN risk until model loads
            self._model = None

    def predict(self, request: PredictRequest) -> PredictResponse:
        """Predict fraud probability for a transaction."""
        if self._model is None:
            return self._fallback_response(request)

        try:
            features = self._extract_features(request)
            prob = float(self._model.predict_proba(features)[0][1])
            risk_level = self._get_risk_level(prob)

            return PredictResponse(
                transaction_id=request.transaction_id,
                fraud_probability=round(prob, 4),
                risk_level=risk_level,
                model_version=self._model_version or "unknown",
                model_name=settings.model_name,
                assessed_at=datetime.now(UTC),
            )
        except Exception as e:
            logger.error(f"Prediction error for transaction {request.transaction_id}: {e}")
            return self._fallback_response(request)

    def _extract_features(self, req: PredictRequest) -> np.ndarray:
        """Extract feature vector from request. Must match training features."""
        amount = req.amount
        log_amount = np.log1p(amount)
        balance_diff_sender = req.sender_new_balance - req.sender_old_balance + amount
        balance_diff_receiver = req.receiver_new_balance - req.receiver_old_balance - amount
        is_zero_balance_sender_after = 1.0 if req.sender_new_balance == 0 else 0.0
        is_zero_balance_receiver_before = 1.0 if req.receiver_old_balance == 0 else 0.0
        amount_to_balance_ratio = amount / (req.sender_old_balance + 1)
        is_transfer = 1.0 if req.transaction_type.value == "TRANSFER" else 0.0

        features = np.array([[
            amount,
            log_amount,
            req.sender_old_balance,
            req.sender_new_balance,
            req.receiver_old_balance,
            req.receiver_new_balance,
            balance_diff_sender,
            balance_diff_receiver,
            is_zero_balance_sender_after,
            is_zero_balance_receiver_before,
            amount_to_balance_ratio,
            is_transfer,
            req.step % 24,  # hour_of_day
        ]])
        return features

    def _get_risk_level(self, probability: float) -> RiskLevel:
        if probability < settings.fraud_low_threshold:
            return RiskLevel.LOW
        elif probability < settings.fraud_high_threshold:
            return RiskLevel.MEDIUM
        else:
            return RiskLevel.HIGH

    def _fallback_response(self, request: PredictRequest) -> PredictResponse:
        return PredictResponse(
            transaction_id=request.transaction_id,
            fraud_probability=0.0,
            risk_level=RiskLevel.UNKNOWN,
            model_version="unavailable",
            model_name=settings.model_name,
            assessed_at=datetime.now(UTC),
        )

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def model_version(self) -> Optional[str]:
        return self._model_version

    @property
    def loaded_at(self) -> Optional[datetime]:
        return self._loaded_at


# Singleton
fraud_detector = FraudDetector()
