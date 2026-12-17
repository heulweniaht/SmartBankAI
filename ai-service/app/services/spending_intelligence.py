from collections import defaultdict

from app.schemas.spending import (
    CategorizeResponse,
    SpendingDataRequest,
    SpendingForecastResponse,
    SpendingSummaryResponse,
    SpendingTransaction,
    SpendingDirection,
)


CATEGORY_KEYWORDS = {
    "FOOD": ("grocery", "groceries", "supermarket", "restaurant", "cafe", "coffee", "food", "mart"),
    "TRANSPORT": ("uber", "grab", "taxi", "bus", "metro", "fuel", "gas station", "parking"),
    "UTILITIES": ("electric", "electricity", "water bill", "internet", "phone bill", "utility"),
    "SHOPPING": ("shopping", "store", "retail", "clothing", "fashion", "electronics"),
    "HEALTHCARE": ("pharmacy", "hospital", "clinic", "doctor", "medical", "health"),
    "ENTERTAINMENT": ("movie", "cinema", "concert", "game", "streaming", "entertainment"),
    "EDUCATION": ("school", "tuition", "course", "education", "books"),
    "HOUSING": ("rent", "mortgage", "housing"),
    "TRANSFER": ("transfer", "remittance"),
}


def categorize_description(description: str) -> CategorizeResponse:
    normalized = description.casefold().strip()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in normalized for keyword in keywords):
            return CategorizeResponse(category=category, status="categorized")
    return CategorizeResponse(category="UNKNOWN", status="unknown")


def _transaction_category(transaction: SpendingTransaction) -> str:
    if transaction.category is not None:
        return transaction.category.strip().upper()
    return categorize_description(transaction.description).category


def summarize_spending(request: SpendingDataRequest) -> SpendingSummaryResponse:
    categories = defaultdict(float)
    monthly_spending = defaultdict(float)
    expenses = 0.0
    income = 0.0
    expense_count = 0
    income_count = 0
    has_unknown_category = False

    for transaction in request.transactions:
        if transaction.direction == SpendingDirection.EXPENSE:
            expense_count += 1
            expenses += transaction.amount
            month = transaction.occurred_at.strftime("%Y-%m")
            monthly_spending[month] += transaction.amount
            category = _transaction_category(transaction)
            categories[category] += transaction.amount
            has_unknown_category |= category == "UNKNOWN"
        else:
            income_count += 1
            income += transaction.amount

    currency = request.transactions[0].currency
    return SpendingSummaryResponse(
        status="degraded" if has_unknown_category else "complete",
        transaction_count=len(request.transactions),
        expense_count=expense_count,
        income_count=income_count,
        total_expenses=round(expenses, 2),
        total_income=round(income, 2),
        by_category={key: round(value, 2) for key, value in sorted(categories.items())},
        monthly_spending={
            key: round(value, 2) for key, value in sorted(monthly_spending.items())
        },
        currency=currency,
    )


def forecast_spending(request: SpendingDataRequest) -> SpendingForecastResponse:
    monthly_spending = defaultdict(float)
    for transaction in request.transactions:
        if transaction.direction == SpendingDirection.EXPENSE:
            month = transaction.occurred_at.strftime("%Y-%m")
            monthly_spending[month] += transaction.amount

    observed_months = sorted(monthly_spending)
    currency = request.transactions[0].currency
    if len(observed_months) < 2:
        return SpendingForecastResponse(
            status="insufficient_data",
            forecast_amount=None,
            forecast_month=None,
            observed_months=len(observed_months),
            currency=currency,
            limitation=(
                "At least two distinct months with expense transactions are required. "
                "No trained forecasting model or historical dataset is configured."
            ),
        )

    average = sum(monthly_spending.values()) / len(observed_months)
    year, month = map(int, observed_months[-1].split("-"))
    next_month = f"{year + (month == 12):04d}-{1 if month == 12 else month + 1:02d}"
    return SpendingForecastResponse(
        status="baseline",
        forecast_amount=round(average, 2),
        forecast_month=next_month,
        observed_months=len(observed_months),
        currency=currency,
        limitation=(
            "Arithmetic mean of submitted monthly expense totals, not a trained model. "
            "Assumes the submitted months are representative; no accuracy is established."
        ),
    )
