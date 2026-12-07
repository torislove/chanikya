"""Tests for Business Websites, 5-Country Extended Profiles, 50-Photo Gallery, Proofs, Feed & Groups."""

from __future__ import annotations

import io
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from api.listing_owner import owner_digest
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient
from PIL import Image


class FakeNetworkPool:
    """In-memory pool stub for Business Sites, Photos (50 max), Proofs, Storefronts, Feed & Groups."""

    def __init__(self) -> None:
        self.profiles: dict[str, dict[str, Any]] = {}
        self.items: list[dict[str, Any]] = []
        self.photos: list[dict[str, Any]] = []
        self.proofs: list[dict[str, Any]] = []
        self.inquiries: list[dict[str, Any]] = []
        self.posts: list[dict[str, Any]] = []
        self.groups: dict[str, dict[str, Any]] = {}
        self.members: set[tuple[str, str]] = set()
        self.threads: list[dict[str, Any]] = []

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "WHERE publishing_owner_digest = $1" in sql:
            return [
                {key: p[key] for key in ("slug", "trade_name", "city")}
                for p in self.profiles.values() if p.get("publishing_owner_digest") == args[0]
            ]
        if "FROM business_profiles" in sql:
            return [{**p, "item_count": len(self.items), "post_count": len(self.posts)} for p in self.profiles.values()]
        if "FROM store_inquiries inquiry" in sql:
            return [row for row in self.inquiries if row["profile_id"] == args[0]]
        if "FROM store_items" in sql:
            return self.items
        if "FROM business_photos" in sql:
            return self.photos
        if "FROM business_proofs" in sql:
            return self.proofs
        if "FROM business_posts" in sql:
            return self.posts
        if "FROM business_groups" in sql:
            return [{**g, "member_count": len(self.members), "thread_count": len(self.threads)} for g in self.groups.values()]
        if "FROM group_members" in sql:
            return []
        if "FROM group_threads" in sql:
            return self.threads
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "INSERT INTO business_profiles" in sql:
            slug = args[0]
            row = {
                "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                "slug": slug,
                "trade_name": args[1],
                "legal_name": args[2],
                "business_type": args[3],
                "category": args[4],
                "tagline": args[5],
                "about": args[6],
                "year_established": args[7],
                "team_size": args[8],
                "country": args[9],
                "city": args[10],
                "suburb": args[11],
                "postcode": args[12],
                "address_line": args[13],
                "service_radius_km": args[14],
                "phone": args[15],
                "whatsapp": args[16],
                "email": args[17],
                "external_website": args[18],
                "registry_authority": args[19],
                "registry_id": args[20],
                "operating_hours": args[21],
                "payment_methods": args[22],
                "entity_archetype": args[23],
                "state_region": args[24],
                "landmark": args[25],
                "lat": args[26],
                "lon": args[27],
                "service_mode": args[28],
                "secondary_phone": args[29],
                "bilingual_name": args[30],
                "extended_details": args[31],
                "country_verification": args[32],
                "social_links": args[33],
                "genuineness_accepted": True,
                "genuineness_accepted_at": now,
                "genuineness_statement": args[34],
                "publishing_owner_digest": args[35],
                "verification_level": "self_listed",
                "placement": "organic",
                "created_at": now,
                "updated_at": now,
            }
            self.profiles[slug] = row
            return row
        if "AND claim_code_digest = $2" in sql:
            profile = self.profiles.get(args[0])
            if not profile or profile.get("claim_code_digest") != args[1] or profile["claim_expires_at"] <= now:
                return None
            profile.update(publishing_owner_digest=args[2], claim_code_digest=None, claim_expires_at=None)
            return {"slug": args[0]}
        if "WHERE slug = $1 AND publishing_owner_digest = $2" in sql:
            p = self.profiles.get(args[0])
            return p if p and p.get("publishing_owner_digest") == args[1] else None
        if "FROM business_profiles WHERE slug = $1" in sql:
            p = self.profiles.get(args[0])
            if p is None:
                return None
            return {**p, "items": len(self.items)}
        if "INSERT INTO store_items" in sql:
            item = {
                "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                "profile_id": args[0],
                "title": args[1],
                "description": args[2],
                "category": args[3],
                "price_amount": args[4],
                "currency": args[5],
                "unit": args[6],
                "moq": args[7],
                "trade_mode": args[8],
                "in_stock": args[9],
                "image_url": args[10],
                "gallery_urls": args[11] if len(args) > 11 else "[]",
                "sku_code": args[12] if len(args) > 12 else None,
                "delivery_time": args[13] if len(args) > 13 else None,
                "warranty_note": args[14] if len(args) > 14 else None,
                "highlights": args[15] if len(args) > 15 else [],
                "created_at": now,
            }
            self.items.append(item)
            return item
        if "FROM store_items WHERE id = $1" in sql:
            target = str(args[0])
            return next((it for it in self.items if it["id"] == target), None)
        if "INSERT INTO business_photos" in sql:
            photo = {
                "id": str(uuid.uuid4()),
                "profile_id": args[0],
                "category": args[1],
                "caption": args[2],
                "image_url": args[3],
                "mime_type": args[4],
                "file_size_bytes": args[5],
                "sort_order": args[6],
                "is_cover": args[7],
                "created_at": now,
            }
            self.photos.append(photo)
            return photo
        if "DELETE FROM business_photos" in sql:
            target_id = str(args[0])
            for idx, ph in enumerate(self.photos):
                if ph["id"] == target_id:
                    return self.photos.pop(idx)
            return None
        if "INSERT INTO business_proofs" in sql:
            proof = {
                "id": str(uuid.uuid4()),
                "profile_id": args[0],
                "proof_type": args[1],
                "title": args[2],
                "issuing_authority": args[3],
                "reference_number": args[4],
                "file_url": args[5],
                "mime_type": args[6],
                "is_public_on_site": args[7],
                "verification_status": "submitted",
                "notes": args[8],
                "created_at": now,
            }
            self.proofs.append(proof)
            return proof
        if "DELETE FROM business_proofs" in sql:
            target_id = str(args[0])
            for idx, pr in enumerate(self.proofs):
                if pr["id"] == target_id:
                    return self.proofs.pop(idx)
            return None
        if "INSERT INTO store_inquiries" in sql:
            inq = {
                "id": "cccccccc-cccc-cccc-cccc-cccccccccccc",
                "created_at": now,
                "profile_id": args[0],
                "buyer_name": args[2],
                "buyer_contact": args[3],
                "quantity": args[4],
                "inquiry_type": args[5],
                "message": args[6],
                "item_title": None,
            }
            self.inquiries.append(inq)
            return inq
        if "INSERT INTO business_posts" in sql:
            post = {
                "id": "dddddddd-dddd-dddd-dddd-dddddddddddd",
                "post_type": args[1],
                "title": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "tags": args[6],
                "price_hint": args[7],
                "moq_hint": args[8],
                "photo_url": args[9] if len(args) > 9 else None,
                "created_at": now,
            }
            self.posts.append(post)
            return post
        if "INSERT INTO business_groups" in sql:
            grp = {
                "id": "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
                "slug": args[0],
                "name": args[1],
                "industry": args[2],
                "city": args[3],
                "country": args[4],
                "description": args[5],
                "created_by_profile_id": args[6],
                "created_at": now,
            }
            self.groups[args[0]] = grp
            return grp
        if "FROM business_groups WHERE slug = $1" in sql:
            return self.groups.get(args[0])
        if "INSERT INTO group_threads" in sql:
            t = {
                "id": "ffffffff-ffff-ffff-ffff-ffffffffffff",
                "thread_type": args[2],
                "title": args[3],
                "body": args[4],
                "created_at": now,
            }
            self.threads.append(t)
            return t
        return None

    async def fetchval(self, sql: str, *args: Any) -> int:
        if "FROM business_photos" in sql:
            return len(self.photos)
        return len(self.inquiries)

    async def execute(self, sql: str, *args: Any) -> str:
        if "INSERT INTO group_members" in sql:
            self.members.add((str(args[0]), str(args[1])))
        return "OK"


