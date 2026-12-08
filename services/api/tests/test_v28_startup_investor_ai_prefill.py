"""Tests for v28 ₹200 Startup Pitches, Free Angel Investors, Admin AI Verifier, Pre-fill & SEO."""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from api.admin_ai_verifier import run_admin_ai_audit
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class _V28Pool:
    def __init__(self) -> None:
        self.pitch_orders: list[dict[str, Any]] = []
        self.pitches: list[dict[str, Any]] = []
        self.investors: list[dict[str, Any]] = []
        self.sites: dict[str, dict[str, Any]] = {
            "apollo-cnc": {
                "id": str(uuid.uuid4()),
                "slug": "apollo-cnc",
                "trade_name": "Apollo CNC Works",
                "legal_name": "Apollo CNC Works Pvt Ltd",
                "entity_archetype": "business",
                "category": "CNC Machining",
                "country": "IN",
                "city": "Hyderabad",
                "external_website": "",
                "registry_authority": "GSTIN",
                "registry_id": "36AABCA1234F1Z5",
                "country_verification": {
                    "gstin": "36AABCA1234F1Z5",
                    "labour_licence": "TS-LAB-2026-101",
                },
                "extended_details": {},
                "auto_verified_summary": {},
                "verification_level": "self_listed",
                "views_count": 0,
                "call_clicks": 0,
                "whatsapp_clicks": 0,
            }
        }
        self.proofs: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "profile_id": self.sites["apollo-cnc"]["id"],
                "proof_type": "labour_licence",
                "title": "Telangana Labour Department Form-C",
                "issuing_authority": "TS Labour Dept",
                "reference_number": "TS-LAB-2026-101",
                "file_url": None,
                "verification_status": "submitted",
                "notes": None,
            }
        ]
        self.businesses: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "name": "Sri Sai Medical Hall",
                "category_id": "pharmacy",
                "city": "Hyderabad",
                "country": "IN",
                "address": "Banjara Hills Road No 12",
                "primary_phone": "+919848012345",
                "website": "https://srisaimedicals.example",
                "lat": 17.4126,
                "lon": 78.4398,
            }
        ]

    async def fetchval(self, sql: str, *args: Any) -> Any:
        return 0

    async def execute(self, sql: str, *args: Any) -> str:
        return "UPDATE 1"

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "UPDATE business_profiles SET views_count" in sql and args[0] in self.sites:
            self.sites[args[0]]["views_count"] += 1
            return self.sites[args[0]]
        if "UPDATE business_profiles SET call_clicks" in sql and args[0] in self.sites:
            self.sites[args[0]]["call_clicks"] += 1
            return self.sites[args[0]]
        if "UPDATE business_profiles SET whatsapp_clicks" in sql and args[0] in self.sites:
            self.sites[args[0]]["whatsapp_clicks"] += 1
            return self.sites[args[0]]
        if "INSERT INTO startup_pitch_orders" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "handle": args[0],
                "startup_name": args[1],
                "amount_paise": args[2],
                "currency": "INR",
                "payment_channel": args[3],
                "payment_reference": args[4],
                "payment_status": "paid",
                "created_at": now,
            }
            self.pitch_orders.append(row)
            return row
        if "FROM startup_pitch_orders WHERE id" in sql:
            oid = str(args[0])
            return next((o for o in self.pitch_orders if o["id"] == oid), None)
        if "INSERT INTO showcase_profiles" in sql:
            pitch = {
                "id": str(uuid.uuid4()),
                "handle": args[0],
                "display_name": args[1],
                "headline": args[2],
                "category_tag": args[3],
                "problem_statement": args[4],
                "traction_summary": args[5],
                "raising_amount_label": args[6],
                "startup_stage": args[7],
                "umbrella_id": args[8],
                "country": args[9],
                "city": args[10],
                "live_url": args[11],
                "pitch_deck_url": args[12],
                "demo_video_url": args[13],
                "cover_image_url": args[14],
                "primary_phone": args[15],
                "public_email": args[16],
                "skills": args[17],
                "pitch_order_id": args[18],
                "pitch_expires_at": now + timedelta(days=90),
                "is_pitch_paid": True,
                "is_published": True,
                "upvotes": 1,
                "created_at": now,
            }
            self.pitches.append(pitch)
            return pitch
        if "INSERT INTO angel_investors" in sql:
            inv = {
                "id": str(uuid.uuid4()),
                "account_id": args[0],
                "slug": args[1],
                "investor_name": args[2],
                "investor_type": args[3],
                "firm_or_fund": args[4],
                "city": args[5],
                "country": args[6],
                "ticket_min_inr": args[7],
                "ticket_max_inr": args[8],
                "preferred_sectors": args[9],
                "preferred_stages": args[10],
                "thesis_summary": args[11],
                "linkedin_or_fund_url": args[12],
                "contact_email": args[13],
                "contact_whatsapp": args[14],
                "verification_status": "pending",
                "is_active": True,
                "created_at": now,
            }
            self.investors.append(inv)
            return inv
        if "FROM business_profiles WHERE id = $1::uuid" in sql:
            pid = str(args[0])
            return next((s for s in self.sites.values() if s["id"] == pid), None)
        if "UPDATE angel_investors" in sql:
            iid = str(args[0])
            for inv in self.investors:
                if inv["id"] == iid:
                    inv["verification_status"] = args[1]
                    if args[2] is not None:
                        inv["is_active"] = args[2]
                    return inv
            return None
        return None

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM showcase_profiles" in sql:
            return self.pitches
        if "FROM angel_investors" in sql:
            return self.investors
        if "FROM businesses" in sql:
            q = str(args[1]).lower()
            return [b for b in self.businesses if q in b["name"].lower()]
        if "FROM business_profiles" in sql:
            return [{"slug": s["slug"], "updated_at": datetime.now(UTC)} for s in self.sites.values()]
        if "FROM business_proofs" in sql:
            pid = str(args[0])
            return [p for p in self.proofs if p["profile_id"] == pid]
        if "FROM startup_pitch_orders" in sql:
            return self.pitch_orders
        return []


