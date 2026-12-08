"""Tests for Live Discovery Engine bridge, Indian town parsing, category explorer & server persistence."""

from __future__ import annotations

import asyncio

from api.main import create_app
from api.omni import parse_omni_query
from api.routes_discovery import persist_live_business
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class _DummyPool:
    def __init__(self) -> None:
        self.executed: list[tuple[str, tuple]] = []
        self.inserted_id = "99999999-9999-4999-8999-999999999999"

    async def fetchval(self, sql: str, *args):
        if "SELECT b.id FROM businesses" in sql:
            return None
        if "INSERT INTO businesses" in sql:
            self.executed.append((sql, args))
            return self.inserted_id
        return None

    async def execute(self, sql: str, *args) -> None:
        self.executed.append((sql, args))


def _app_with_pool(pool: _DummyPool | None = None):
    app = create_app(
        repository=FakeRepository(),
        redis=FakeRedis(),
        ratelimiter=AllowAllLimiter(),
        bridge=FakeBridge(),
    )
    app.state.pool = pool
    return app


def test_parse_omni_chilakaluripet_and_guntur_particular_queries() -> None:
    paints = parse_omni_query("jc paints in chilakaluripet")
    assert paints.city == "Chilakaluripet"
    assert paints.country == "IN"

    photo = parse_omni_query("moments photography in guntur")
    assert photo.city == "Guntur"
    assert photo.country == "IN"

    pallavi = parse_omni_query("pallavi dental clinc tenali")
    assert pallavi.was_corrected is True
    assert pallavi.corrected_query == "pallavi dental clinic tenali"
    assert pallavi.city == "Tenali"
    assert pallavi.country == "IN"
    assert pallavi.category_id == "dentists"


def test_suggest_resolves_chilakaluripet_and_paints() -> None:
    res = TestClient(_app_with_pool()).get("/api/v1/suggest", params={"q": "paints in chilak"})
    assert res.status_code == 200
    body = res.json()
    assert isinstance(body["suggestions"], list)


def test_persist_live_business_refuses_identity_numbers_and_saves_clean_card() -> None:
    pool = _DummyPool()

    async def run() -> tuple[str | None, str | None, str | None]:
        refused_aadhaar = await persist_live_business(
            pool,
            {"name": "Bad Aadhaar 2345 6789 0123", "city": "Guntur", "country": "IN"},
        )
        refused_pan = await persist_live_business(
            pool,
            {"name": "Bad PAN ABCDE1234F", "city": "Guntur", "country": "IN"},
        )
        saved = await persist_live_business(
            pool,
            {
                "name": "JC Paints",
                "city": "Chilakaluripet",
                "country": "IN",
                "category_id": "hardware",
                "primary_contact_type": "phone",
                "primary_contact": "9848012345",
                "website": "https://jcpaints.example",
            },
        )
        return refused_aadhaar, refused_pan, saved

    refused_aadhaar, refused_pan, saved = asyncio.run(run())
    assert refused_aadhaar is None
    assert refused_pan is None
    assert saved == _DummyPool().inserted_id
    assert any("INSERT INTO businesses" in sql for sql, _ in pool.executed)
    assert any("INSERT INTO business_contacts" in sql for sql, _ in pool.executed)


def test_persist_live_business_saves_all_contacts_backfills_and_indexes() -> None:
    class _BackfillPool(_DummyPool):
        def __init__(self) -> None:
            super().__init__()
            self.existing = False

        async def fetchval(self, sql: str, *args):
            if "SELECT b.id FROM businesses" in sql:
                return self.inserted_id if self.existing else None
            return await super().fetchval(sql, *args)

    class _MemIndex:
        def __init__(self) -> None:
            self.docs: list[dict] = []

        async def index(self, docs):
            self.docs.extend(docs)

    pool = _BackfillPool()
    idx = _MemIndex()

    async def run() -> None:
        await persist_live_business(
            pool,
            {
                "name": "JC Paints",
                "city": "Chilakaluripet",
                "country": "IN",
                "primary_contact_type": "phone",
                "primary_contact": "9959437819",
                "website": "https://jcpaints.example",
                "photo_url": "https://images.example/jc.jpg",
                "rating": 4.9,
                "contacts_extra": {
                    "phones": ["9959437819", "8885666418"],
                    "email": "sales@jcpaints.example",
                    "whatsapp": "9959437819",
                },
            },
            search_index=idx,
        )
        pool.existing = True
        await persist_live_business(
            pool,
            {
                "name": "JC Paints",
                "city": "Chilakaluripet",
                "country": "IN",
                "primary_contact_type": "phone",
                "primary_contact": "9848011122",
            },
            search_index=idx,
        )

    asyncio.run(run())
    contact_inserts = [args for sql, args in pool.executed if "INSERT INTO business_contacts" in sql]
    assert len(contact_inserts) >= 5
    assert any(args[1] == "email" and args[2] == "sales@jcpaints.example" for args in contact_inserts)
    assert any(args[1] == "whatsapp" and args[2] == "+919959437819" for args in contact_inserts)
    assert any("COALESCE(phone_e164" in sql for sql, _ in pool.executed)
    assert len(idx.docs) == 2
    assert idx.docs[0]["photo_url"] == "https://images.example/jc.jpg"
    assert any("category_id" in sql for sql, _ in pool.executed)


def test_persist_live_business_applies_fallback_category_id() -> None:
    pool = _DummyPool()
    asyncio.run(
        persist_live_business(
            pool,
            {"name": "Smile Care Dental", "city": "Guntur", "country": "IN", "category_id": "UnknownTradeLabel"},
            fallback_category_id="dentists",
        )
    )
    inserts = [args for sql, args in pool.executed if "INSERT INTO businesses" in sql]
    assert inserts and inserts[0][2] == "dentists"


def test_all_categories_endpoint_returns_taxonomy_and_filters() -> None:
    client = TestClient(_app_with_pool())
    res_all = client.get("/api/v1/categories/all", params={"country": "IN"})
    assert res_all.status_code == 200
    data_all = res_all.json()
    assert data_all["count"] >= 20

    res_filtered = client.get("/api/v1/categories/all", params={"country": "IN", "q": "paint"})
    assert res_filtered.status_code == 200
    assert res_filtered.json()["count"] >= 1


def test_admin_discovery_warm_persists_live_cards() -> None:
    pool = _DummyPool()
    client = TestClient(_app_with_pool(pool=pool))
    res = client.post("/api/v1/admin/discovery/warm", json={"query": "jc paints in chilakaluripet", "country": "IN"})
    assert res.status_code == 200
    body = res.json()
    assert body["fetched"] == 1
    assert body["saved"] == 1


def test_stream_endpoint_persists_valid_cards() -> None:
    pool = _DummyPool()
    client = TestClient(_app_with_pool(pool=pool))
    res = client.get("/stream", params={"q": "jc paints in chilakaluripet", "country": "IN"})
    assert res.status_code == 200
    assert "event: card" in res.text
    assert "event: done" in res.text
    assert any("INSERT INTO businesses" in sql for sql, _ in pool.executed)
