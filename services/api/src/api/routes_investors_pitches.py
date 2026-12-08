"""Rs 200 Startup Pitch Checkout/Publish, Free Angel Investor Enrollment & Storefront Telemetry."""

from __future__ import annotations

import os
import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country

from .listing_owner import read_account_id
from .mailer import send_profile_under_review_email, send_review_decision_email
from .routes_business_site import _check_no_pii, _pool_or_503
from .routes_programmatic_seo import _base_url, ping_indexnow_urls
from .showcase import clean_handle, safe_public_url

router = APIRouter(tags=["startups_and_investors"])

PITCH_FEE_INR = 200
PITCH_FEE_PAISE = 20000
PITCH_FEATURE_DAYS = 90


class PitchCheckoutIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    startup_name: str = Field(min_length=2, max_length=140)
    handle: str | None = Field(default=None, max_length=40)
    payment_channel: Literal["upi_qr", "razorpay", "stripe", "card", "sandbox_upi"] = "upi_qr"
    payment_reference: str | None = Field(default=None, max_length=120)


class PitchPublishIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pitch_order_id: str = Field(min_length=8, max_length=64)
    handle: str = Field(min_length=3, max_length=40)
    display_name: str = Field(min_length=2, max_length=120)
    headline: str = Field(min_length=5, max_length=160)
    problem_statement: str = Field(min_length=10, max_length=1500)
    traction_summary: str | None = Field(default=None, max_length=500)
    raising_amount_label: str = Field(min_length=2, max_length=60)
    startup_stage: Literal["idea", "mvp", "revenue", "seed", "series_a"] = "mvp"
    category_tag: Literal["indie_app", "saas_app", "ai_tool", "design_agency", "hardware_maker", "consulting_pro"] = "saas_app"
    umbrella_id: str | None = Field(default=None, max_length=80)
    country: str = Field(default="IN", min_length=2, max_length=2)
    city: str = Field(min_length=2, max_length=80)
    live_url: str | None = Field(default=None, max_length=500)
    pitch_deck_url: str | None = Field(default=None, max_length=500)
    demo_video_url: str | None = Field(default=None, max_length=500)
    cover_image_url: str | None = Field(default=None, max_length=500)
    primary_phone: str | None = Field(default=None, max_length=24)
    public_email: str | None = Field(default=None, max_length=200)
    skills: list[str] = Field(default_factory=list, max_length=12)


class InvestorEnrollIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    investor_name: str = Field(min_length=2, max_length=120)
    investor_type: Literal["angel", "syndicate", "vc_fund", "incubator", "family_office"] = "angel"
    firm_or_fund: str | None = Field(default=None, max_length=120)
    city: str = Field(min_length=2, max_length=80)
    country: str = Field(default="IN", min_length=2, max_length=2)
    ticket_min_inr: int = Field(default=200000, ge=50000, le=500000000)
    ticket_max_inr: int = Field(default=5000000, ge=50000, le=1000000000)
    preferred_sectors: list[str] = Field(default_factory=list, max_length=12)
    preferred_stages: list[str] = Field(default_factory=list, max_length=6)
    thesis_summary: str = Field(min_length=10, max_length=2000)
    linkedin_or_fund_url: str | None = Field(default=None, max_length=500)
    contact_email: str | None = Field(default=None, max_length=200)
    contact_whatsapp: str | None = Field(default=None, max_length=32)


class StoreActionTrackIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["view", "call", "whatsapp"]


@router.get("/api/v1/pitches/pricing")
async def pitch_pricing() -> dict[str, Any]:
    return {
        "brand": "Chanikya Startup Pitch",
        "fee_inr": PITCH_FEE_INR,
        "amount_paise": PITCH_FEE_PAISE,
        "currency": "INR",
        "featured_days": PITCH_FEATURE_DAYS,
        "zero_commission": True,
        "gateway_live": bool(os.environ.get("RAZORPAY_KEY_ID") or os.environ.get("STRIPE_SECRET_KEY")),
    }


