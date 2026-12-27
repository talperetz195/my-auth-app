from collections.abc import Callable
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from routers import admin_suppliers


class FakeResult:
    def __init__(self, data: list[dict[str, Any]]):
        self.data = data


class FakeQuery:
    def __init__(self, tables: dict[str, list[dict[str, Any]]], table_name: str):
        self.tables = tables
        self.table_name = table_name
        self.filters: list[tuple[str, Any]] = []
        self.action = "select"
        self.payload: dict[str, Any] | None = None

    def select(self, _columns: str) -> "FakeQuery":
        self.action = "select"
        return self

    def eq(self, column: str, value: Any) -> "FakeQuery":
        self.filters.append((column, value))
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
            if all(row.get(column) == value for column, value in self.filters)
        ]
        if self.action == "update":
            for row in matched:
                row.update(self.payload or {})
        return FakeResult(matched)


class FakeSupabase:
    def __init__(self, users: list[dict[str, Any]], suppliers: list[dict[str, Any]]):
        self.tables = {"users": users, "suppliers": suppliers}

    def table(self, table_name: str) -> FakeQuery:
        return FakeQuery(self.tables, table_name)


@pytest.fixture
def client_factory() -> Callable[[str | None], tuple[TestClient, FakeSupabase]]:
    def create(role: str | None) -> tuple[TestClient, FakeSupabase]:
        users = [{"id": 1, "role": role}] if role is not None else [{"id": 1}]
        users.append({"id": 2, "role": "supplier"})
        supabase = FakeSupabase(
            users,
            [{"id": 10, "user_id": 2, "status": "pending"}],
        )
        app = FastAPI()
        app.include_router(admin_suppliers.router)
        app.dependency_overrides[admin_suppliers.get_supabase_client] = lambda: supabase
        return TestClient(app), supabase

    return create


@pytest.mark.parametrize("role", ["couple", "supplier", None, "moderator"])
@pytest.mark.parametrize(
    ("path", "payload"),
    [
        ("/api/admin/suppliers/pending", None),
        (
            "/api/admin/suppliers/10/decision",
            {"decision": "approved"},
        ),
    ],
)
def test_non_admin_cannot_access_admin_endpoints(
    client_factory: Callable[[str | None], tuple[TestClient, FakeSupabase]],
    role: str | None,
    path: str,
    payload: dict[str, Any] | None,
) -> None:
    client, supabase = client_factory(role)

    if payload is None:
        response = client.get(path, headers={"x-user-id": "1"})
    else:
        response = client.patch(path, headers={"x-user-id": "1"}, json=payload)

    assert response.status_code == 403
    assert supabase.tables["suppliers"][0]["status"] == "pending"
    user = next(user for user in supabase.tables["users"] if user["id"] == 2)
    assert user["role"] == "supplier"


@pytest.mark.parametrize(
    ("path", "payload"),
    [
        ("/api/admin/suppliers/pending", None),
        (
            "/api/admin/suppliers/10/decision",
            {"decision": "approved"},
        ),
    ],
)
def test_admin_can_access_admin_endpoints(
    client_factory: Callable[[str | None], tuple[TestClient, FakeSupabase]],
    path: str,
    payload: dict[str, Any] | None,
) -> None:
    client, _ = client_factory("admin")

    if payload is None:
        response = client.get(path, headers={"x-user-id": "1"})
    else:
        response = client.patch(path, headers={"x-user-id": "1"}, json=payload)

    assert response.status_code == 200


def test_unknown_user_is_forbidden(
    client_factory: Callable[[str | None], tuple[TestClient, FakeSupabase]],
) -> None:
    client, _ = client_factory("admin")

    response = client.get(
        "/api/admin/suppliers/pending",
        headers={"x-user-id": "999"},
    )

    assert response.status_code == 403


def test_missing_user_id_header_uses_fastapi_validation_status(
    client_factory: Callable[[str | None], tuple[TestClient, FakeSupabase]],
) -> None:
    client, _ = client_factory("admin")

    response = client.get("/api/admin/suppliers/pending")

    assert response.status_code == 422
