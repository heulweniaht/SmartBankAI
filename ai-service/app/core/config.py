from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # MLflow
    mlflow_tracking_uri: str = "http://localhost:5000"
    model_name: str = "FraudDetectionModel"
    model_stage: str = "Production"

    # App
    app_name: str = "SmartBank AI Service"
    app_version: str = "1.0.0"
    debug: bool = False

    # Risk thresholds
    fraud_low_threshold: float = 0.3
    fraud_high_threshold: float = 0.7


settings = Settings()
