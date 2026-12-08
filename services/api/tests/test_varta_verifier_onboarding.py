"""Tests for Chanikya Vārtā (INR 199 paid news), auto-categories, individual work proofs, and multi-country legal checks."""

from __future__ import annotations

import asyncio
import json
import uuid

import pytest
from api import routes_admin_verify, routes_auth, routes_social, routes_varta
from api.admin_verifier import validate_abn_checksum, validate_luhn, verify_country_legal_records
from api.main import create_app
from api.onboarding_sync import ensure_category_id, validate_individual_work_proof
from fastapi import HTTPException
from fastapi.testclient import TestClient


class _DummyVartaPool:
    def __init__(self) -> None:
        self.categories: dict[str, str] = {}
        self.orders: dict[str, dict] = {}
        self.posts: list[dict] = []
        self.membership_status: str = "approved"
        self.accounts: dict[str, dict] = {}

    async def fetch(self, query: str, *args):
        return []

    async def fetchrow(self, query: str, *args):
        q = " ".join(query.split())
        if q.startswith("INSERT INTO chanikya_accounts"):
            aid = uuid.uuid4()
            row = {
                "id": aid,
                "display_name": args[0],
                "role_type": args[1],
                "channel": "google",
                "contact_target": args[2],
                "google_sub": args[3],
                "email": args[2],
                "avatar_url": args[4],
                "interests": [],
            }
            self.accounts[str(aid)] = row
            return row
        if q.startswith("UPDATE business_profiles SET sabha_membership_status ="):
            self.membership_status = str(args[1])
            return {
                "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
                "slug": "amaravati-dental",
                "trade_name": "Amaravati Dental Care",
                "sabha_membership_status": self.membership_status,
                "membership_decided_at": "2026-12-08T09:00:00Z",
                "membership_review_note": args[2],
            }
        if q.startswith("SELECT * FROM business_profiles WHERE slug ="):
            return {
                "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
                "slug": args[0],
                "trade_name": "Amaravati Dental Care",
                "city": "Guntur",
                "country": "IN",
                "category": "Dentists",
                "publishing_owner_digest": None,
                "sabha_membership_status": self.membership_status,
            }
        if "FROM varta_news_orders" in q:
            return self.orders.get(str(args[0]))
        if q.startswith("INSERT INTO varta_news_orders"):
            oid = uuid.uuid4()
            row = {
                "id": oid,
                "profile_id": args[0],
                "article_kind": args[1],
                "amount_paise": args[2],
                "currency": "INR",
                "payment_channel": args[3],
                "payment_reference": args[4],
                "payment_status": "paid",
                "event_date": args[5],
                "event_venue": args[6],
                "paid_at": "2026-12-08T08:00:00Z",
                "post_id": None,
            }
            self.orders[str(oid)] = row
            return row
        if q.startswith("INSERT INTO business_posts") and "'company_news'" in q:
            pid = uuid.uuid4()
            from datetime import UTC, datetime

            post = {
                "id": pid,
                "post_type": "company_news",
                "title": args[1],
                "subtitle": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "tags": args[6],
                "photo_url": args[7],
                "cover_image_url": args[8],
                "media_urls": json.loads(args[9]) if isinstance(args[9], str) else list(args[9] or []),
                "summary_bullets": json.loads(args[10]) if isinstance(args[10], str) else list(args[10] or []),
                "author_name": args[11],
                "reading_time_min": args[12],
                "cta_label": args[13],
                "external_url": args[14],
                "category_name": args[15],
                "article_slug": args[16],
                "seo_title": args[17],
                "seo_description": args[18],
                "seo_keywords": args[19],
                "og_image_url": args[20],
                "canonical_url": args[21],
                "promo_badge": "Vārtā Verified",
                "like_count": 0,
                "is_varta_paid": True,
                "article_kind": args[23],
                "event_date": args[24],
                "event_venue": args[25],
                "expires_at": args[26],
                "created_at": datetime.now(UTC),
            }
            self.posts.append(post)
            return post
        if q.startswith("SELECT post.*, COALESCE(post.category_name"):
            target = str(args[0])
            for p in self.posts:
                if p.get("article_slug") == target or str(p.get("id")) == target:
                    return {**p, "profile_slug": "amaravati-dental", "trade_name": "Amaravati Dental Care", "verification_level": "self_listed"}
            return None
        if q.startswith("INSERT INTO business_posts"):
            pid = uuid.uuid4()
            from datetime import UTC, datetime

            raw_media = args[10]
            decoded_media = json.loads(raw_media) if isinstance(raw_media, str) else list(raw_media or [])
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
                "media_urls": decoded_media,
                "video_url": args[11],
                "promo_badge": args[12],
                "category_name": args[13],
                "linked_item_id": args[14],
                "external_url": args[15],
                "like_count": 0,
                "is_varta_paid": args[16] if len(args) > 16 else False,
                "article_kind": args[18] if len(args) > 18 else None,
                "event_date": args[19] if len(args) > 19 else None,
                "event_venue": args[20] if len(args) > 20 else None,
                "created_at": datetime.now(UTC),
            }
            self.posts.append(post)
            return post
        if q.startswith("SELECT id FROM categories WHERE id ="):
            cid = args[0]
            return {"id": cid} if cid in self.categories else None
        return None

    async def execute(self, query: str, *args) -> None:
        if "UPDATE varta_news_orders SET post_id =" in query:
            oid = str(args[0])
            if oid in self.orders:
                self.orders[oid]["post_id"] = args[1]
        elif "INSERT INTO categories" in query:
            self.categories[str(args[0])] = str(args[1])


