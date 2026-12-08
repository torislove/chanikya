"""Tests for v29 Cloudflare R2 Storage, Admin Social Studio -> Varta+Sabha, Programmatic/SSR SEO & Dark Default."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any, Self

from api.main import create_app
from api.r2_storage import _sign_v4_headers
from api.routes_admin import _sign_admin_email
from api.social_syndicator import detect_social_platform
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class _V29Pool:
    def __init__(self) -> None:
        self.channels: list[dict[str, Any]] = []
        self.posts: list[dict[str, Any]] = []
        self.sites: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "slug": "apollo-cnc",
                "trade_name": "Apollo CNC Works",
                "tagline": "5-Axis Industrial Machining in Hyderabad",
                "about": "ISO certified precision workshop.",
                "category": "Hospitals & Precision",
                "country": "IN",
                "city": "Hyderabad",
                "address_line": "Balanagar Industrial Estate",
                "phone": "+919848011223",
                "whatsapp": "+919848011223",
                "verification_level": "registry_verified",
            }
        ]
        self.businesses: list[dict[str, Any]] = [
            {
                "name": "Care Multi-Specialty Hospital",
                "city": "Hyderabad",
                "country": "IN",
                "category_id": "hospitals",
                "primary_phone": "+914012345678",
                "website": "https://care.example",
                "address": "Banjara Hills",
            }
        ]

    async def fetchval(self, sql: str, *args: Any) -> Any:
        if "FROM businesses" in sql and "count(*)" in sql:
            return len(self.businesses)
        return 0

    async def execute(self, sql: str, *args: Any) -> str:
        return "OK"

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "FROM business_profiles WHERE slug" in sql:
            target = str(args[0]).lower() if args else "apollo-cnc"
            return next((s for s in self.sites if s["slug"] == target), self.sites[0])
        if "FROM business_profiles ORDER BY" in sql:
            return self.sites[0]
        if "INSERT INTO social_channels" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "platform": args[0],
                "channel_label": args[1],
                "handle_or_url": args[2],
                "rss_feed_url": args[3],
                "default_country": args[4],
                "default_city": args[5],
                "auto_publish_varta": args[6],
                "auto_publish_sabha": args[7],
                "is_active": True,
                "last_synced_at": None,
                "created_at": now,
            }
            self.channels.append(row)
            return row
        if "INSERT INTO business_posts" in sql and "'company_news'" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "post_type": "company_news",
                "title": args[1],
                "body": args[2],
                "city": args[3],
                "country": args[4],
                "article_slug": args[11],
                "cover_image_url": args[6],
                "photo_url": args[6],
                "author_name": args[8],
                "category_name": args[10],
                "source_platform": args[15],
                "embed_url": args[16],
                "is_varta_paid": True,
                "created_at": now,
            }
            self.posts.append(row)
            return row
        if "INSERT INTO business_posts" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "post_type": args[1],
                "title": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "source_platform": args[11],
                "embed_url": args[12],
                "created_at": now,
            }
            self.posts.append(row)
            return row
        return None

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM social_channels" in sql:
            return self.channels
        if "FROM store_inquiries" in sql or "FROM contact_inquiries" in sql or "FROM startup_pitch_orders" in sql:
            return []
        if "FROM businesses" in sql and "GROUP BY" in sql:
            return [{"country": "IN", "city": "Hyderabad", "category_id": "hospitals", "cnt": 1}]
        if "FROM businesses" in sql:
            return self.businesses
        if "FROM business_profiles" in sql:
            return self.sites
        if "FROM business_posts" in sql:
            return []
        return []


def _admin_client() -> tuple[TestClient, _V29Pool]:
    app = create_app()
    pool = _V29Pool()
    app.state.pool = pool
    app.state.repo = FakeRepository()
    app.state.redis = FakeRedis()
    app.state.limiter = AllowAllLimiter()
    app.state.bridge = FakeBridge()
    client = TestClient(app)
    client.cookies.set("chanikya_admin_session", _sign_admin_email("manojkadiyala8@gmail.com"))
    return client, pool


def test_r2_sigv4_signing_and_admin_leads_backup(monkeypatch: Any) -> None:
    monkeypatch.setenv("R2_ACCESS_KEY_ID", "test-ak")
    monkeypatch.setenv("R2_SECRET_ACCESS_KEY", "test-sk")
    url, headers = _sign_v4_headers(
        "PUT",
        "https://abc.r2.cloudflarestorage.com",
        "chanikya-media",
        "sites/apollo-cnc/photos/1.webp",
        b"webp-bytes",
        "image/webp",
    )
    assert url == "https://abc.r2.cloudflarestorage.com/chanikya-media/sites/apollo-cnc/photos/1.webp"
    assert headers["Authorization"].startswith("AWS4-HMAC-SHA256 ")

    client, _ = _admin_client()
    st = client.get("/api/v1/admin/ops/r2-status")
    assert st.status_code == 200
    assert st.json()["r2"]["free_tier_gb"] == 10

    bak = client.post("/api/v1/admin/ops/backup-leads-r2")
    assert bak.status_code == 200
    assert bak.json()["ok"] is True
    assert bak.json()["object_key"].endswith(".json.gz")


def test_social_platform_detection_and_dual_publish() -> None:
    yt = detect_social_platform("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    assert yt["platform"] == "youtube"
    assert yt["embed_url"] == "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"

    ig = detect_social_platform("https://www.instagram.com/reel/Cx12345abc/")
    assert ig["platform"] == "instagram"
    assert ig["embed_url"] == "https://www.instagram.com/reel/Cx12345abc/embed"

    li = detect_social_platform("https://www.linkedin.com/posts/chanikya_manufacturing-activity-123")
    assert li["platform"] == "linkedin"

    client, pool = _admin_client()
    ch = client.post(
        "/api/v1/admin/social/channels",
        json={
            "platform": "youtube",
            "channel_label": "Chanikya Official",
            "handle_or_url": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
            "default_country": "IN",
            "default_city": "Hyderabad",
        },
    )
    assert ch.status_code == 201
    assert "feeds/videos.xml?channel_id=" in ch.json()["channel"]["rss_feed_url"]

    pub = client.post(
        "/api/v1/admin/social/publish",
        json={
            "external_post_url": "https://youtu.be/dQw4w9WgXcQ",
            "title": "Hyderabad MSME Export Corridor Briefing",
            "body": "Verified video briefing showing CNC workshops and pharma labs connecting directly with zero brokerage.",
            "country": "IN",
            "city": "Hyderabad",
            "publish_to_varta": True,
            "publish_to_sabha": True,
        },
    )
    assert pub.status_code == 201
    data = pub.json()
    assert data["platform"] == "youtube"
    assert data["varta_post_id"] is not None
    assert data["sabha_post_id"] is not None
    assert len(pool.posts) == 2
    assert {p["post_type"] for p in pool.posts} == {"company_news", "b2c_offer"}


def test_programmatic_seo_ssr_subdomains_robots_and_indexnow(monkeypatch: Any) -> None:
    monkeypatch.setenv("CHANIKYA_INDEXNOW_KEY", "chanikyav29indexnowkey")
    client, _ = _admin_client()

    robots = client.get("/robots.txt")
    assert robots.status_code == 200
    assert "Disallow: /*?q=" in robots.text
    assert "/sitemap-index.xml" in robots.text

    idx = client.get("/sitemap-index.xml")
    assert idx.status_code == 200
    assert "/varta/news-sitemap.xml" in idx.text
    assert "/seo/directory-cities-sitemap.xml" in idx.text

    cities_map = client.get("/seo/directory-cities-sitemap.xml")
    assert cities_map.status_code == 200
    assert "/in/hyderabad/hospitals" in cities_map.text

    cat_ssr = client.get("/in/hyderabad/hospitals")
    assert cat_ssr.status_code == 200
    assert 'data-theme="dark"' in cat_ssr.text
    assert "max-image-preview:large" in cat_ssr.text
    assert '"@type": "ItemList"' in cat_ssr.text
    assert '"@type": "FAQPage"' in cat_ssr.text
    assert "Care Multi-Specialty Hospital" in cat_ssr.text

    biz_ssr = client.get("/b/apollo-cnc")
    assert biz_ssr.status_code == 200
    assert '"@type": "LocalBusiness"' in biz_ssr.text
    assert "Apollo CNC Works" in biz_ssr.text

    sub_ssr = client.get("/", headers={"host": "apollo-cnc.chanikya.co.in"})
    assert sub_ssr.status_code == 200
    assert '"@type": "LocalBusiness"' in sub_ssr.text

    for path in ("/about", "/editorial-policy", "/contact", "/privacy"):
        r = client.get(path)
        assert r.status_code == 200
        assert "#0b0f17" in r.text.lower()

    key_res = client.get("/chanikyav29indexnowkey.txt")
    assert key_res.status_code == 200
    assert key_res.text == "chanikyav29indexnowkey"


def test_zoho_mailer_and_under_2h_review_emails(monkeypatch: Any) -> None:
    import asyncio

    from api import mailer

    sent: list[dict[str, str]] = []
    monkeypatch.setenv("ZOHO_SMTP_USER", "founder@chanikya.co.in")
    monkeypatch.setenv("ZOHO_SMTP_PASSWORD", "zoho-app-secret")
    monkeypatch.setenv("ADMIN_EMAILS", "manojkadiyala8@gmail.com")
    monkeypatch.setattr(
        mailer,
        "_send_smtp_sync",
        lambda cfg, to, subj, html_body, txt, sender_email=None: sent.append(
            {"host": cfg["host"], "from": sender_email or cfg["from_email"], "to": to, "subject": subj, "text": txt}
        ),
    )

    assert mailer.mail_delivery_configured() is True
    asyncio.run(mailer.send_otp_email("owner@example.in", "123456"))
    asyncio.run(mailer.send_welcome_registration_email("owner@example.in", "Manoj Shop", "business", "https://chanikya.co.in"))
    asyncio.run(mailer.send_profile_under_review_email("owner@example.in", "Deccan Precision", "deccan-precision", "https://chanikya.co.in", "Hyderabad", "IN"))
    asyncio.run(mailer.send_review_decision_email("owner@example.in", "Deccan Precision", "deccan-precision", "approved", "All proofs verified cleanly.", "https://chanikya.co.in"))

    assert len(sent) == 5
    assert all(m["host"] == "smtp.zoho.in" for m in sent)
    assert any("123456" in m["subject"] for m in sent)
    assert any("Registered" in m["subject"] for m in sent)
    assert any("Under Review (<2h SLA)" in m["subject"] and m["to"] == "owner@example.in" for m in sent)
    assert any(m["to"] == "manojkadiyala8@gmail.com" for m in sent)
    assert any("Approved" in m["subject"] for m in sent)


def test_zoho_cpaas_rest_api_config_and_send(monkeypatch: Any) -> None:
    import asyncio

    import httpx
    from api import mailer

    captured: list[dict[str, Any]] = []

    class _FakeResp:
        is_success = True
        status_code = 200
        text = '{"message":"OK"}'

    class _FakeClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> Self:
            return self

        async def __aexit__(self, *args: object) -> None:
            return None

        async def post(self, url: str, headers: dict[str, str], json: dict[str, Any]) -> _FakeResp:
            captured.append({"url": url, "headers": headers, "json": json})
            return _FakeResp()

    monkeypatch.setenv("ZOHO_CPAAS_HOST", "cpaas.zoho.in")
    monkeypatch.setenv("ZOHO_CPAAS_API_KEY", "test-enczapikey-123")
    monkeypatch.setenv("CHANIKYA_SUPPORT_FROM_EMAIL", "support@chanikya.co.in")
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)

    assert mailer.mail_delivery_configured() is True
    ok = asyncio.run(mailer.send_otp_email("buyer@example.in", "654321"))
    assert ok is True
    assert len(captured) == 1
    assert captured[0]["url"] == "https://cpaas.zoho.in/v1.1/email"
    assert captured[0]["headers"]["Authorization"] == "Zoho-enczapikey test-enczapikey-123"
    assert captured[0]["json"]["from"]["address"] == "support@chanikya.co.in"


def test_production_env_hides_dev_otp_preview_without_sms(monkeypatch: Any) -> None:
    monkeypatch.setenv("CHANIKYA_ENV", "production")
    monkeypatch.delenv("CHANIKYA_SMS_WEBHOOK_URL", raising=False)
    client, _ = _admin_client()
    r = client.post(
        "/api/v1/verify/send-otp",
        json={"channel": "phone", "target": "+919848012345", "country": "IN"},
    )
    assert r.status_code == 422
    assert "Gmail / Email OTP" in r.json()["detail"]
