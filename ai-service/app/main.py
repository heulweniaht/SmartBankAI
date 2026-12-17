import logging
import structlog
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import settings
from app.models.fraud_detector import fraud_detector

# Configure structured logging
structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.stdlib.add_log_level,
        structlog.processors.JSONRenderer(),
    ],
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: load ML model
    logger.info("Starting up SmartBank AI Service...")
    fraud_detector.load()
    if fraud_detector.is_loaded:
        logger.info(f"Model loaded. Version: {fraud_detector.model_version}")
    else:
        logger.warning("Model NOT loaded — service running in fallback mode (UNKNOWN risk)")
    yield
    # Shutdown
    logger.info("Shutting down SmartBank AI Service...")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Fraud Detection and Spending Intelligence Service for SmartBank AI",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080", "http://backend:8080"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=settings.debug)