def test_varta_pricing_and_paid_news_gate(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummyVartaPool()

    async def _fake_pub(_request, slug: str):
        prof = await pool.fetchrow("SELECT * FROM business_profiles WHERE slug =", slug)
        return pool, prof

    monkeypatch.setattr(routes_social, "publishing_profile", _fake_pub)
    monkeypatch.setattr(routes_varta, "publishing_profile", _fake_pub)

    app = create_app(pool=pool)
    client = TestClient(app)

    pricing = client.get("/api/v1/varta/pricing")
    assert pricing.status_code == 200
    assert pricing.json()["fee_inr"] == 199
    assert pricing.json()["sabha_free"] is True

    # Unpaid company_news (Chanikya Varta) must be blocked cleanly (HTTP 402)
    unpaid = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "company_news",
            "title": "New Dental Laser Wing Opening",
            "body": "Join our Guntur clinic inauguration and free dental screening event.",
            "genuineness_confirmed": True,
        },
    )
    assert unpaid.status_code == 402

    # Free Sabha B2C offer publishes immediately with zero fee
    free_sabha = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Free Scaling Checkup Offer",
            "body": "Walk in this weekend at our Brodipet clinic for a dental consultation.",
            "genuineness_confirmed": True,
        },
    )
    assert free_sabha.status_code == 201

    # Pay INR 199 for Chanikya Varta pass, then publish news/event successfully
    checkout = client.post(
        "/api/v1/varta/checkout",
        json={
            "profile_slug": "amaravati-dental",
            "article_kind": "event",
            "payment_channel": "upi_qr",
            "event_date": "2026-12-20",
            "event_venue": "Guntur Civic Center",
        },
    )
    assert checkout.status_code == 201
    order_id = checkout.json()["order_id"]

    paid_news = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "company_news",
            "title": "Guntur Dental Health Conclave 2026",
            "body": "Specialists and local hospitals host annual dental conference in Guntur.",
            "varta_order_id": order_id,
            "article_kind": "event",
            "event_date": "2026-12-20",
            "event_venue": "Guntur Civic Center",
            "genuineness_confirmed": True,
        },
    )
    assert paid_news.status_code == 201
    assert paid_news.json()["post"]["is_varta_paid"] is True


def test_individual_work_proof_required() -> None:
    with pytest.raises(HTTPException) as exc:
        validate_individual_work_proof("freelancer_pro", {}, {}, [], False)
    assert exc.value.status_code == 422

    validate_individual_work_proof("freelancer_pro", {"council_license_id": "DCI-AP-10492"}, {}, [], False)
    validate_individual_work_proof("freelancer_pro", {}, {}, [], True)


def test_ensure_auto_category_and_multi_country_legal_validators() -> None:
    async def run_checks() -> None:
        pool = _DummyVartaPool()
        cid_known = await ensure_category_id(pool, "Endodontic Laser Clinics", "IN", "service_provider")
        assert cid_known == "clinics"

        cid = await ensure_category_id(pool, "Drone LiDAR Surveying", "IN", "service_provider")
        assert cid == "drone-lidar-surveying"
        assert pool.categories[cid] == "Drone LiDAR Surveying"

        assert validate_abn_checksum("51 824 753 556") is True
        assert validate_abn_checksum("51 824 753 555") is False
        assert validate_luhn("732829320") is True

        in_checks = await verify_country_legal_records(
            "IN",
            "29ABCDE1234F1Z5",
            {"udyam": "UDYAM-AP-04-0012345"},
            {"council_license_id": "DCI-55421"},
        )
        assert len(in_checks) == 3
        assert all(c["valid"] for c in in_checks)

        ae_checks = await verify_country_legal_records("AE", "CN-4029182", {"trn": "100234567800003"}, {})
        assert len(ae_checks) == 2
        assert all(c["valid"] for c in ae_checks)

    asyncio.run(run_checks())


