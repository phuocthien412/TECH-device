import pytest
from datetime import datetime, UTC
from httpx import AsyncClient
from unittest.mock import AsyncMock

from app.routers import admin as admin_router
from app.core import config as config_module
from app.main import app


def _override_admin_permission_dependency() -> None:
    for route in app.routes:
        if getattr(route, "path", "") != "/api/v1/admin/expiry-email/send":
            continue
        for dep in route.dependant.dependencies:
            app.dependency_overrides[dep.call] = lambda: {"id": "test-admin", "email": "admin@aitc-jsc.com"}
        return
    raise AssertionError("Target endpoint dependency not found for override")


def _matches_query(doc: dict, query: dict) -> bool:
    for key, value in query.items():
        if key == "$or":
            return any(_matches_query(doc, sub) for sub in value)
        if isinstance(value, dict):
            if "$in" in value:
                if doc.get(key) not in value["$in"]:
                    return False
                continue
            if "$exists" in value:
                exists = key in doc
                if exists != bool(value["$exists"]):
                    return False
                continue
        if doc.get(key) != value:
            return False
    return True


class _FakeCursor:
    def __init__(self, rows: list[dict]):
        self._rows = rows

    def sort(self, *_args, **_kwargs):
        return self

    async def to_list(self, length: int = 0):
        if length and length > 0:
            return self._rows[:length]
        return self._rows


class _FakeCollection:
    def __init__(self, rows: list[dict]):
        self._rows = rows

    async def find_one(self, query: dict):
        for row in self._rows:
            if _matches_query(row, query):
                return dict(row)
        return None

    def find(self, query: dict, _projection: dict | None = None):
        matched = [dict(row) for row in self._rows if _matches_query(row, query)]
        return _FakeCursor(matched)

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        target = None
        for row in self._rows:
            if _matches_query(row, query):
                target = row
                break
        if target is None and upsert:
            target = {}
            self._rows.append(target)
        if target is None:
            return
        for key, value in update.get("$set", {}).items():
            target[key] = value
        if upsert:
            for key, value in update.get("$setOnInsert", {}).items():
                target.setdefault(key, value)
        for key, value in update.get("$inc", {}).items():
            target[key] = int(target.get(key, 0) or 0) + int(value)

    async def update_many(self, _query: dict, _update: dict):
        return


class _FakeDB:
    def __init__(self, recipients: list[dict], throttle: list[dict]):
        self._collections = {
            "email_recipients": _FakeCollection(recipients),
            "email_manual_send_throttle": _FakeCollection(throttle),
        }

    def __getitem__(self, name: str):
        return self._collections[name]


@pytest.mark.asyncio
async def test_manual_send_api_expiry_blocks_when_recipient_in_cooldown(client: AsyncClient, monkeypatch):
    _override_admin_permission_dependency()
    email = "manual.expiry.cooldown@test.com"
    now = datetime.now(UTC).replace(tzinfo=None)

    fake_db = _FakeDB(
        recipients=[
            {
                "email": email,
                "recipient_group": "expiry",
                "last_sent_at": now,
                "send_count": 2,
                "updated_at": now,
                "created_at": now,
            }
        ],
        throttle=[],
    )
    monkeypatch.setattr(admin_router, "get_database", lambda: fake_db)
    monkeypatch.setattr(admin_router, "create_notification", AsyncMock())
    monkeypatch.setattr(admin_router, "get_email_service", AsyncMock(return_value=object()))

    response = await client.post(
        "/admin/expiry-email/send",
        json={"recipients": [email], "send_type": "expiry"},
    )

    assert response.status_code == 200
    payload = response.json()
    data = payload["data"]
    assert data["success"] is False
    assert data["skipped"] is True
    assert data["reason"] == "cooldown_active"
    assert email in data["blocked_recipients"]
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_manual_send_api_srl_actor_throttle_returns_429(client: AsyncClient, monkeypatch):
    _override_admin_permission_dependency()
    email = "manual.srl.throttle@test.com"
    now = datetime.now(UTC).replace(tzinfo=None)

    fake_db = _FakeDB(
        recipients=[
            {
                "email": email,
                "recipient_group": "srl",
                "last_sent_at": None,
                "send_count": 0,
                "updated_at": now,
                "created_at": now,
            }
        ],
        throttle=[],
    )
    monkeypatch.setattr(admin_router, "get_database", lambda: fake_db)
    monkeypatch.setattr(admin_router, "create_notification", AsyncMock())
    monkeypatch.setattr(admin_router, "get_email_service", AsyncMock(return_value=object()))

    monkeypatch.setattr(
        admin_router,
        "run_srl_export_once_for_recipients",
        AsyncMock(return_value={"enabled": True, "sent": 1, "skipped": False}),
    )
    monkeypatch.setattr(config_module.settings, "EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS", 0)
    monkeypatch.setattr(config_module.settings, "EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS", 60)

    first_response = await client.post(
        "/admin/expiry-email/send",
        json={"recipients": [email], "send_type": "srl"},
    )
    assert first_response.status_code == 200
    assert first_response.json()["data"]["sent"] == 1

    second_response = await client.post(
        "/admin/expiry-email/send",
        json={"recipients": [email], "send_type": "srl"},
    )
    assert second_response.status_code == 429
    app.dependency_overrides.clear()
