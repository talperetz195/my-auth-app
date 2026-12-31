"""בדיקות ל-GET /api/suppliers/me (משימה 364.3) מול Supabase מזויף, בלי מסד אמיתי."""
import sys
import types
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


class FakeResult:
    def __init__(self, data: list[dict[str, Any]]):
        self.data = data


class FakeQuery:
    """תומך רק במה ש-/api/suppliers/me משתמש בו: select, eq, gte, in_, order, limit."""

    def __init__(self, rows: list[dict[str, Any]]):
        self.rows = rows
        self.filters: list = []
        self.order_by: str | None = None
        self.max_rows: int | None = None
        self.columns: list[str] | None = None

    def select(self, columns: str) -> "FakeQuery":
        # כמו Supabase: מחזירים רק את העמודות שנבחרו
        self.columns = [c.strip() for c in columns.split(",")]
        return self

    def eq(self, column: str, value: Any) -> "FakeQuery":
        self.filters.append(lambda row: row.get(column) == value)
        return self

    def gte(self, column: str, value: Any) -> "FakeQuery":
        self.filters.append(lambda row: str(row.get(column)) >= str(value))
        return self

    def in_(self, column: str, values: list[Any]) -> "FakeQuery":
        self.filters.append(lambda row: row.get(column) in values)
        return self

    def order(self, column: str) -> "FakeQuery":
        self.order_by = column
        return self

    def limit(self, count: int) -> "FakeQuery":
        self.max_rows = count
        return self

    def execute(self) -> FakeResult:
        matched = [dict(row) for row in self.rows if all(f(row) for f in self.filters)]
        if self.order_by:
            matched.sort(key=lambda row: str(row.get(self.order_by)))
        if self.max_rows is not None:
            matched = matched[: self.max_rows]
        if self.columns:
            matched = [{c: row.get(c) for c in self.columns} for row in matched]
        return FakeResult(matched)


class FakeSupabase:
    def __init__(self, tables: dict[str, list[dict[str, Any]]]):
        self.tables = {"users": [], "suppliers": [], "supplier_availability": [], **tables}

    def table(self, name: str) -> FakeQuery:
        return FakeQuery(self.tables[name])


# suppliers.py מייבא את supabase מ-db בזמן הייבוא. מתקינים מודול זמני,
# וכל בדיקה מחליפה אותו ב-Supabase מזויף משלה.
sys.modules.setdefault("db", types.ModuleType("db"))
sys.modules["db"].supabase = FakeSupabase({})

from routers import suppliers  # noqa: E402


def days_from_today(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def supplier_row(status: str = "approved", **overrides: Any) -> dict[str, Any]:
    return {
        "id": 7,
        "user_id": 1,
        "status": status,
        "business_name": "סטודיו בדיקה",
        "contact_name": "דנה",
        "phone": "050-1234567",
        "categories": ["photography"],
        "region": "center",
        "city": None,
        "description": None,
        "website": None,
        **overrides,
    }


def make_client(
    supplier: dict[str, Any] | None = None,
    availability: list[dict[str, Any]] | None = None,
    role: str = "supplier",
) -> TestClient:
    suppliers.supabase = FakeSupabase(
        {
            "users": [{"id": 1, "email": "s@example.com", "role": role}],
            "suppliers": [supplier] if supplier else [],
            "supplier_availability": availability or [],
        }
    )
    app = FastAPI()
    app.include_router(suppliers.router)
    return TestClient(app)


def availability(event_date: str, status: str, supplier_id: int = 7) -> dict[str, Any]:
    return {"supplier_id": supplier_id, "event_date": event_date, "status": status}


def test_approved_supplier_gets_own_details() -> None:
    client = make_client(supplier_row())

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    assert response.status_code == 200
    body = response.json()
    assert body["business_name"] == "סטודיו בדיקה"
    assert body["contact_name"] == "דנה"
    assert body["upcoming_unavailable"] == []
    # מידע פנימי לא נחשף
    assert "user_id" not in body
    assert "status" not in body


@pytest.mark.parametrize("status", ["pending", "rejected"])
def test_not_approved_supplier_is_forbidden(status: str) -> None:
    client = make_client(supplier_row(status=status))

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    assert response.status_code == 403
    assert response.json()["detail"] == "פרופיל הספק עדיין לא אושר"


def test_supplier_without_supplier_row_gets_404() -> None:
    client = make_client(supplier=None)

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    assert response.status_code == 404


def test_couple_cannot_use_supplier_endpoint() -> None:
    client = make_client(supplier_row(), role="couple")

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    assert response.status_code == 403


def test_missing_header_uses_fastapi_validation_status() -> None:
    client = make_client(supplier_row())

    response = client.get("/api/suppliers/me")

    assert response.status_code == 422


def test_past_dates_and_available_status_are_excluded() -> None:
    client = make_client(
        supplier_row(),
        [
            availability(days_from_today(-1), "booked"),     # עבר
            availability(days_from_today(3), "available"),   # פנוי
            availability(days_from_today(5), "blocked"),
            availability(days_from_today(0), "booked"),      # היום נכלל
            availability(days_from_today(2), "booked", supplier_id=99),  # ספק אחר
        ],
    )

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    assert response.json()["upcoming_unavailable"] == [
        {"event_date": days_from_today(0), "status": "booked"},
        {"event_date": days_from_today(5), "status": "blocked"},
    ]


def test_returns_at_most_five_dates_in_ascending_order() -> None:
    rows = [availability(days_from_today(d), "booked") for d in [9, 1, 7, 3, 5, 2, 8]]
    client = make_client(supplier_row(), rows)

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    dates = [item["event_date"] for item in response.json()["upcoming_unavailable"]]
    assert dates == [days_from_today(d) for d in [1, 2, 3, 5, 7]]


def test_me_route_is_not_parsed_as_supplier_id() -> None:
    client = make_client(supplier_row())

    response = client.get("/api/suppliers/me", headers={"x-user-id": "1"})

    # אילו "me" היה נתפס כ-{supplier_id}, התשובה הייתה 422 על מספר לא תקין
    assert response.status_code != 422