def _client(pool: FakeNetworkPool | None = None) -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
            pool=pool or FakeNetworkPool(),
        )
    )


def _tiny_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(212, 163, 51)).save(buf, format="PNG")
    return buf.getvalue()


def test_site_requires_mandatory_genuineness_oath_and_blocks_nested_pii() -> None:
    c = _client()
    # Missing genuineness acceptance -> 422
    r1 = c.post("/api/v1/sites", json={
        "slug": "apex-solar",
        "trade_name": "Apex Solar Works",
        "country": "IN",
        "city": "Pune",
        "genuineness_accepted": False,
    })
    assert r1.status_code == 422
    assert "Genuineness Declaration" in r1.json()["detail"]

    # Contains Aadhaar number -> 422 refused
    r2 = c.post("/api/v1/sites", json={
        "slug": "apex-solar",
        "trade_name": "Apex Solar Works",
        "about": "My Aadhaar is 1234 5678 9012",
        "country": "IN",
        "city": "Pune",
        "genuineness_accepted": True,
    })
    assert r2.status_code == 422

    # Hidden SSN inside nested country_verification JSONB -> 422 refused
    r3 = c.post("/api/v1/sites", json={
        "slug": "apex-us",
        "trade_name": "Apex US LLC",
        "country": "US",
        "city": "Austin",
        "country_verification": {"owner_note": "SSN 123-45-6789"},
        "genuineness_accepted": True,
    })
    assert r3.status_code == 422


