"""Fakes for API tests: no database, no Redis, no scraper."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

CARD_ROW: dict[str, Any] = {
    "id": "11111111-1111-1111-1111-111111111111",
    "name": "Koramangala Diagnostics",
    "kind": "business",
    "category_id": "health.diagnostics",
    "country": "IN",
    "city": "Bengaluru",
    "suburb": "Koramangala",
    "postcode": "560034",
    "verification_level": "contact_verified",
    "primary_contact_type": "phone",
    "primary_contact": "+919800000001",
    "primary_contact_trust": "direct_verified",
    "registry_status": "active",
    "freshness_days": 3.5,
    "distance_m": 1200.0,
}

CARD_ROW_2: dict[str, Any] = {
    **CARD_ROW,
    "id": "22222222-2222-2222-2222-222222222222",
    # A name that a spreadsheet would execute as a formula.
    "name": "=HYPERLINK(\"http://evil\")",
    "primary_contact": None,
    "distance_m": None,
}


class FakeRepository:
    def __init__(self) -> None:
        self.submissions: list[tuple[dict[str, Any], str | None]] = []
        self.phone_counts: dict[str, int] = {}
        self.jobs: dict[str, dict[str, Any]] = {}
        self.applications: list[tuple[str, dict[str, Any]]] = []

    async def search(self, **kwargs: Any) -> tuple[list[dict[str, Any]], int]:
        limit = kwargs.get("limit", 20)
        rows = [CARD_ROW, CARD_ROW_2][:limit]
        return rows, 2

    async def card(self, business_id: str) -> dict[str, Any] | None:
        if business_id == CARD_ROW["id"]:
            return CARD_ROW
        return None

    async def business_detail(self, business_id: str) -> dict[str, Any] | None:
        if business_id != CARD_ROW["id"]:
            return None
        return {
            "card": {**CARD_ROW, "lat": 12.9352, "lon": 77.6245, "website": "https://koramangala.example"},
            "contacts": [
                {"type": "phone", "value": "+919800000001", "trust": "direct_verified", "is_primary": True}
            ],
            "registries": [
                {"authority": "gstin", "identifier": "29ABCDE1234F1Z5", "status": "active", "source": "gstn"}
            ],
            "hours": {"mon": "09:00-19:00"},
            "hours_verified_at": "2026-12-01T09:00:00+00:00",
        }

    async def xray_by_host(self, host: str) -> dict[str, Any]:
        if host == "koramangala.example":
            return {
                "host": host,
                "found": True,
                "business": {**CARD_ROW, "lat": 12.9352, "lon": 77.6245, "domain_root": host},
                "contacts": [{"type": "phone", "value": "+919800000001", "trust": "direct_verified"}],
                "registries": [{"authority": "gstin", "identifier": "29ABCDE1234F1Z5", "status": "active"}],
                "showcase": None,
                "news": [],
            }
        return {"host": host, "found": False, "business": None, "contacts": [], "registries": [], "showcase": None, "news": []}

    async def index_documents(self, limit: int = 1000) -> list[dict[str, Any]]:
        return [CARD_ROW]

    async def news_feeds(self) -> list[dict[str, Any]]:
        return []

    async def create_submission(
        self, payload: dict[str, Any], phone: str | None, business_id: str | None = None
    ) -> tuple[str, str]:
        self.submissions.append((payload, phone, business_id))
        return "33333333-3333-3333-3333-333333333333", "submitted"

    async def business_exists(self, business_id: str) -> bool:
        return business_id == CARD_ROW["id"]

    async def categories(self) -> list[dict[str, Any]]:
        return [
            {"id": "health.diagnostics", "name": "Diagnostics", "parent_id": "health", "sector": "health", "businesses": 2},
            {"id": "packaging-manufacturers", "name": "Packaging manufacturers", "parent_id": None, "sector": "manufacturing", "businesses": 1},
        ]

    async def submissions_for_phone(self, phone: str) -> int:
        return self.phone_counts.get(phone, 0)

    async def news(
        self, country: str | None, sector: str | None, limit: int
    ) -> list[dict[str, Any]]:
        return [
            {
                "id": "44444444-4444-4444-4444-444444444444",
                "headline": "Sensex closes higher as bank stocks rally",
                "source_name": "Test Feed",
                "canonical_url": "https://example.test/story",
                "published_at": "2026-12-07T09:00:00+00:00",
                "country_tag": country or "IN",
                "sector_tag": sector or "finance",
            }
        ][:limit]

    async def list_jobs(
        self,
        *,
        q: str | None,
        country: str | None,
        city: str | None,
        category: str | None,
        job_type: str | None,
        remote: bool | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        jobs = list(self.jobs.values())
        if q:
            jobs = [job for job in jobs if q.lower() in job["title"].lower()]
        if country:
            jobs = [job for job in jobs if job["country"] == country]
        if job_type:
            jobs = [job for job in jobs if job["job_type"] == job_type]
        return jobs[offset : offset + limit], len(jobs)

    async def job(self, job_id: str) -> dict[str, Any] | None:
        return self.jobs.get(job_id)

    async def create_job(self, fields: dict[str, Any]) -> str:
        job_id = str(uuid.uuid4())
        self.jobs[job_id] = {
            **fields,
            "id": job_id,
            "verification_state": "unverified",
            "is_live": True,
            "expires_at": datetime.now(UTC) + timedelta(days=30),
            "created_at": datetime.now(UTC),
        }
        return job_id

    async def create_application(self, job_id: str, fields: dict[str, Any]) -> str:
        application_id = str(uuid.uuid4())
        self.applications.append((job_id, fields))
        return application_id

    async def pulse(self) -> dict[str, Any]:
        return {
            "businesses": 2,
            "countries": 1,
            "reachable_pct": 50.0,
            "fresh_pct": 100.0,
            "top_cities": [{"city": "Bengaluru", "count": 2}],
        }


class FakeRedis:
    def __init__(self) -> None:
        self.store: dict[str, str] = {}

    async def get(self, key: str) -> str | None:
        return self.store.get(key)

    async def set(self, key: str, value: str, ex: int | None = None) -> bool:
        self.store[key] = value
        return True

    async def aclose(self) -> None:
        return None


class AllowAllLimiter:
    async def allow(self, key: str) -> bool:
        return True


class DenyAllLimiter:
    async def allow(self, key: str) -> bool:
        return False


class FakeBridge:
    async def stream(self, query: str, country: str | None):
        yield {"event": "notice", "source": "demo", "detail": "fake bridge"}
        yield {**CARD_ROW, "source": "demo", "live": True}