@router.post("/api/v1/pitches/checkout", status_code=201)
async def pitch_checkout(payload: PitchCheckoutIn, request: Request) -> dict[str, Any]:
    """Create & confirm an INR 200 Startup Pitch launch pass."""
    _check_no_pii(payload.startup_name, payload.payment_reference)
    pool = _pool_or_503(request)
    ref = (payload.payment_reference or "").strip() or f"PITCH-{uuid.uuid4().hex[:10].upper()}"
    row = await pool.fetchrow(
        """
        INSERT INTO startup_pitch_orders (
            handle, startup_name, amount_paise, currency, payment_channel, payment_reference, payment_status
        ) VALUES ($1, $2, $3, 'INR', $4, $5, 'paid')
        RETURNING id, startup_name, amount_paise, currency, payment_channel, payment_reference, payment_status, created_at
        """,
        payload.handle.strip().lower() if payload.handle else None,
        payload.startup_name.strip(),
        PITCH_FEE_PAISE,
        payload.payment_channel,
        ref,
    )
    data = dict(row)
    data["id"] = str(data["id"])
    data["created_at"] = data["created_at"].isoformat()
    return {"order": data, "fee_inr": PITCH_FEE_INR, "detail": "INR 200 Startup Pitch pass unlocked. Complete your pitch below."}