def test_full_business_site_50_photos_proofs_store_embed_feed_and_group_flow() -> None:
    pool = FakeNetworkPool()
    c = _client(pool)

    # 1. Create verified 5-country extended business/professional website with exact pin
    site_res = c.post("/api/v1/sites", json={
        "slug": "apex-solar-pune",
        "trade_name": "Apex Solar Works",
        "business_type": "professional",
        "entity_archetype": "business",
        "category": "Solar Engineering",
        "tagline": "Commercial rooftop solar EPC",
        "country": "IN",
        "state_region": "Maharashtra",
        "city": "Pune",
        "landmark": "Near Bhosari MIDC Gate 4",
        "lat": 18.6298,
        "lon": 73.8475,
        "service_mode": "local_radius",
        "whatsapp": "+919822011223",
        "extended_details": {"moq": "10 kW", "certifications": ["ISO 9001", "BIS"]},
        "country_verification": {"gstin": "27AABCD1234F1Z5"},
        "social_links": {"linkedin": "https://linkedin.com/company/apex-solar-pune"},
        "genuineness_accepted": True,
    })
    assert site_res.status_code == 201
    assert site_res.json()["site"]["lat"] == 18.6298
    assert "/embed/apex-solar-pune.js" in site_res.json()["embed_script"]

    # 2. Upload real business photo (EXIF stripped -> WEBP) & verify 50-photo quota enforcement
    photo_res = c.post(
        "/api/v1/sites/apex-solar-pune/photos",
        data={"category": "storefront_exterior", "caption": "Main Factory Gate", "is_cover": "true"},
        files={"file": ("shop.png", _tiny_png_bytes(), "image/png")},
    )
    assert photo_res.status_code == 201
    pbody = photo_res.json()
    assert pbody["count"] == 1
    assert pbody["max_allowed"] == 50
    assert pbody["remaining"] == 49
    assert pbody["photo"]["image_url"].startswith("/media/sites/apex-solar-pune/photos/")
    photo_id = pbody["photo"]["id"]

    # Clean up written file via DELETE endpoint
    del_res = c.delete(f"/api/v1/sites/apex-solar-pune/photos/{photo_id}")
    assert del_res.status_code == 200
    assert del_res.json()["count"] == 0

    # Fill stub to 50 photos and verify 51st is blocked with HTTP 400
    for i in range(50):
        pool.photos.append({
            "id": str(uuid.uuid4()),
            "profile_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
            "category": "products_catalog",
            "caption": f"Photo {i}",
            "image_url": f"https://example.com/p{i}.webp",
            "mime_type": "image/webp",
            "file_size_bytes": 100,
            "sort_order": i,
            "is_cover": False,
            "created_at": datetime.now(UTC),
        })
    over_cap = c.post(
        "/api/v1/sites/apex-solar-pune/photos",
        data={"category": "products_catalog", "image_url": "https://example.com/p51.webp"},
    )
    assert over_cap.status_code == 400
    assert "50 photos" in over_cap.json()["detail"]

    # 3. Upload Business Proof (PDF) & reject PII in proof metadata
    proof_ok = c.post(
        "/api/v1/sites/apex-solar-pune/proofs",
        data={
            "proof_type": "quality_certification",
            "title": "ISO 9001:2015 Certificate",
            "issuing_authority": "TUV India",
            "reference_number": "ISO-9001-2026-APX",
            "is_public_on_site": "true",
        },
        files={"file": ("iso9001.pdf", b"%PDF-1.4\n%stub\n", "application/pdf")},
    )
    assert proof_ok.status_code == 201
    assert proof_ok.json()["proof"]["mime_type"] == "application/pdf"
    # Clean up test proof file from disk
    proof_id = proof_ok.json()["proof"]["id"]
    # Verify delete endpoint cleans up file on disk cleanly later (keep 1 proof for GET check, delete at end)

    proof_bad_pii = c.post(
        "/api/v1/sites/apex-solar-pune/proofs",
        data={
            "proof_type": "other_commercial_proof",
            "title": "Owner PAN Card ABCDE1234F",
        },
    )
    assert proof_bad_pii.status_code == 422

    # 4. Add storefront product & direct quote inquiry
    item_res = c.post("/api/v1/sites/apex-solar-pune/items", json={
        "title": "10 kW Commercial Rooftop Solar Kit",
        "price_amount": 420000,
        "currency": "INR",
        "unit": "system",
        "moq": 1,
        "trade_mode": "both",
    })
    assert item_res.status_code == 201

    inq_res = c.post("/api/v1/sites/apex-solar-pune/inquiries", json={
        "buyer_name": "Rohan Kulkarni",
        "buyer_contact": "+919822000011",
        "quantity": 2,
        "inquiry_type": "b2b_quote",
        "message": "Need rooftop installation quote for two warehouses in Chakan.",
    })
    assert inq_res.status_code == 201
    assert "zero middlemen" in inq_res.json()["detail"]

    # 5. GET full site returns photos, photo_quota (50 max), and proofs
    full_site = c.get("/api/v1/sites/apex-solar-pune")
    assert full_site.status_code == 200
    assert full_site.json()["photo_quota"]["max_allowed"] == 50
    assert len(full_site.json()["proofs"]) == 1

    # Delete test proof so local media directory stays clean
    del_pr = c.delete(f"/api/v1/sites/apex-solar-pune/proofs/{proof_id}")
    assert del_pr.status_code == 200

    # 6. External Website Embed Widget JS
    embed_res = c.get("/embed/apex-solar-pune.js")
    assert embed_res.status_code == 200
    assert "application/javascript" in embed_res.headers["content-type"]
    assert "Apex Solar Works" in embed_res.text

    # 7. Business Social Feed requires genuineness confirmation
    bad_post = c.post("/api/v1/feed", json={
        "profile_slug": "apex-solar-pune",
        "post_type": "b2b_trade",
        "title": "Bulk Solar Panels Ready in Pune",
        "body": "Direct factory dispatch of 550W mono-PERC panels for commercial rooftops.",
        "genuineness_confirmed": False,
    })
    assert bad_post.status_code == 422

    ok_post = c.post("/api/v1/feed", json={
        "profile_slug": "apex-solar-pune",
        "post_type": "b2b_trade",
        "title": "Bulk Solar Panels Ready in Pune",
        "body": "Direct factory dispatch of 550W mono-PERC panels for commercial rooftops.",
        "price_hint": "INR 16 / watt",
        "moq_hint": "10 kW",
        "genuineness_confirmed": True,
    })
    assert ok_post.status_code == 201

    # 8. Business Community Group + Sourcing Thread
    grp_res = c.post("/api/v1/groups", json={
        "name": "Pune Clean Energy & Solar Guild",
        "industry": "Renewable Energy",
        "city": "Pune",
        "country": "IN",
        "description": "Verified solar EPC contractors, panel distributors, and industrial buyers in Pune.",
        "founder_profile_slug": "apex-solar-pune",
    })
    assert grp_res.status_code == 201
    gslug = grp_res.json()["group"]["slug"]

    th_res = c.post(f"/api/v1/groups/{gslug}/threads", json={
        "profile_slug": "apex-solar-pune",
        "thread_type": "sourcing_rfq",
        "title": "Need Galvanized Mounting Structure Supplier in Pimpri",
        "body": "Sourcing 5 tons of hot-dip galvanized solar rails for delivery next week.",
    })
    assert th_res.status_code == 201