def _make_client() -> tuple[TestClient, _V28Pool]:
    app = create_app()
    pool = _V28Pool()
    app.state.pool = pool
    app.state.repo = FakeRepository()
    app.state.redis = FakeRedis()
    app.state.limiter = AllowAllLimiter()
    app.state.bridge = FakeBridge()
    return TestClient(app), pool


def test_pitch_checkout_publish_and_investor_enrollment() -> None:
    client, _ = _make_client()

    pricing = client.get("/api/v1/pitches/pricing")
    assert pricing.status_code == 200
    assert pricing.json()["fee_inr"] == 200
    assert pricing.json()["zero_commission"] is True

    co = client.post(
        "/api/v1/pitches/checkout",
        json={"startup_name": "KisanGrid Drones", "payment_channel": "upi_qr"},
    )
    assert co.status_code == 201
    order_id = co.json()["order"]["id"]
    assert co.json()["order"]["amount_paise"] == 20000

    pub = client.post(
        "/api/v1/pitches/publish",
        json={
            "pitch_order_id": order_id,
            "handle": "kisangrid-drones",
            "display_name": "KisanGrid Drones",
            "headline": "Autonomous agri-spraying drone fleet for Telugu & Vidarbha farmers",
            "problem_statement": "Smallholder farmers lose 18% yield from delayed pest spraying and manual labour shortages.",
            "traction_summary": "14,000 acres sprayed · Rs 1.8L MRR",
            "raising_amount_label": "Rs 35L Pre-Seed",
            "startup_stage": "revenue",
            "category_tag": "hardware_maker",
            "country": "IN",
            "city": "Hyderabad",
            "live_url": "https://kisangrid.example",
            "skills": ["AgriTech", "Drones"],
        },
    )
    assert pub.status_code == 201
    assert pub.json()["pitch"]["is_pitch_paid"] is True

    listed = client.get("/api/v1/pitches")
    assert listed.status_code == 200
    assert listed.json()["pitches"][0]["handle"] == "kisangrid-drones"

    inv = client.post(
        "/api/v1/investors/enroll",
        json={
            "investor_name": "Ananya Reddy",
            "investor_type": "angel",
            "firm_or_fund": "Charminar Angels",
            "city": "Hyderabad",
            "country": "IN",
            "ticket_min_inr": 200000,
            "ticket_max_inr": 2500000,
            "preferred_sectors": ["AgriTech", "SaaS"],
            "preferred_stages": ["mvp", "revenue"],
            "thesis_summary": "Backing Tier-1 & Tier-2 Indian deep-tech and manufacturing founders from first revenue.",
            "linkedin_or_fund_url": "https://charminarangels.example",
            "contact_email": "deals@charminarangels.example",
        },
    )
    assert inv.status_code == 201
    assert inv.json()["investor"]["investor_type"] == "angel"


def test_prefill_seo_privacy_and_storefront_telemetry() -> None:
    client, pool = _make_client()

    prefill = client.get("/api/v1/discovery/prefill-match?name=Sri%20Sai&city=Hyderabad&country=IN")
    assert prefill.status_code == 200
    assert prefill.json()["matches"][0]["name"] == "Sri Sai Medical Hall"

    sitemap = client.get("/directory-sitemap.xml")
    assert sitemap.status_code == 200
    assert "<urlset" in sitemap.text
    assert "/b/apollo-cnc" in sitemap.text

    privacy = client.get("/privacy")
    assert privacy.status_code == 200
    assert "Privacy Policy" in privacy.text

    for action in ("view", "call", "whatsapp"):
        r = client.post("/api/v1/sites/apollo-cnc/track-action", json={"action": action})
        assert r.status_code == 200
    assert pool.sites["apollo-cnc"]["views_count"] == 1
    assert pool.sites["apollo-cnc"]["call_clicks"] == 1
    assert pool.sites["apollo-cnc"]["whatsapp_clicks"] == 1


def test_admin_ai_verifier_in_state_gstin_and_labour_licence() -> None:
    pool = _V28Pool()
    profile = pool.sites["apollo-cnc"]
    audit = asyncio.run(
        run_admin_ai_audit(
            profile,
            legal_checks=[{"authority": "GSTIN", "field": "gstin", "valid": True, "detail": "Format verified"}],
            website_check={"reachable": True, "name_match": True},
            proofs=pool.proofs,
        )
    )
    assert audit["genuineness_score"] >= 80
    assert audit["recommended_decision"] == "approve_registry_verified"
    assert any("Telangana" in b for b in audit["reasoning_bullets"])