def test_sabha_three_photo_limit_no_video_and_varta_publish(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummyVartaPool()

    async def _fake_pub(_request, slug: str):
        prof = await pool.fetchrow("SELECT * FROM business_profiles WHERE slug =", slug)
        return pool, prof

    monkeypatch.setattr(routes_social, "publishing_profile", _fake_pub)
    monkeypatch.setattr(routes_varta, "publishing_profile", _fake_pub)

    app = create_app(pool=pool)
    client = TestClient(app)

    # 4 photos in Sabha must be rejected (max 3 photos per post)
    four_photos = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Clinic Gallery Showcase Offer",
            "body": "Visit our dental lab & whitening studio in Brodipet.",
            "media_urls": [
                "/media/sabha/1.webp",
                "/media/sabha/2.webp",
                "/media/sabha/3.webp",
                "/media/sabha/4.webp",
            ],
            "genuineness_confirmed": True,
        },
    )
    assert four_photos.status_code == 422

    # 3 compressed WebP photos + external_url + ignored video_url -> accepted cleanly with video_url cleared
    three_photos = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Digital Smile Design With Own Website Booking",
            "body": "Book direct from our clinic site with 0% commission.",
            "media_urls": [
                "/media/sabha/1.webp",
                "/media/sabha/2.webp",
                "/media/sabha/3.webp",
            ],
            "video_url": "https://example.com/should-be-dropped.mp4",
            "external_url": "https://amaravatidental.example.com/smile-offer",
            "genuineness_confirmed": True,
        },
    )
    assert three_photos.status_code == 201
    post_data = three_photos.json()["post"]
    assert len(post_data["media_urls"]) == 3
    assert post_data["video_url"] is None

    # Direct Varta publish endpoint after checkout
    checkout = client.post(
        "/api/v1/varta/checkout",
        json={
            "profile_slug": "amaravati-dental",
            "article_kind": "news",
            "payment_channel": "upi_qr",
        },
    )
    assert checkout.status_code == 201
    oid = checkout.json()["order_id"]

    varta_res = client.post(
        "/api/v1/varta/publish",
        json={
            "profile_slug": "amaravati-dental",
            "varta_order_id": oid,
            "title": "Amaravati Dental Opens Pediatric Wing",
            "body": "Dedicated children dental care wing launches in Guntur next week.",
            "article_kind": "news",
            "city": "Guntur",
            "photo_url": "/media/sabha/1.webp",
            "genuineness_confirmed": True,
        },
    )
    assert varta_res.status_code == 201
    assert varta_res.json()["post"]["is_varta_paid"] is True