@router.post("/api/v1/pitches/publish", status_code=201)
async def pitch_publish(
    payload: PitchPublishIn,
    request: Request,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Publish a verified Rs 200 Startup Pitch live to Showcase & Investor Deal Flow."""
    _check_no_pii(
        payload.display_name,
        payload.headline,
        payload.problem_statement,
        payload.traction_summary,
        payload.raising_amount_label,
    )
    pool = _pool_or_503(request)
    try:
        uuid.UUID(payload.pitch_order_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="invalid pitch_order_id") from None

    order = await pool.fetchrow(
        "SELECT id, payment_status FROM startup_pitch_orders WHERE id = $1::uuid",
        payload.pitch_order_id,
    )
    if order is None or order["payment_status"] != "paid":
        raise HTTPException(status_code=402, detail="Complete Rs 200 pitch checkout before publishing.")

    handle = clean_handle(payload.handle)
    cc = normalize_country(payload.country) or "IN"
    expires_at = datetime.now(UTC) + timedelta(days=PITCH_FEATURE_DAYS)
    live_url = safe_public_url(payload.live_url) if payload.live_url else None
    deck_url = safe_public_url(payload.pitch_deck_url) if payload.pitch_deck_url else None
    video_url = safe_public_url(payload.demo_video_url) if payload.demo_video_url else None
    clean_skills = [str(s).strip()[:40] for s in payload.skills if str(s).strip()][:12]

    row = await pool.fetchrow(
        """
        INSERT INTO showcase_profiles (
            handle, profile_type, display_name, headline, bio, country, city,
            primary_phone, whatsapp_enabled, public_email, skills, availability,
            placement, is_published, category_tag, live_url, pitch_summary, cover_image_url,
            startup_stage, raising_amount_label, traction_summary, problem_statement,
            pitch_deck_url, demo_video_url, umbrella_id, is_pitch_paid, pitch_order_id, pitch_expires_at
        ) VALUES (
            $1, 'business', $2, $3, $4, $5, $6,
            $7, $8, $9, $10, 'open_for_projects',
            'organic', true, $11, $12, $13, $14,
            $15, $16, $17, $18,
            $19, $20, $21, true, $22::uuid, $23
        )
        ON CONFLICT (handle) DO UPDATE SET
            display_name = EXCLUDED.display_name,
            headline = EXCLUDED.headline,
            bio = EXCLUDED.bio,
            city = EXCLUDED.city,
            country = EXCLUDED.country,
            live_url = COALESCE(EXCLUDED.live_url, showcase_profiles.live_url),
            pitch_summary = EXCLUDED.pitch_summary,
            cover_image_url = COALESCE(EXCLUDED.cover_image_url, showcase_profiles.cover_image_url),
            startup_stage = EXCLUDED.startup_stage,
            raising_amount_label = EXCLUDED.raising_amount_label,
            traction_summary = EXCLUDED.traction_summary,
            problem_statement = EXCLUDED.problem_statement,
            pitch_deck_url = COALESCE(EXCLUDED.pitch_deck_url, showcase_profiles.pitch_deck_url),
            demo_video_url = COALESCE(EXCLUDED.demo_video_url, showcase_profiles.demo_video_url),
            umbrella_id = COALESCE(EXCLUDED.umbrella_id, showcase_profiles.umbrella_id),
            is_pitch_paid = true,
            pitch_order_id = EXCLUDED.pitch_order_id,
            pitch_expires_at = EXCLUDED.pitch_expires_at,
            is_published = true,
            updated_at = now()
        RETURNING handle, display_name, headline, city, country, startup_stage, raising_amount_label,
                  traction_summary, is_pitch_paid, pitch_expires_at
        """,
        handle,
        payload.display_name.strip(),
        payload.headline.strip(),
        payload.problem_statement.strip(),
        cc,
        payload.city.strip(),
        payload.primary_phone.strip() if payload.primary_phone else None,
        bool(payload.primary_phone),
        payload.public_email.strip() if payload.public_email else None,
        clean_skills,
        payload.category_tag,
        live_url,
        payload.problem_statement.strip()[:300],
        payload.cover_image_url,
        payload.startup_stage,
        payload.raising_amount_label.strip(),
        payload.traction_summary.strip() if payload.traction_summary else None,
        payload.problem_statement.strip(),
        deck_url,
        video_url,
        payload.umbrella_id.strip() if payload.umbrella_id else None,
        payload.pitch_order_id,
        expires_at,
    )
    out = dict(row)
    if out.get("pitch_expires_at") and hasattr(out["pitch_expires_at"], "isoformat"):
        out["pitch_expires_at"] = out["pitch_expires_at"].isoformat()
    base = _base_url(request)
    background_tasks.add_task(ping_indexnow_urls, [f"{base}/u/{handle}"], base)
    if payload.public_email:
        background_tasks.add_task(
            send_review_decision_email,
            payload.public_email.strip(),
            payload.display_name.strip(),
            handle,
            "approved",
            f"₹200 Verified Startup Pitch Pass active ({payload.raising_amount_label.strip()}).",
            base,
        )
    return {"pitch": out, "detail": "Startup pitch published live! Visible to verified Angel Investors & VCs."}


@router.get("/api/v1/pitches")
async def list_startup_pitches(
    request: Request,
    stage: str | None = Query(default=None, max_length=20),
    country: str | None = Query(default=None, max_length=2),
    q: str | None = Query(default=None, max_length=80),
) -> dict[str, Any]:
    """List startup pitches with raising targets, traction & demo links for Investors & public."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"pitches": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT handle, display_name, headline, city, country, category_tag, live_url,
               cover_image_url, upvotes, startup_stage, raising_amount_label,
               traction_summary, problem_statement, pitch_deck_url, demo_video_url,
               COALESCE(is_pitch_paid, false) AS is_pitch_paid, created_at
        FROM showcase_profiles
        WHERE is_published = true
          AND ($1::text IS NULL OR startup_stage = $1)
          AND ($2::text IS NULL OR country = $2)
          AND ($3::text IS NULL OR display_name ILIKE '%' || $3 || '%'
               OR COALESCE(headline, '') ILIKE '%' || $3 || '%'
               OR COALESCE(problem_statement, '') ILIKE '%' || $3 || '%')
        ORDER BY COALESCE(is_pitch_paid, false) DESC, upvotes DESC, created_at DESC
        LIMIT 40
        """,
        stage,
        cc,
        q,
    )
    return {
        "pitches": [
            {**dict(r), "created_at": r["created_at"].isoformat() if r["created_at"] else None}
            for r in rows
        ]
    }


@router.get("/api/v1/investors")
async def list_angel_investors(
    request: Request,
    investor_type: str | None = Query(default=None, max_length=24),
    country: str | None = Query(default=None, max_length=2),
    q: str | None = Query(default=None, max_length=80),
) -> dict[str, Any]:
    """List verified & pending Angel Investors, Syndicates, Incubators & VCs."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"investors": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT id, slug, investor_name, investor_type, firm_or_fund, city, country,
               ticket_min_inr, ticket_max_inr, preferred_sectors, preferred_stages,
               thesis_summary, linkedin_or_fund_url, verification_status, created_at
        FROM angel_investors
        WHERE is_active = true
          AND ($1::text IS NULL OR investor_type = $1)
          AND ($2::text IS NULL OR country = $2)
          AND ($3::text IS NULL OR investor_name ILIKE '%' || $3 || '%'
               OR COALESCE(firm_or_fund, '') ILIKE '%' || $3 || '%'
               OR thesis_summary ILIKE '%' || $3 || '%')
        ORDER BY (verification_status = 'verified') DESC, created_at DESC
        LIMIT 50
        """,
        investor_type,
        cc,
        q,
    )
    return {
        "investors": [
            {**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()}
            for r in rows
        ]
    }


@router.post("/api/v1/investors/enroll", status_code=201)
async def enroll_investor(
    payload: InvestorEnrollIn,
    request: Request,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Enroll an Angel Investor, Syndicate, or VC Fund for 0% commission direct deal flow."""
    _check_no_pii(payload.investor_name, payload.firm_or_fund, payload.thesis_summary, payload.contact_email)
    pool = _pool_or_503(request)
    cc = normalize_country(payload.country) or "IN"
    base = re.sub(r"[^a-z0-9]+", "-", payload.investor_name.lower()).strip("-")[:45] or "investor"
    slug = f"{base}-{uuid.uuid4().hex[:5]}"
    account_id = read_account_id(request)
    fund_url = safe_public_url(payload.linkedin_or_fund_url) if payload.linkedin_or_fund_url else None

    row = await pool.fetchrow(
        """
        INSERT INTO angel_investors (
            account_id, slug, investor_name, investor_type, firm_or_fund, city, country,
            ticket_min_inr, ticket_max_inr, preferred_sectors, preferred_stages,
            thesis_summary, linkedin_or_fund_url, contact_email, contact_whatsapp, verification_status
        ) VALUES (
            $1::uuid, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11,
            $12, $13, $14, $15, 'pending'
        )
        RETURNING id, slug, investor_name, investor_type, firm_or_fund, city, country,
                  ticket_min_inr, ticket_max_inr, verification_status, created_at
        """,
        account_id,
        slug,
        payload.investor_name.strip(),
        payload.investor_type,
        payload.firm_or_fund.strip() if payload.firm_or_fund else None,
        payload.city.strip(),
        cc,
        payload.ticket_min_inr,
        max(payload.ticket_min_inr, payload.ticket_max_inr),
        [s.strip().lower()[:40] for s in payload.preferred_sectors if s.strip()],
        [s.strip().lower()[:20] for s in payload.preferred_stages if s.strip()],
        payload.thesis_summary.strip(),
        fund_url,
        payload.contact_email.strip() if payload.contact_email else None,
        payload.contact_whatsapp.strip() if payload.contact_whatsapp else None,
    )
    out = dict(row)
    out["id"] = str(out["id"])
    out["created_at"] = out["created_at"].isoformat()
    if payload.contact_email:
        background_tasks.add_task(
            send_profile_under_review_email,
            payload.contact_email.strip(),
            payload.investor_name.strip(),
            slug,
            _base_url(request),
            payload.city.strip(),
            cc,
        )
    return {
        "investor": out,
        "detail": "Investor profile enrolled! Under Admin review (<2h SLA) to unlock direct deal flow.",
    }


@router.post("/api/v1/sites/{slug}/track-action")
async def track_storefront_action(slug: str, payload: StoreActionTrackIn, request: Request) -> dict[str, Any]:
    """Increment Views / Direct Call / WhatsApp conversion metrics cleanly for Storefront retention."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"tracked": False}
    col = {"view": "views_count", "call": "call_clicks", "whatsapp": "whatsapp_clicks"}[payload.action]
    row = await pool.fetchrow(
        f"UPDATE business_profiles SET {col} = {col} + 1 WHERE slug = $1 RETURNING views_count, call_clicks, whatsapp_clicks",
        slug.strip().lower(),
    )
    if row is None:
        return {"tracked": False}
    return {"tracked": True, **dict(row)}