def test_mobile_email_otp_product_photo_and_any_city_guntur_search() -> None:
    from api.omni import parse_omni_query

    pool = FakeNetworkPool()
    c = _client(pool)

    # 1. Mobile OTP send + confirm
    s_phone = c.post("/api/v1/verify/send-otp", json={"channel": "phone", "target": "+919848045566", "country": "IN"})
    assert s_phone.status_code == 200
    code = s_phone.json()["dev_preview_code"]
    assert len(code) == 6

    ok_phone = c.post(
        "/api/v1/verify/confirm-otp",
        json={"channel": "phone", "target": "+919848045566", "country": "IN", "code": code},
    )
    assert ok_phone.status_code == 200
    phone_token = ok_phone.json()["verification_token"]

    # 2. Email OTP send + confirm
    s_email = c.post("/api/v1/verify/send-otp", json={"channel": "email", "target": "care@gunturdental.example"})
    assert s_email.status_code == 200
    email_code = s_email.json()["dev_preview_code"]
    ok_email = c.post(
        "/api/v1/verify/confirm-otp",
        json={"channel": "email", "target": "care@gunturdental.example", "code": email_code},
    )
    assert ok_email.status_code == 200
    email_token = ok_email.json()["verification_token"]

    # 3. Publish site with verified mobile & email tokens + product photo
    site_res = c.post("/api/v1/sites", json={
        "slug": "guntur-smile-dental",
        "trade_name": "Guntur Smile Dental Studio",
        "category": "Dentists",
        "country": "IN",
        "city": "Guntur",
        "phone": "+919848045566",
        "email": "care@gunturdental.example",
        "phone_verification_token": phone_token,
        "email_verification_token": email_token,
        "genuineness_accepted": True,
    })
    assert site_res.status_code == 201
    assert site_res.json()["site"]["phone_verified"] is True
    assert site_res.json()["site"]["email_verified"] is True

    item_res = c.post("/api/v1/sites/guntur-smile-dental/items", json={
        "title": "Digital X-Ray & Dental Checkup",
        "price_amount": 499,
        "currency": "INR",
        "unit": "visit",
        "delivery_time": "Same-day appointment",
    })
    assert item_res.status_code == 201
    item_id = item_res.json()["item"]["id"]

    p_res = c.post(
        f"/api/v1/sites/guntur-smile-dental/items/{item_id}/photos",
        files={"file": ("checkup.png", _tiny_png_bytes(), "image/png")},
    )
    assert p_res.status_code == 201
    assert p_res.json()["image_url"].startswith("/media/sites/guntur-smile-dental/items/")

    # Clean up written test media folder
    import shutil

    from api.routes_business_media import MEDIA_ROOT

    shutil.rmtree(MEDIA_ROOT / "sites" / "guntur-smile-dental", ignore_errors=True)

    # 4. Any-city query parsing & Google-style Category + Location autocomplete ("dentists in guntur")
    parsed_guntur = parse_omni_query("dentists in guntur")
    assert parsed_guntur.category_id == "dentists"
    assert parsed_guntur.city == "Guntur"
    assert parsed_guntur.country == "IN"

    parsed_any = parse_omni_query("dentists in ongole")
    assert parsed_any.category_id == "dentists"
    assert parsed_any.city == "Ongole"

    sug = c.get("/api/v1/suggest", params={"q": "dentists in g"})
    assert sug.status_code == 200
    texts = [s["text"] for s in sug.json()["suggestions"]]
    assert "Dentists in Guntur" in texts