def test_url_importer_ssrf_guard_and_jsonld_extraction(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    pool = _DummyVartaPool()
    app = create_app(pool=pool)
    client = TestClient(app)

    # Local/private host must be blocked by SSRF guard
    blocked = client.post("/api/v1/feed/import-url", json={"url": "http://127.0.0.1:8000/admin"})
    assert blocked.status_code == 422

    # Mock external HTTPS product page cleanly
    async def _fake_import(url: str, _media_root):
        return {
            "source_url": url,
            "title": "Guntur Brass Rotary Valve Set",
            "body": "CNC machined heavy duty industrial valve kit ready for dispatch.",
            "price_hint": "INR 2450",
            "photo_url": "/media/sabha/imported_1.webp",
            "media_urls": ["/media/sabha/imported_1.webp", "/media/sabha/imported_2.webp"],
        }

    monkeypatch.setattr(routes_social, "import_external_page_for_sabha", _fake_import)
    ok = client.post("/api/v1/feed/import-url", json={"url": "https://shop.example.org/valves/brass-kit"})
    assert ok.status_code == 200
    body = ok.json()
    assert body["title"] == "Guntur Brass Rotary Valve Set"
    assert body["price_hint"] == "INR 2450"
    assert len(body["media_urls"]) == 2


def test_v20_google_signin_24h_membership_gate_and_varta_5_photos_meta_expiry(monkeypatch: pytest.MonkeyPatch) -> None:
    pool = _DummyVartaPool()

    async def _fake_pub(_request, slug: str):
        prof = await pool.fetchrow("SELECT * FROM business_profiles WHERE slug =", slug)
        return pool, prof

    async def _fake_google_verify(id_token: str):
        return {
            "sub": "google-uid-1001",
            "email": "kavya.rao@example.com",
            "email_verified": "true",
            "name": "Dr. Kavya Rao",
            "picture": "https://example.com/avatar.png",
        }

    monkeypatch.setattr(routes_social, "publishing_profile", _fake_pub)
    monkeypatch.setattr(routes_varta, "publishing_profile", _fake_pub)
    monkeypatch.setattr(routes_auth, "verify_google_id_token", _fake_google_verify)
    monkeypatch.setattr(routes_admin_verify, "_require_admin_dep", lambda _req: {"admin": "test"})

    app = create_app(pool=pool)
    client = TestClient(app)

    # 1. Google auth providers + 1-tap login
    prov = client.get("/api/v1/auth/providers")
    assert prov.status_code == 200
    glogin = client.post("/api/v1/auth/google", json={"credential": "x" * 30, "role_type": "buyer"})
    assert glogin.status_code == 200
    assert glogin.json()["account"]["channel"] == "google"

    # 2. Pending membership cannot post free offers in Sabha (403), then Admin approves -> unlocks (201)
    pool.membership_status = "pending"
    blocked = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Weekend Dental Checkup",
            "body": "Walk in free this Sunday.",
            "genuineness_confirmed": True,
        },
    )
    assert blocked.status_code == 403

    approve = client.post(
        "/api/v1/admin/verifications/11111111-1111-1111-1111-111111111111/membership",
        json={"decision": "approved", "note": "Verified in < 24h"},
    )
    assert approve.status_code == 200
    assert pool.membership_status == "approved"

    unblocked = client.post(
        "/api/v1/feed",
        json={
            "profile_slug": "amaravati-dental",
            "post_type": "b2c_offer",
            "title": "Weekend Dental Checkup",
            "body": "Walk in free this Sunday.",
            "genuineness_confirmed": True,
        },
    )
    assert unblocked.status_code == 201

    # 3. Enhanced Varta: rejects 6 gallery photos (max 5), publishes Cover + 5 photos + SEO Meta Tags + 30-day expiry
    ord_res = client.post("/api/v1/varta/checkout", json={"profile_slug": "amaravati-dental", "article_kind": "news"})
    oid = ord_res.json()["order_id"]

    six_photos = client.post(
        "/api/v1/varta/publish",
        json={
            "profile_slug": "amaravati-dental",
            "varta_order_id": oid,
            "title": "Should Fail With 6 Gallery Photos",
            "body": "Too many photos for Varta newsroom.",
            "media_urls": [f"/media/sabha/{i}.webp" for i in range(6)],
            "genuineness_confirmed": True,
        },
    )
    assert six_photos.status_code == 422

    five_photos = client.post(
        "/api/v1/varta/publish",
        json={
            "profile_slug": "amaravati-dental",
            "varta_order_id": oid,
            "title": "Guntur Dental Tech Summit 2026",
            "subtitle": "Annual implantology & laser dentistry conclave",
            "body": "Over 120 dentists and labs convene in Guntur this Sunday.",
            "cover_image_url": "/media/sabha/cover.webp",
            "media_urls": [f"/media/sabha/{i}.webp" for i in range(5)],
            "summary_bullets": ["120+ Dental Clinics", "Live Laser Demo"],
            "seo_title": "Guntur Dental Summit 2026 Official Press Release",
            "seo_description": "Official coverage of the annual Guntur Dental Summit.",
            "seo_keywords": ["guntur", "dental", "summit"],
            "article_slug": "guntur-dental-summit",
            "genuineness_confirmed": True,
        },
    )
    assert five_photos.status_code == 201
    art = five_photos.json()["article"]
    assert len(art["media_urls"]) == 5
    assert art["cover_image_url"] == "/media/sabha/cover.webp"
    assert art["days_left"] == 30
    assert art["meta_tags"]["title"] == "Guntur Dental Summit 2026 Official Press Release"

    og_html = client.get(f"/v1/share/varta/{art['article_slug']}")
    assert og_html.status_code == 200
    assert "og:title" in og_html.text
    assert "Guntur Dental Summit 2026 Official Press Release" in og_html.text


