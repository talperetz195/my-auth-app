import re
import sys
import types
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


class FakeResult:
    def __init__(self, data: list[dict[str, Any]]):
        self.data = data


class FakeQuery:
    def __init__(self, tables: dict[str, list[dict[str, Any]]], table_name: str):
        self.tables = tables
        self.table_name = table_name
        self.filters: list[tuple[str, str, Any]] = []
        self.action = "select"
        self.payload: dict[str, Any] | None = None

    def select(self, _columns: str) -> "FakeQuery":
        self.action = "select"
        return self

    def eq(self, column: str, value: Any) -> "FakeQuery":
        self.filters.append(("eq", column, value))
        return self

    def ilike(self, column: str, pattern: str) -> "FakeQuery":
        self.filters.append(("ilike", column, pattern))
        return self

    def insert(self, payload: dict[str, Any]) -> "FakeQuery":
        self.action = "insert"
        self.payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeQuery":
        self.action = "update"
        self.payload = payload
        return self

    def execute(self) -> FakeResult:
        rows = self.tables[self.table_name]
        matched = [
            row
            for row in rows
            if all(
                row.get(column) == value
                if operator == "eq"
                else re.fullmatch(
                    re.escape(str(value)).replace("%", ".*").replace("_", "."),
                    str(row.get(column) or ""),
                    flags=re.IGNORECASE,
                )
                is not None
                for operator, column, value in self.filters
            )
        ]
        if self.action == "update":
            for row in matched:
                row.update(self.payload or {})
        elif self.action == "insert":
            row = dict(self.payload or {})
            row.setdefault("id", max((item.get("id", 0) for item in rows), default=0) + 1)
            rows.append(row)
            matched = [row]
        return FakeResult([dict(row) for row in matched])


class FakeSupabase:
    def __init__(self, users: list[dict[str, Any]] | None = None):
        self.tables = {"users": users or [], "couple_profiles": []}

    def table(self, table_name: str) -> FakeQuery:
        return FakeQuery(self.tables, table_name)


# couple_profile imports `supabase` from db at module import time. Install a
# harmless placeholder before importing it; every test replaces it with its own fake.
sys.modules.setdefault("db", types.ModuleType("db"))
sys.modules["db"].supabase = FakeSupabase()

from routers import couple_profile  # noqa: E402


@pytest.fixture
def client_factory() -> Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]]:
    def create(users: list[dict[str, Any]]) -> tuple[TestClient, FakeSupabase]:
        supabase = FakeSupabase(users)
        couple_profile.supabase = supabase
        app = FastAPI()
        app.include_router(couple_profile.router)
        return TestClient(app), supabase

    return create


def profile_payload(**overrides: Any) -> dict[str, Any]:
    return {
        "partner1_name": "Ari",
        "partner2_name": "Noa",
        "partner2_email": "partner@example.com",
        "wedding_date": (date.today() + timedelta(days=30)).isoformat(),
        "sector": "traditional",
        "city": "Haifa",
        "guest_count": 120,
        **overrides,
    }


def user(user_id: int, email: str, role: str = "couple") -> dict[str, Any]:
    return {"id": user_id, "email": email, "role": role}


def test_existing_partner_is_linked_when_owner_saves(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, supabase = client_factory(
        [user(1, "owner@example.com"), user(2, "partner@example.com")]
    )
    saved = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(),
    )
    assert saved.status_code == 200

    response = client.get("/api/couple-profile", headers={"x-user-id": "2"})

    assert response.status_code == 200
    assert response.json()["profile"]["partner1_name"] == "Ari"
    assert response.json()["profile"]["partner2_user_id"] == 2
    assert supabase.tables["couple_profiles"][0]["partner2_user_id"] == 2


def test_partner_registering_after_save_is_linked_on_first_get(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, supabase = client_factory([user(1, "owner@example.com")])
    saved = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(),
    )
    assert saved.status_code == 200
    assert supabase.tables["couple_profiles"][0]["partner2_user_id"] is None

    supabase.tables["users"].append(user(2, "partner@example.com"))
    response = client.get("/api/couple-profile", headers={"x-user-id": "2"})

    assert response.status_code == 200
    assert response.json()["profile"]["partner2_user_id"] == 2
    assert supabase.tables["couple_profiles"][0]["partner2_user_id"] == 2