def test_sabha_publishing_requires_the_listing_owner() -> None:
    pool = FakeNetworkPool()
    owner = _client(pool)
    other = _client(pool)
    site = {
        "slug": "owner-listing",
        "trade_name": "Owner Listing",
        "country": "IN",
        "city": "Pune",
        "genuineness_accepted": True,
    }
    created = owner.post("/api/v1/sites", json=site)
    assert created.status_code == 201
    assert "HttpOnly" in created.headers["set-cookie"]
    assert "SameSite=strict" in created.headers["set-cookie"]
    assert "publishing_owner_digest" not in created.json()["site"]
    assert "publishing_owner_digest" not in other.get("/api/v1/sites/owner-listing").json()["profile"]

    post = {
        "profile_slug": "owner-listing",
        "post_type": "company_news",
        "title": "A public business update",
        "body": "The company has opened a second office.",
        "genuineness_confirmed": True,
    }
    assert other.post("/api/v1/feed", json=post).status_code == 401
    assert other.get("/api/v1/feed/publishing-profiles").json() == {"sites": []}
    assert other.post("/api/v1/sites", json={**site, "slug": "other-listing"}).status_code == 201
    assert other.post("/api/v1/feed", json=post).status_code == 403
    assert other.patch("/api/v1/sites/owner-listing/studio", json={"brand_accent": "slate"}).status_code == 403
    assert other.post("/api/v1/sabha/share-product", json={
        "profile_slug": "owner-listing",
        "item_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        "genuineness_confirmed": True,
    }).status_code == 403
    assert other.post(
        "/api/v1/feed/upload-photo",
        data={"profile_slug": "owner-listing"},
        files={"file": ("photo.png", b"image", "image/png")},
    ).status_code == 403
    assert owner.get("/api/v1/feed/publishing-profiles").json()["sites"] == [
        {"slug": "owner-listing", "trade_name": "Owner Listing", "city": "Pune"},
    ]
    assert owner.post("/api/v1/feed", json=post).status_code == 201
    assert len(pool.posts) == 1
    assert owner.get("/api/v1/sites/owner-listing").json()["can_manage"]
    assert not other.get("/api/v1/sites/owner-listing").json()["can_manage"]
    assert other.post("/api/v1/sites/owner-listing/inquiries", json={
        "buyer_name": "Buyer Company",
        "buyer_contact": "orders@example.com",
        "quantity": 10,
        "inquiry_type": "b2b_quote",
        "message": "Please quote for ten units.",
    }).status_code == 201
    assert other.get("/api/v1/sites/owner-listing/inquiries").status_code == 403
    inbox = owner.get("/api/v1/sites/owner-listing/inquiries")
    assert inbox.status_code == 200
    assert inbox.json()["inquiries"][0]["buyer_contact"] == "orders@example.com"


