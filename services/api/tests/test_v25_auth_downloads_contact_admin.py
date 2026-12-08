"""Tests for v25 Downloads Center, Contact Inquiry Desk & Executive Admin Operations."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class _V25Pool:
    def __init__(self) -> None:
        self.assets: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "slug": "chanikya-pwa-desktop-mobile",
                "title": "Chanikya App (PWA)",
                "platform": "pwa",
                "version": "2.5.0",
                "summary": "Install Chanikya App cleanly.",
                "file_url": None,
                "external_url": "/#/downloads",
                "file_size_label": "1.2 MB",
                "sha256_checksum": None,
                "is_featured": True,
                "is_active": True,
                "download_count": 3,
                "sort_order": 1,
                "created_at": datetime.now(UTC),
                "updated_at": datetime.now(UTC),
            }
        ]
        self.inquiries: list[dict[str, Any]] = []
        self.accounts: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "display_name": "Rajesh Kumar",
                "role_type": "business",
                "channel": "google",
                "contact_target": "rajesh@example.in",
                "email": "rajesh@example.in",
                "avatar_url": None,
                "is_active": True,
                "created_at": datetime.now(UTC),
                "last_seen_at": datetime.now(UTC),
            }
        ]
        self.audits: list[dict[str, Any]] = []

    async def fetchval(self, sql: str, *args: Any) -> int:
        if "download_assets" in sql and "sum" in sql:
            return sum(a["download_count"] for a in self.assets)
        if "download_assets" in sql:
            return len(self.assets)
        if "contact_inquiries" in sql:
            return len(self.inquiries)
        if "chanikya_accounts" in sql:
            return len(self.accounts)
        if "categories" in sql:
            return 434
        return 0

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM download_assets" in sql:
            plat = args[0] if args else None
            return [a for a in self.assets if (plat is None or a["platform"] == plat)]
        if "FROM contact_inquiries" in sql:
            return self.inquiries
        if "FROM chanikya_accounts" in sql:
            return self.accounts
        if "FROM admin_audit_logs" in sql:
            return self.audits
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "UPDATE download_assets" in sql and "download_count = download_count + 1" in sql:
            slug = args[0]
            for a in self.assets:
                if a["slug"] == slug:
                    a["download_count"] += 1
                    a["updated_at"] = now
                    return a
            return None
        if "INSERT INTO download_assets" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "slug": args[0],
                "title": args[1],
                "platform": args[2],
                "version": args[3],
                "summary": args[4],
                "file_url": args[5],
                "external_url": args[6],
                "file_size_label": args[7],
                "sha256_checksum": args[8],
                "is_featured": args[9],
                "is_active": args[10],
                "sort_order": args[11],
                "download_count": 0,
                "created_at": now,
                "updated_at": now,
            }
            self.assets.append(row)
            return row
        if "INSERT INTO contact_inquiries" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "ticket_code": args[0],
                "sender_name": args[1],
                "sender_email": args[2],
                "sender_phone": args[3],
                "subject_category": args[4],
                "city": args[5],
                "country": args[6],
                "related_slug": args[7],
                "message": args[8],
                "status": "open",
                "admin_notes": None,
                "resolved_by": None,
                "created_at": now,
            }
            self.inquiries.append(row)
            return row
        if "UPDATE contact_inquiries" in sql:
            iid = str(args[0])
            for row in self.inquiries:
                if row["id"] == iid:
                    row["status"] = args[1]
                    row["admin_notes"] = args[2]
                    row["resolved_by"] = args[3]
                    return row
        if "UPDATE chanikya_accounts" in sql:
            aid = str(args[0])
            for acc in self.accounts:
                if acc["id"] == aid:
                    if args[1]:
                        acc["role_type"] = args[1]
                    if args[2] is not None:
                        acc["is_active"] = args[2]
                    return acc
        return None

    async def execute(self, sql: str, *args: Any) -> str:
        if "INSERT INTO admin_audit_logs" in sql:
            self.audits.append(
                {
                    "id": str(uuid.uuid4()),
                    "admin_email": args[0],
                    "action": args[1],
                    "target_type": args[2],
                    "target_id": args[3],
                    "created_at": datetime.now(UTC),
                }
            )
            return "INSERT 0 1"
        if "DELETE FROM download_assets" in sql:
            tid = str(args[0])
            before = len(self.assets)
            self.assets = [a for a in self.assets if a["id"] != tid]
            return "DELETE 1" if len(self.assets) < before else "DELETE 0"
        return "OK"


def _client(pool: _V25Pool) -> TestClient:
    app = create_app()
    app.state.repository = FakeRepository()
    app.state.pool = pool
    app.state.limiter = AllowAllLimiter()
    app.state.bridge = FakeBridge()
    app.state.redis = FakeRedis()
    return TestClient(app)


def test_v25_downloads_and_contact_pii_guard() -> None:
    pool = _V25Pool()
    c = _client(pool)

    dl_list = c.get("/api/v1/downloads")
    assert dl_list.status_code == 200
    assert len(dl_list.json()["downloads"]) == 1

    hit = c.post("/api/v1/downloads/chanikya-pwa-desktop-mobile/track")
    assert hit.status_code == 200
    assert hit.json()["asset"]["download_count"] == 4

    bad_contact = c.post(
        "/api/v1/contact",
        json={
            "sender_name": "Test User",
            "country": "IN",
            "message": "My PAN number is ABCDE1234F please verify",
        },
    )
    assert bad_contact.status_code == 422

    ok_contact = c.post(
        "/api/v1/contact",
        json={
            "sender_name": "Sri Durga Contractors",
            "sender_email": "contact@sridurga.in",
            "subject_category": "verification_compliance",
            "city": "Guntur",
            "country": "IN",
            "message": "Need quick help reviewing our CLRA Labour Licence upload.",
        },
    )
    assert ok_contact.status_code == 201
    assert ok_contact.json()["ticket_code"].startswith("INQ-")


def test_v25_admin_cookie_auth_downloads_accounts_and_inquiries() -> None:
    pool = _V25Pool()
    c = _client(pool)

    denied = c.post("/api/v1/admin/auth/token", json={"email": "outsider@example.com", "token": ""})
    assert denied.status_code == 403

    login = c.post("/api/v1/admin/auth/token", json={"email": "manojkadiyala8@gmail.com", "token": ""})
    assert login.status_code == 200
    assert login.json()["authenticated"] is True

    me = c.get("/api/v1/admin/me")
    assert me.status_code == 200
    assert me.json()["admin"]["email"] == "manojkadiyala8@gmail.com"

    c.post(
        "/api/v1/contact",
        json={"sender_name": "Rajesh", "country": "IN", "message": "Requesting callback for GMB claim."},
    )
    inq_list = c.get("/api/v1/admin/inquiries")
    assert inq_list.status_code == 200
    inq_id = inq_list.json()["inquiries"][0]["id"]

    triage = c.patch(
        f"/api/v1/admin/inquiries/{inq_id}",
        json={"status": "resolved", "admin_notes": "Verified via call"},
    )
    assert triage.status_code == 200
    assert triage.json()["inquiry"]["status"] == "resolved"

    created_dl = c.post(
        "/api/v1/admin/downloads",
        json={
            "slug": "chanikya-win-setup",
            "title": "Chanikya Windows Desktop App",
            "platform": "windows",
            "version": "2.5.0",
            "summary": "Official Windows installer",
            "external_url": "https://chanikya.co.in/downloads/win",
        },
    )
    assert created_dl.status_code == 201
    assert len(c.get("/api/v1/downloads").json()["downloads"]) == 2

    accs = c.get("/api/v1/admin/accounts").json()["accounts"]
    upd_acc = c.patch(f"/api/v1/admin/accounts/{accs[0]['id']}", json={"role_type": "professional"})
    assert upd_acc.status_code == 200
    assert upd_acc.json()["account"]["role_type"] == "professional"

    ov = c.get("/api/v1/admin/overview")
    assert ov.status_code == 200
    assert ov.json()["platform"]["umbrellasTotal"] == 34
    assert ov.json()["platform"]["categoriesTotal"] == 434

    assert c.post("/api/v1/admin/auth/logout").status_code == 200
