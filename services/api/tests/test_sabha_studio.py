"""Tests for Website Studio (6 category templates), Follows, Category Subscriptions, Likes & Product Sharing."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from api.listing_owner import OWNER_COOKIE, new_owner_token, owner_digest
from api.main import create_app
from api.routes_sabha_social import auto_template_for
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class FakeSabhaStudioPool:
    """In-memory stub for Website Studio & Chanikya Sabha social endpoints."""

    def __init__(self) -> None:
        now = datetime.now(UTC)
        self.site_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        self.item_id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
        self.post_id = "cccccccc-cccc-cccc-cccc-cccccccccccc"
        self.owner_token = new_owner_token()
        self.owner_digest = owner_digest(self.owner_token)
        self.sites: dict[str, dict[str, Any]] = {
            "guntur-dental-demo": {
                "id": self.site_id,
                "slug": "guntur-dental-demo",
                "trade_name": "Amaravati Dental Demo",
                "business_type": "service_provider",
                "category": "Dentists",
                "tagline": "Digital Dental Clinic",
                "country": "IN",
                "city": "Guntur",
                "template_key": "clinic_health",
                "brand_accent": "gold",
                "primary_cta_label": "Book Clinic Appointment",
                "studio_config": {},
                "follower_count": 10,
                "publishing_owner_digest": self.owner_digest,
                "genuineness_accepted": True,
                "verification_level": "registry_verified",
                "created_at": now,
                "updated_at": now,
            }
        }
        self.items: dict[str, dict[str, Any]] = {
            self.item_id: {
                "id": self.item_id,
                "profile_id": self.site_id,
                "title": "Digital Dental Checkup & X-Ray",
                "description": "Full checkup with digital RVG X-ray.",
                "price_amount": 499.0,
                "currency": "INR",
                "unit": "visit",
                "moq": 1,
                "trade_mode": "b2c",
                "image_url": "/media/sites/guntur-dental-demo/items/demo.webp",
                "delivery_time": "Same-day appointment",
            }
        }
        self.posts: dict[str, dict[str, Any]] = {
            self.post_id: {
                "id": self.post_id,
                "profile_id": self.site_id,
                "post_type": "b2c_offer",
                "title": "Free Smile Scan Sunday",
                "body": "Visit our Brodipet clinic this Sunday.",
                "like_count": 4,
                "created_at": now,
            }
        }
        self.follows: set[tuple[str, str]] = set()
        self.cat_subs: dict[tuple[str, str], dict[str, str]] = {}
        self.likes: set[tuple[str, str]] = set()

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM sabha_follows" in sql:
            sub = args[0]
            return [{"slug": s["slug"]} for s in self.sites.values() if (sub, s["id"]) in self.follows]
        if "FROM sabha_category_subscriptions" in sql:
            sub = args[0]
            return [v for (s, _), v in self.cat_subs.items() if s == sub]
        if "FROM sabha_post_likes" in sql:
            sub = args[0]
            return [{"post_id": pid} for (s, pid) in self.likes if s == sub]
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "UPDATE business_profiles" in sql and "SET template_key" in sql:
            site = self.sites.get(args[0])
            if not site:
                return None
            if args[1] is not None:
                site["template_key"] = args[1]
            if args[2] is not None:
                site["brand_accent"] = args[2]
            if args[3] is not None:
                site["primary_cta_label"] = args[3]
            if args[4] is not None:
                site["tagline"] = args[4]
            if args[5] is not None:
                site["studio_config"] = args[5]
            return site
        if "WHERE slug = $1 AND publishing_owner_digest = $2" in sql:
            site = self.sites.get(args[0])
            return site if site and site.get("publishing_owner_digest") == args[1] else None
        if "WHERE slug = $1 AND publishing_owner_digest = $2" in sql:
            site = self.sites.get(args[0])
            if site and site.get("publishing_owner_digest") == args[1]:
                return site
            return None
        if "SET custom_domain = $2" in sql:
            site = self.sites.get(args[0])
            if site:
                site["custom_domain"] = args[1]
                site["custom_domain_status"] = args[2]
                site["custom_domain_verification_token"] = args[3]
                return site
            return None
        if "SET custom_domain_status = 'active'" in sql:
            site = next((s for s in self.sites.values() if s["id"] == args[0]), None)
            if site:
                site["custom_domain_status"] = "active"
                site["verification_level"] = "domain_verified"
                return site
            return None
        if "FROM business_profiles WHERE slug = $1" in sql:
            return self.sites.get(args[0])
        if "FROM sabha_follows WHERE subscriber_id = $1" in sql:
            key = (args[0], str(args[1]))
            return {"id": f"{key[0]}:{key[1]}"} if key in self.follows else None
        if "UPDATE business_profiles SET follower_count = follower_count + 1" in sql:
            site = next(iter(self.sites.values()))
            site["follower_count"] += 1
            return {"follower_count": site["follower_count"]}
        if "UPDATE business_profiles SET follower_count = GREATEST" in sql:
            site = next(iter(self.sites.values()))
            site["follower_count"] = max(0, site["follower_count"] - 1)
            return {"follower_count": site["follower_count"]}
        if "FROM sabha_category_subscriptions WHERE subscriber_id = $1 AND category_id = $2" in sql:
            key = (args[0], args[1])
            return {"id": f"{key[0]}:{key[1]}"} if key in self.cat_subs else None
        if "FROM business_posts WHERE id = $1" in sql:
            return self.posts.get(str(args[0]))
        if "FROM sabha_post_likes WHERE subscriber_id = $1 AND post_id = $2" in sql:
            key = (args[0], str(args[1]))
            return {"id": f"{key[0]}:{key[1]}"} if key in self.likes else None
        if "UPDATE business_posts SET like_count = like_count + 1" in sql:
            post = self.posts[str(args[0])]
            post["like_count"] += 1
            return {"like_count": post["like_count"]}
        if "UPDATE business_posts SET like_count = GREATEST" in sql:
            post = self.posts[str(args[0])]
            post["like_count"] = max(0, post["like_count"] - 1)
            return {"like_count": post["like_count"]}
        if "FROM store_items WHERE id = $1" in sql:
            return self.items.get(str(args[0]))
        if "INSERT INTO business_posts" in sql:
            pid = str(uuid.uuid4())
            row = {
                "id": pid,
                "profile_id": args[0],
                "post_type": args[1],
                "title": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "tags": args[6],
                "price_hint": args[7],
                "moq_hint": args[8],
                "photo_url": args[9],
                "linked_item_id": args[10],
                "category_name": args[11],
                "shared_by_label": args[12],
                "like_count": 0,
                "created_at": now,
            }
            self.posts[pid] = row
            return row
        return None

    async def execute(self, sql: str, *args: Any) -> str:
        if "INSERT INTO sabha_follows" in sql:
            self.follows.add((args[0], str(args[1])))
        elif "DELETE FROM sabha_follows" in sql:
            sub, pid = str(args[0]).split(":", 1)
            self.follows.discard((sub, pid))
        elif "INSERT INTO sabha_category_subscriptions" in sql:
            self.cat_subs[(args[0], args[1])] = {"category_id": args[1], "category_name": args[2]}
        elif "DELETE FROM sabha_category_subscriptions" in sql:
            sub, cid = str(args[0]).split(":", 1)
            self.cat_subs.pop((sub, cid), None)
        elif "INSERT INTO sabha_post_likes" in sql:
            self.likes.add((args[0], str(args[1])))
        elif "DELETE FROM sabha_post_likes" in sql:
            sub, pid = str(args[0]).split(":", 1)
            self.likes.discard((sub, pid))
        elif "SET custom_domain = NULL" in sql:
            site = self.sites.get(args[0])
            if site:
                site["custom_domain"] = None
                site["custom_domain_status"] = "none"
        return "OK"


def _client() -> tuple[TestClient, FakeSabhaStudioPool]:
    pool = FakeSabhaStudioPool()
    client = TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
            pool=pool,
        )
    )
    return client, pool


def test_auto_template_matching_for_all_categories() -> None:
    assert auto_template_for("Dentists", "service_provider") == "clinic_health"
    assert auto_template_for("CNC Machining", "manufacturer") == "industrial_b2b"
    assert auto_template_for("Bakery", "retail_b2c") == "retail_shop"
    assert auto_template_for("Chartered Accountant", "freelancer", "freelancer_pro") == "pro_studio"
    assert auto_template_for("Solar EPC", "contractor") == "trades_service"


def test_website_studio_follows_category_subs_likes_and_product_share() -> None:
    c, pool = _client()
    sub_id = "sub-test-buyer-01"

    # 1. Website Studio requires listing owner cookie (401 without cookie, 200 for owner)
    unauth = c.patch("/api/v1/sites/guntur-dental-demo/studio", json={"brand_accent": "emerald"})
    assert unauth.status_code == 401

    c.cookies.set(OWNER_COOKIE, pool.owner_token)
    st = c.patch(
        "/api/v1/sites/guntur-dental-demo/studio",
        json={
            "template_key": "clinic_health",
            "brand_accent": "emerald",
            "primary_cta_label": "Book Guntur Visit",
            "studio_config": {"announcement_banner": "Open Sundays 10 AM - 1:30 PM"},
        },
    )
    assert st.status_code == 200
    assert st.json()["profile"]["brand_accent"] == "emerald"
    assert st.json()["profile"]["primary_cta_label"] == "Book Guntur Visit"

    # 2. Follow & Unfollow Business
    f1 = c.post("/api/v1/sabha/follow/guntur-dental-demo", json={"subscriber_id": sub_id})
    assert f1.status_code == 200
    assert f1.json()["following"] is True
    assert f1.json()["follower_count"] == 11

    f2 = c.post("/api/v1/sabha/follow/guntur-dental-demo", json={"subscriber_id": sub_id})
    assert f2.status_code == 200
    assert f2.json()["following"] is False
    assert f2.json()["follower_count"] == 10

    # 3. Subscribe to Category & inspect subscriptions
    cs = c.post(
        "/api/v1/sabha/categories/subscribe",
        json={"subscriber_id": sub_id, "category_id": "dentists", "category_name": "Dentists"},
    )
    assert cs.status_code == 200
    assert cs.json()["subscribed"] is True

    subs = c.get("/api/v1/sabha/subscriptions", params={"subscriber_id": sub_id})
    assert subs.status_code == 200
    assert subs.json()["categories"][0]["category_id"] == "dentists"

    # 4. Like & Unlike Post
    lk1 = c.post(f"/api/v1/sabha/posts/{pool.post_id}/like", json={"subscriber_id": sub_id})
    assert lk1.status_code == 200
    assert lk1.json()["liked"] is True
    assert lk1.json()["like_count"] == 5

    # 5. Share an owned storefront product directly to Chanikya Sabha (requires genuineness_confirmed)
    bad_share = c.post(
        "/api/v1/sabha/share-product",
        json={"profile_slug": "guntur-dental-demo", "item_id": pool.item_id, "genuineness_confirmed": False},
    )
    assert bad_share.status_code == 422

    ok_share = c.post(
        "/api/v1/sabha/share-product",
        json={
            "profile_slug": "guntur-dental-demo",
            "item_id": pool.item_id,
            "commentary": "Great transparent pricing for Guntur families!",
            "shared_by_label": "Amaravati Dental Team",
            "genuineness_confirmed": True,
        },
    )
    assert ok_share.status_code == 201
    body = ok_share.json()["post"]
    assert body["linked_item"]["title"] == "Digital Dental Checkup & X-Ray"
    assert body["linked_item"]["price_amount"] == 499.0
    assert body["shared_by_label"] == "Amaravati Dental Team"


def test_custom_domain_check_connect_verify_and_disconnect() -> None:
    c, pool = _client()
    owner_token = "D" * 43
    pool.sites["guntur-dental-demo"]["publishing_owner_digest"] = owner_digest(owner_token)

    # 1. Domain availability + GoDaddy/M365 partner lookup
    chk = c.get("/api/v1/domains/check", params={"name": "amaravati-dental-demo", "country": "IN"})
    assert chk.status_code == 200
    data = chk.json()
    assert data["chanikya_cname_target"] == "sites.chanikya.in"
    assert any(r["domain"] == "amaravati-dental-demo.in" for r in data["results"])
    assert "godaddy.com" in data["microsoft_365_url"]

    # 2. Unauthenticated domain connect -> 401; blocked internal domain -> 422
    assert c.post("/api/v1/sites/guntur-dental-demo/custom-domain", json={"domain": "clinic.in"}).status_code == 401
    c.cookies.set(OWNER_COOKIE, owner_token)
    assert c.post("/api/v1/sites/guntur-dental-demo/custom-domain", json={"domain": "chanikya.in"}).status_code == 422

    # 3. Connect custom domain + inspect DNS records
    conn = c.post(
        "/api/v1/sites/guntur-dental-demo/custom-domain",
        json={"domain": "www.amaravatidental-demo.in"},
    )
    assert conn.status_code == 200
    cbody = conn.json()
    assert cbody["custom_domain"] == "www.amaravatidental-demo.in"
    assert cbody["dns_records"][0]["type"] == "CNAME"
    assert cbody["dns_records"][0]["value"] == "sites.chanikya.in"

    # 4. Verify DNS endpoint runs cleanly
    ver = c.post("/api/v1/sites/guntur-dental-demo/custom-domain/verify")
    assert ver.status_code == 200
    assert ver.json()["custom_domain"] == "www.amaravatidental-demo.in"

    # 5. Disconnect custom domain
    dis = c.delete("/api/v1/sites/guntur-dental-demo/custom-domain")
    assert dis.status_code == 200
    assert dis.json()["disconnected"] is True