def test_listing_claim_is_single_use_and_transfers_browser_permissions() -> None:
    pool = FakeNetworkPool()
    previous = _client(pool)
    claimant = _client(pool)
    visitor = _client(pool)
    url = "/api/v1/sites/recovery-business"
    assert previous.post("/api/v1/sites", json={
        "slug": "recovery-business", "trade_name": "Recovery Business",
        "country": "IN", "city": "Pune", "genuineness_accepted": True,
    }).status_code == 201
    profile = pool.profiles["recovery-business"]
    code = "Q" * 43
    profile.update(claim_code_digest=owner_digest(code), claim_expires_at=datetime.now(UTC) - timedelta(minutes=1))
    assert claimant.post(url + "/claim", json={"code": code}).status_code == 403
    profile["claim_expires_at"] = datetime.now(UTC) + timedelta(hours=1)
    assert "claim_code_digest" not in visitor.get(url).json()["profile"]
    assert "claim_expires_at" not in visitor.get("/api/v1/sites").json()["sites"][0]
    assert claimant.post(url + "/claim", json={"code": "X" * 43}).status_code == 403
    assert previous.get(url).json()["can_manage"]
    assert claimant.post(url + "/claim", json={"code": code}).status_code == 200
    assert claimant.get(url).json()["can_manage"]
    assert not previous.get(url).json()["can_manage"]
    assert visitor.post(url + "/claim", json={"code": code}).status_code == 403
