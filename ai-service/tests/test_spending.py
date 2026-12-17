from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.models.fraud_detector import fraud_detector


@pytest.fixture(autouse=True)
def disable_fraud_model_loading(monkeypatch):
    monkeypatch.setattr(fraud_detector, "load", lambda: None)


def test_categorize_returns_unknown_for_unmatched_description():
    with TestClient(app) as client:
        response = client.post(
            "/spending/categorize",
            json={"description": "Unrecognized merchant"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "category": "UNKNOWN",
        "status": "unknown",
        "method": "keyword_rules",
        "model_available": False,
    }


def test_summary_aggregates_expenses_and_marks_unknown_category():
    transactions = [
        {
            "amount": 120,
            "direction": "EXPENSE",
            "occurred_at": "2026-01-05T12:00:00",
            "description": "Coffee shop",
        },
        {
            "amount": 80,
            "direction": "EXPENSE",
            "occurred_at": "2026-01-20T12:00:00",
            "description": "Unrecognized merchant",
        },
        {
            "amount": 500,
            "direction": "INCOME",
            "occurred_at": "2026-01-25T12:00:00",
        },
    ]

    with TestClient(app) as client:
        response = client.post("/spending/summary", json={"transactions": transactions})

    assert response.status_code == 200
    assert response.json()["status"] == "degraded"
    assert response.json()["total_expenses"] == 200
    assert response.json()["total_income"] == 500
    assert response.json()["by_category"] == {"FOOD": 120, "UNKNOWN": 80}
    assert response.json()["monthly_spending"] == {"2026-01": 200}


def test_forecast_requires_multiple_months_and_labels_baseline():
    transactions = [
        {
            "amount": 100,
            "direction": "EXPENSE",
            "occurred_at": "2026-01-05T12:00:00",
            "description": "Groceries",
        },
        {
            "amount": 300,
            "direction": "EXPENSE",
            "occurred_at": "2026-02-05T12:00:00",
            "description": "Groceries",
        },
    ]

    with TestClient(app) as client:
        response = client.post("/spending/forecast", json={"transactions": transactions})
        insufficient = client.post(
            "/spending/forecast",
            json={"transactions": transactions[:1]},
        )

    assert response.status_code == 200
    assert response.json()["status"] == "baseline"
    assert response.json()["forecast_amount"] == 200
    assert response.json()["forecast_month"] == "2026-03"
    assert response.json()["model_available"] is False
    assert insufficient.status_code == 200
    assert insufficient.json()["status"] == "insufficient_data"
    assert insufficient.json()["forecast_amount"] is None


def test_spending_summary_rejects_mixed_currency():
    transactions = [
        {
            "amount": 100,
            "direction": "EXPENSE",
            "occurred_at": "2026-01-05T12:00:00",
            "currency": "VND",
        },
        {
            "amount": 100,
            "direction": "EXPENSE",
            "occurred_at": "2026-01-06T12:00:00",
            "currency": "USD",
        },
    ]

    with TestClient(app) as client:
        response = client.post("/spending/summary", json={"transactions": transactions})

    assert response.status_code == 422
