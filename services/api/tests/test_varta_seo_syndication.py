"""Tests for Chanikya Varta SSR Permalinks, Permanent No-404 Archive, Google News Sitemap, RSS 2.0 & E-E-A-T Pages."""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from api import routes_varta_seo
from api.main import create_app
from fastapi.testclient import TestClient


class _DummySeoPool:
    def __init__(self) -> None:
        now = datetime.now(UTC)
        self.rows = [
            {
                "id": uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                "post_type": "company_news",
                "title": "Guntur Fresh Dental Clinic Launch",
                "subtitle": "Zero-Wait Laser Care Center Opens",
                "body": "Amaravati Dental Care inaugurates its new laser dentistry branch in Guntur today.",
                "city": "Guntur",
                "country": "IN",
                "tags": ["guntur", "dental"],
                "photo_url": "/media/sabha/cover1.webp",
                "cover_image_url": "/media/sabha/cover1.webp",
                "media_urls": ["/media/sabha/p1.webp", "/media/sabha/p2.webp"],
                "summary_bullets": ["Laser Wing Open", "Direct Booking"],
                "author_name": "Dr. Kavya Rao",
                "reading_time_min": 2,
                "cta_label": "Visit Clinic",
                "external_url": "https://amaravati.example.org",
                "article_slug": "guntur-fresh-dental-clinic",
                "seo_title": "Guntur Fresh Dental Clinic Opens Today",
                "seo_description": "Official launch of Amaravati Dental Clinic in Guntur.",
                "seo_keywords": ["guntur", "dental", "clinic"],
                "og_image_url": "/media/sabha/cover1.webp",
                "canonical_url": None,
                "category_name": "Dentists",
                "is_varta_paid": True,
                "article_kind": "news",
                "event_date": None,
                "event_venue": None,
                "expires_at": now + timedelta(days=29),
                "created_at": now - timedelta(hours=3),
                "profile_slug": "amaravati-dental",
                "trade_name": "Amaravati Dental Care",
                "verification_level": "registry_verified",
                "logo_url": None,
            },
            {
                "id": uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                "post_type": "company_news",
                "title": "Old 45-Day Archived Export Expo",
                "subtitle": "Historic spice conference recap",
                "body": "Annual Guntur chillies export summit held last month.",
                "city": "Guntur",
                "country": "IN",
                "tags": ["spices", "export"],
                "photo_url": "/media/sabha/old.webp",
                "cover_image_url": "/media/sabha/old.webp",
                "media_urls": [],
                "summary_bullets": [],
                "author_name": "Guntur Spice Guild",
                "reading_time_min": 3,
                "cta_label": None,
                "external_url": None,
                "article_slug": "old-export-expo",
                "seo_title": "Old Export Expo Summary",
                "seo_description": "Archived export summit press release.",
                "seo_keywords": ["spices"],
                "og_image_url": "/media/sabha/old.webp",
                "canonical_url": None,
                "category_name": "Agriculture & Spices",
                "is_varta_paid": True,
                "article_kind": "event",
                "event_date": "2026-10-20",
                "event_venue": "Guntur Hall",
                "expires_at": now - timedelta(days=10),
                "created_at": now - timedelta(days=40),
                "profile_slug": "guntur-spice-guild",
                "trade_name": "Guntur Spice Guild",
                "verification_level": "contact_verified",
                "logo_url": None,
            },
        ]

    async def fetch(self, query: str, *args):
        q = " ".join(query.split())
        if "FROM business_posts post" in q:
            now = datetime.now(UTC)
            out = list(self.rows)
            if args and isinstance(args[0], datetime):
                since_dt = args[0]
                out = [r for r in out if r["created_at"] >= since_dt and (r["expires_at"] is None or r["expires_at"] > now)]
            return out
        return []

    async def fetchrow(self, query: str, *args):
        target = str(args[0])
        for r in self.rows:
            if r["article_slug"] == target or str(r["id"]) == target:
                return r
        return None


def test_ssr_permalinks_permanent_archive_sitemaps_rss_and_eeat(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummySeoPool()
    app = create_app(pool=pool)
    client = TestClient(app)

    # 1. Clean SSR permalink returns full NewsArticle JSON-LD + max-image-preview:large
    active_ssr = client.get("/varta/guntur-fresh-dental-clinic")
    assert active_ssr.status_code == 200
    assert "max-image-preview:large" in active_ssr.text
    assert '"@type": "NewsArticle"' in active_ssr.text
    assert "Guntur Fresh Dental Clinic Opens Today" in active_ssr.text
    assert "Archived Announcement" not in active_ssr.text

    # 2. Expired article (> 30 days) NEVER 404s -> returns 200 OK with Archived Announcement banner
    archived_ssr = client.get("/varta/old-export-expo")
    assert archived_ssr.status_code == 200
    assert "Archived Announcement" in archived_ssr.text
    assert '"@type": "NewsArticle"' in archived_ssr.text

    # 3. Google News XML Sitemap contains ONLY <= 48h active article
    news_xml = client.get("/varta/news-sitemap.xml")
    assert news_xml.status_code == 200
    assert "guntur-fresh-dental-clinic" in news_xml.text
    assert "old-export-expo" not in news_xml.text
    assert "<news:news>" in news_xml.text

    # 4. Standard Sitemap keeps BOTH active and archived URLs indexed
    full_xml = client.get("/varta/sitemap.xml")
    assert full_xml.status_code == 200
    assert "guntur-fresh-dental-clinic" in full_xml.text
    assert "old-export-expo" in full_xml.text

    # 5. RSS 2.0 feeds (global + city + category)
    rss = client.get("/varta/rss.xml")
    assert rss.status_code == 200
    assert '<rss version="2.0"' in rss.text
    assert "<enclosure url=" in rss.text
    assert "/varta/guntur-fresh-dental-clinic</link>" in rss.text

    # 6. Trust & E-E-A-T Transparency Pages + IndexNow txt key
    for path in ("/varta/about", "/varta/editorial-policy", "/varta/contact"):
        res = client.get(path)
        assert res.status_code == 200
        assert "Chanikya V" in res.text

    monkeypatch.setenv("INDEXNOW_KEY", "chanikya-test-key-123")
    key_res = client.get("/chanikya-test-key-123.txt")
    assert key_res.status_code == 200
    assert key_res.text == "chanikya-test-key-123"


def test_indexnow_and_syndication_webhook_ping(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("INDEXNOW_KEY", "idx-key-999")
    monkeypatch.setenv("VARTA_SYNDICATION_WEBHOOK_URL", "https://hooks.example.org/varta")
    posted: list[tuple[str, dict]] = []

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> None:
            return None

        async def post(self, url: str, json: dict):
            posted.append((url, json))
            return httpx.Response(200)

    monkeypatch.setattr(httpx, "AsyncClient", _FakeAsyncClient)
    asyncio.run(
        routes_varta_seo.ping_search_and_syndication(
            {
                "id": "111",
                "title": "Test Launch",
                "subtitle": "Sub",
                "cover_image_url": "/media/sabha/c.webp",
                "city": "Guntur",
                "country": "IN",
                "meta_tags": {"slug": "test-launch"},
            },
            "https://chanikya.co.in",
        )
    )
    urls = [u for u, _ in posted]
    assert "https://api.indexnow.org/indexnow" in urls
    assert "https://hooks.example.org/varta" in urls
