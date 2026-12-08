"""Tests for Chanikya Sabha Free Post SSR Permalinks, Product/Offer JSON-LD, XML Sitemap, RSS 2.0 & IndexNow."""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime

import httpx
import pytest
from api import routes_sabha_seo, routes_social
from api.main import create_app
from fastapi.testclient import TestClient


class _DummySabhaSeoPool:
    def __init__(self) -> None:
        now = datetime.now(UTC)
        self.rows = [
            {
                "id": uuid.UUID("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                "post_type": "b2c_offer",
                "title": "Weekend Laser Teeth Whitening Package",
                "body": "Flat 40% off in-clinic laser whitening session at our Brodipet studio.",
                "city": "Guntur",
                "country": "IN",
                "tags": ["dental", "whitening", "guntur"],
                "price_hint": "INR 2999",
                "moq_hint": "1 appointment",
                "photo_url": "/media/sabha/offer1.webp",
                "media_urls": ["/media/sabha/offer1.webp", "/media/sabha/offer2.webp"],
                "external_url": "https://amaravati.example.org/whitening",
                "article_slug": "weekend-laser-whitening-abc123",
                "seo_title": "Weekend Laser Teeth Whitening Guntur Offer",
                "seo_description": "40% off teeth whitening package in Guntur.",
                "seo_keywords": ["dental", "whitening"],
                "category_name": "Dentists",
                "linked_item_id": None,
                "created_at": now,
                "profile_slug": "amaravati-dental",
                "trade_name": "Amaravati Dental Care",
                "biz_city": "Guntur",
                "biz_country": "IN",
            }
        ]

    async def fetch(self, query: str, *args):
        q = " ".join(query.split())
        if "FROM business_posts post" in q:
            return self.rows
        return []

    async def fetchrow(self, query: str, *args):
        q = " ".join(query.split())
        if "FROM business_posts post" in q:
            target = str(args[0])
            for r in self.rows:
                if r["article_slug"] == target or str(r["id"]) == target:
                    return r
            return None
        if q.startswith("INSERT INTO business_posts"):
            pid = uuid.uuid4()
            post = {
                "id": pid,
                "post_type": args[1],
                "title": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "tags": args[6],
                "price_hint": args[7],
                "moq_hint": args[8],
                "photo_url": args[9],
                "media_urls": ["/media/sabha/1.webp"],
                "video_url": None,
                "promo_badge": args[12],
                "category_name": args[13],
                "linked_item_id": None,
                "external_url": args[15],
                "article_slug": args[21] if len(args) > 21 else "auto-slug-112233",
                "seo_title": args[22] if len(args) > 22 else args[2],
                "seo_description": args[23] if len(args) > 23 else args[3][:120],
                "seo_keywords": args[24] if len(args) > 24 else [],
                "like_count": 0,
                "is_varta_paid": False,
                "article_kind": None,
                "event_date": None,
                "event_venue": None,
                "created_at": datetime.now(UTC),
            }
            return post
        return None


def test_sabha_ssr_product_jsonld_sitemap_and_rss(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummySabhaSeoPool()
    app = create_app(pool=pool)
    client = TestClient(app)

    ssr = client.get("/sabha/weekend-laser-whitening-abc123")
    assert ssr.status_code == 200
    assert "max-image-preview:large" in ssr.text
    assert '"@type": "Product"' in ssr.text
    assert '"price": "2999"' in ssr.text
    assert "Weekend Laser Teeth Whitening Guntur Offer" in ssr.text

    sitemap = client.get("/sabha/sitemap.xml")
    assert sitemap.status_code == 200
    assert "/sabha/weekend-laser-whitening-abc123" in sitemap.text

    for rss_path in (
        "/sabha/rss.xml",
        "/sabha/rss/city/guntur.xml",
        "/sabha/rss/category/dentists.xml",
    ):
        rss = client.get(rss_path)
        assert rss.status_code == 200
        assert '<rss version="2.0"' in rss.text
        assert "/sabha/weekend-laser-whitening-abc123</link>" in rss.text


def test_sabha_create_post_returns_permalink_and_fires_indexnow(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummySabhaSeoPool()
    monkeypatch.setenv("INDEXNOW_KEY", "sabha-idx-777")
    monkeypatch.setenv("SABHA_SYNDICATION_WEBHOOK_URL", "https://hooks.example.org/sabha")
    pinged: list[str] = []

    async def _fake_pub(_request, slug: str):
        return pool, {
            "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
            "slug": slug,
            "trade_name": "Amaravati Dental Care",
            "city": "Guntur",
            "country": "IN",
            "category": "Dentists",
            "sabha_membership_status": "approved",
        }

    class _FakeClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> None:
            return None

        async def post(self, url: str, json: dict):
            pinged.append(url)
            return httpx.Response(200)

    monkeypatch.setattr(routes_social, "publishing_profile", _fake_pub)
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)

    app = create_app(pool=pool)
    client = TestClient(app)

    res = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Zero Waiting Root Canal Package",
            "body": "Walk in today with direct consultation and 3D digital scan.",
            "price_hint": "INR 3500",
            "media_urls": ["/media/sabha/1.webp"],
            "article_slug": "zero-wait-rct",
            "genuineness_confirmed": True,
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert "/sabha/zero-wait-rct-" in data["permalink"]
    assert "https://api.indexnow.org/indexnow" in pinged
    assert "https://hooks.example.org/sabha" in pinged

    asyncio.run(routes_sabha_seo.ping_sabha_post_and_syndication({"id": "1", "article_slug": "x"}, "https://chanikya.co.in"))