def test_partner_can_edit_shared_profile_without_creating_another_row(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, supabase = client_factory(
        [user(1, "owner@example.com"), user(2, "partner@example.com")]
    )
    client.put("/api/couple-profile", headers={"x-user-id": "1"}, json=profile_payload())
    client.get("/api/couple-profile", headers={"x-user-id": "2"})

    response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "2"},
        json=profile_payload(city="Jerusalem", partner2_email="other@example.com"),
    )

    assert response.status_code == 200
    owner_view = client.get("/api/couple-profile", headers={"x-user-id": "1"})
    assert owner_view.json()["profile"]["city"] == "Jerusalem"
    assert len(supabase.tables["couple_profiles"]) == 1
    assert supabase.tables["couple_profiles"][0]["partner2_email"] == "partner@example.com"


@pytest.mark.parametrize("partner_email", ["partner@example.com", None])
def test_partner_cannot_change_or_remove_owner_link(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
    partner_email: str | None,
) -> None:
    client, supabase = client_factory(
        [user(1, "owner@example.com"), user(2, "partner@example.com")]
    )
    client.put("/api/couple-profile", headers={"x-user-id": "1"}, json=profile_payload())
    client.get("/api/couple-profile", headers={"x-user-id": "2"})

    response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "2"},
        json=profile_payload(partner2_email=partner_email),
    )

    assert response.status_code == 200
    assert supabase.tables["couple_profiles"][0]["partner2_email"] == "partner@example.com"
    assert supabase.tables["couple_profiles"][0]["partner2_user_id"] == 2


def test_owner_can_remove_link_and_partner_then_sees_no_profile(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, supabase = client_factory(
        [user(1, "owner@example.com"), user(2, "partner@example.com")]
    )
    client.put("/api/couple-profile", headers={"x-user-id": "1"}, json=profile_payload())
    client.get("/api/couple-profile", headers={"x-user-id": "2"})

    response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(partner2_email=None),
    )

    assert response.status_code == 200
    assert supabase.tables["couple_profiles"][0]["partner2_email"] is None
    assert supabase.tables["couple_profiles"][0]["partner2_user_id"] is None
    assert client.get("/api/couple-profile", headers={"x-user-id": "2"}).json() == {
        "profile": None
    }


def test_unrelated_couple_gets_no_profile(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, _ = client_factory(
        [user(1, "owner@example.com"), user(2, "other@example.com")]
    )
    client.put("/api/couple-profile", headers={"x-user-id": "1"}, json=profile_payload())

    response = client.get("/api/couple-profile", headers={"x-user-id": "2"})

    assert response.status_code == 200
    assert response.json() == {"profile": None}


def test_email_like_wildcards_do_not_match_partner_email(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, _ = client_factory(
        [user(1, "owner@example.com"), user(2, "%@%.%"), user(3, "bxc@x.com")]
    )
    client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(partner2_email="b_c@x.com"),
    )

    for user_id in (2, 3):
        response = client.get("/api/couple-profile", headers={"x-user-id": str(user_id)})
        assert response.status_code == 200
        assert response.json() == {"profile": None}


def test_owner_cannot_enter_own_email_as_partner(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, _ = client_factory([user(1, "owner@example.com")])

    response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(partner2_email="OWNER@example.com"),
    )

    assert response.status_code == 400


def test_second_owner_cannot_link_partner_already_linked_elsewhere(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
) -> None:
    client, supabase = client_factory(
        [
            user(1, "owner1@example.com"),
            user(2, "partner@example.com"),
            user(3, "owner2@example.com"),
        ]
    )
    first = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(),
    )
    assert first.status_code == 200
    client.get("/api/couple-profile", headers={"x-user-id": "2"})

    response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "3"},
        json=profile_payload(partner1_name="Maya"),
    )

    assert response.status_code == 400
    assert len(supabase.tables["couple_profiles"]) == 1
    assert supabase.tables["couple_profiles"][0]["user_id"] == 1


@pytest.mark.parametrize("role", ["supplier", "admin"])
def test_supplier_and_admin_are_forbidden_from_get_and_put(
    client_factory: Callable[[list[dict[str, Any]]], tuple[TestClient, FakeSupabase]],
    role: str,
) -> None:
    client, _ = client_factory([user(1, f"{role}@example.com", role)])

    get_response = client.get("/api/couple-profile", headers={"x-user-id": "1"})
    put_response = client.put(
        "/api/couple-profile",
        headers={"x-user-id": "1"},
        json=profile_payload(),
    )

    assert get_response.status_code == 403
    assert put_response.status_code == 403
