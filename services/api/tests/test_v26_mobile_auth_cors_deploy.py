"""Tests for v26 Native App Bearer Auth, CORS Preflight & Live OTA Update Feeds."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class _V26Pool:
    def __init__(self) -> None:
        self.accounts: dict[str, dict[str, Any]] = {}
        self.downloads: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "slug": "chanikya-android-apk",
                "title": "Chanikya Android App",
                "platform": "android",
                "version": "2.6.0",
                "min_supported_version": "2.4.0",
                "force_update": True,
                "release_notes": "Adds direct Labour Licence uploads & faster search.",
                "summary": "Official Android build.",
                "file_url": "/media/downloads/chanikya-android.apk",
                "external_url": None,
                "file_size_label": "14.2 MB",
                "sha256_checksum": "abc123",
                "updater_signature": None,
                "is_featured": True,
                "is_active": True,
                "download_count": 0,
                "sort_order": 1,
                "created_at": datetime.now(UTC),
                "updated_at": datetime.now(UTC),
            },
            {
                "id": str(uuid.uuid4()),
                "slug": "chanikya-win-desktop",
                "title": "Chanikya Windows App",
                "platform": "windows",
                "version": "2.6.1",
                "min_supported_version": "1.0.0",
                "force_update": False,
                "release_notes": "Desktop updater check.",
                "summary": "Official Windows NSIS.",
                "file_url": None,
                "external_url": "https://chanikya.co.in/releases/chanikya-2.6.1.exe",
                "file_size_label": "28 MB",
                "sha256_checksum": "def456",
                "updater_signature": "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWdu",
                "is_featured": True,
                "is_active": True,
                "download_count": 0,
                "sort_order": 2,
                "created_at": datetime.now(UTC),
                "updated_at": datetime.now(UTC),
            },
        ]

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        if "INSERT INTO chanikya_accounts" in sql:
            aid = str(uuid.uuid4())
            row = {
                "id": aid,
                "display_name": args[0],
                "role_type": args[1],
                "channel": args[2],
                "contact_target": args[3],
                "interests": [],
                "created_at": datetime.now(UTC),
                "last_seen_at": datetime.now(UTC),
            }
            self.accounts[aid] = row
            return row
        if "FROM chanikya_accounts WHERE id =" in sql:
            return self.accounts.get(str(args[0]))
        if "FROM download_assets" in sql and "WHERE platform = $1" in sql:
            plat = str(args[0])
            for d in self.downloads:
                if d["platform"] == plat and d["is_active"]:
                    return d
        return None


def _client(pool: _V26Pool) -> TestClient:
    app = create_app()
    app.state.repository = FakeRepository()
    app.state.pool = pool
    app.state.limiter = AllowAllLimiter()
    app.state.bridge = FakeBridge()
    app.state.redis = FakeRedis()
    return TestClient(app)


def test_v26_mobile_bearer_auth_and_tauri_cors() -> None:
    pool = _V26Pool()
    c = _client(pool)

    preflight = c.options(
        "/api/v1/auth/me",
        headers={
            "Origin": "tauri://localhost",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "tauri://localhost"

    send = c.post(
        "/api/v1/verify/send-otp",
        json={"channel": "email", "target": "mobile-owner@example.in", "country": "IN"},
    )
    assert send.status_code == 200
    code = send.json()["dev_preview_code"]
    confirm = c.post(
        "/api/v1/verify/confirm-otp",
        json={"channel": "email", "target": "mobile-owner@example.in", "code": code, "country": "IN"},
    )
    vtoken = confirm.json()["verification_token"]

    login = c.post(
        "/api/v1/auth/otp-login",
        json={
            "channel": "email",
            "target": "mobile-owner@example.in",
            "country": "IN",
            "verification_token": vtoken,
            "display_name": "Mobile Tester",
            "role_type": "business",
        },
    )
    assert login.status_code == 200
    bearer = login.json()["session_token"]
    assert "." in bearer

    c.cookies.clear()
    me = c.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {bearer}"})
    assert me.status_code == 200
    assert me.json()["signed_in"] is True
    assert me.json()["account"]["display_name"] == "Mobile Tester"


def test_v26_desktop_and_mobile_ota_update_feeds() -> None:
    pool = _V26Pool()
    c = _client(pool)

    mob_old = c.get("/api/v1/updates/mobile/android", params={"current_version": "2.5.0"})
    assert mob_old.status_code == 200
    assert mob_old.json()["update_available"] is True
    assert mob_old.json()["force_update"] is True
    assert mob_old.json()["latest_version"] == "2.6.0"

    mob_curr = c.get("/api/v1/updates/mobile/android", params={"current_version": "2.6.0"})
    assert mob_curr.status_code == 200
    assert mob_curr.json()["update_available"] is False

    win_old = c.get("/api/v1/updates/desktop/windows/x86_64/2.6.0")
    assert win_old.status_code == 200
    assert win_old.json()["version"] == "2.6.1"
    assert win_old.json()["signature"].startswith("dW50")

    win_curr = c.get("/api/v1/updates/desktop/windows/x86_64/2.6.1")
    assert win_curr.status_code == 204
