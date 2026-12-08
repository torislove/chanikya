"""Hosted Business Websites, Online Storefronts, Mandatory Genuineness Oath & Embed Widget."""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Literal

import asyncpg
from fastapi import APIRouter, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.categories import resolve_category
from shared_schemas.enums import normalize_country
from shared_schemas.phones import normalize_phone
from shared_schemas.refusals import assert_no_identity_numbers

from .listing_owner import (
    can_manage_site,
    new_owner_token,
    owner_digest,
    publishing_profile,
    read_owner_token,
    remember_owner,
)
from .routes_verify import verify_contact_token
from .slug_guard import RESERVED_SLUGS

router = APIRouter(tags=["business_sites"])
logger = logging.getLogger(__name__)

GENUINENESS_STATEMENT = (
    "I certify that this business is legally active, all contact/registration details "
    "and pricing are genuine, and I will not post fraudulent, misleading, or prohibited content."
)

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,48}$")


def _clean_slug(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9-]+", "-", raw.strip().lower()).strip("-")
    if not SLUG_RE.match(slug) or slug in RESERVED_SLUGS:
        raise HTTPException(
            status_code=422,
            detail="slug must be 3-49 lowercase letters, numbers, or hyphens and not reserved",
        )
    return slug


def _check_no_pii(*values: Any) -> None:
    def _walk(obj: Any) -> None:
        if obj is None:
            return
        if isinstance(obj, str):
            try:
                assert_no_identity_numbers(obj)
            except ValueError:
                raise HTTPException(
                    status_code=422,
                    detail="text contains a refused personal identity or bank number: never collected or stored",
                ) from None
        elif isinstance(obj, dict):
            for k, v in obj.items():
                _walk(str(k))
                _walk(v)
        elif isinstance(obj, (list, tuple)):
            for item in obj:
                _walk(item)

    for value in values:
        _walk(value)


def _pool_or_503(request: Request):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    return pool


class BusinessSiteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: str = Field(min_length=3, max_length=49)
    trade_name: str = Field(min_length=2, max_length=160)
    legal_name: str | None = Field(default=None, max_length=180)
    business_type: Literal[
        "manufacturer",
        "wholesaler_b2b",
        "retail_b2c",
        "service_provider",
        "exporter_importer",
        "contractor",
        "professional",
        "freelancer",
    ] = "service_provider"
    category: str = Field(default="General Business", min_length=2, max_length=120)
    tagline: str | None = Field(default=None, max_length=220)
    about: str | None = Field(default=None, max_length=3000)
    year_established: int | None = Field(default=None, ge=1850, le=2030)
    team_size: str | None = Field(default=None, max_length=40)
    country: str = Field(min_length=2, max_length=2)
    city: str = Field(min_length=2, max_length=80)
    suburb: str | None = Field(default=None, max_length=80)
    postcode: str | None = Field(default=None, max_length=16)
    address_line: str | None = Field(default=None, max_length=240)
    service_radius_km: int = Field(default=25, ge=1, le=20000)
    phone: str | None = Field(default=None, max_length=32)
    whatsapp: str | None = Field(default=None, max_length=32)
    email: str | None = Field(default=None, max_length=200)
    external_website: str | None = Field(default=None, max_length=300)
    registry_authority: str | None = Field(default=None, max_length=40)
    registry_id: str | None = Field(default=None, max_length=60)
    operating_hours: dict[str, str] = Field(default_factory=dict)
    payment_methods: list[str] = Field(default_factory=list, max_length=12)
    entity_archetype: Literal["business", "freelancer_pro", "branch"] = "business"
    state_region: str | None = Field(default=None, max_length=80)
    landmark: str | None = Field(default=None, max_length=160)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)
    service_mode: Literal["walk_in", "local_radius", "nationwide", "global_remote"] = "local_radius"
    secondary_phone: str | None = Field(default=None, max_length=32)
    bilingual_name: str | None = Field(default=None, max_length=160)
    extended_details: dict[str, Any] = Field(default_factory=dict)
    country_verification: dict[str, Any] = Field(default_factory=dict)
    social_links: dict[str, str] = Field(default_factory=dict)
    business_id: str | None = Field(default=None, max_length=64)
    template_key: Literal[
        "clinic_health",
        "industrial_b2b",
        "retail_shop",
        "pro_studio",
        "trades_service",
        "modern_classic",
    ] | None = None
    phone_verification_token: str | None = Field(default=None, max_length=80)
    email_verification_token: str | None = Field(default=None, max_length=80)
    genuineness_accepted: bool = False


class StoreItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=1500)
    category: str | None = Field(default=None, max_length=80)
    price_amount: float | None = Field(default=None, ge=0, le=1_000_000_000)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    unit: str = Field(default="unit", min_length=1, max_length=40)
    moq: int = Field(default=1, ge=1, le=1_000_000)
    trade_mode: Literal["b2c", "b2b", "both"] = "both"
    in_stock: bool = True
    image_url: str | None = Field(default=None, max_length=500)
    gallery_urls: list[str] = Field(default_factory=list, max_length=5)
    sku_code: str | None = Field(default=None, max_length=60)
    delivery_time: str | None = Field(default=None, max_length=120)
    warranty_note: str | None = Field(default=None, max_length=160)
    highlights: list[str] = Field(default_factory=list, max_length=6)


class StoreInquiryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_id: str | None = None
    buyer_name: str = Field(min_length=2, max_length=120)
    buyer_contact: str = Field(min_length=5, max_length=200)
    quantity: int = Field(default=1, ge=1, le=10_000_000)
    inquiry_type: Literal["order", "b2b_quote", "general"] = "order"
    message: str = Field(min_length=5, max_length=2000)


def _serialize_profile(row: Any) -> dict[str, Any]:
    data = dict(row)
    for private_field in ("publishing_owner_digest", "claim_code_digest", "claim_expires_at"):
        data.pop(private_field, None)
    data["id"] = str(data["id"])
    for ts in ("genuineness_accepted_at", "created_at", "updated_at"):
        if data.get(ts) is not None and hasattr(data[ts], "isoformat"):
            data[ts] = data[ts].isoformat()
    for jf in ("operating_hours", "extended_details", "country_verification", "social_links", "studio_config"):
        if isinstance(data.get(jf), str):
            try:
                data[jf] = json.loads(data[jf])
            except Exception:  # noqa: BLE001
                data[jf] = {}
    return data


def _serialize_item(row: Any) -> dict[str, Any]:
    data = dict(row)
    data["id"] = str(data["id"])
    data["profile_id"] = str(data["profile_id"])
    if data.get("price_amount") is not None:
        data["price_amount"] = float(data["price_amount"])
    if isinstance(data.get("gallery_urls"), str):
        try:
            data["gallery_urls"] = json.loads(data["gallery_urls"])
        except Exception:  # noqa: BLE001
            data["gallery_urls"] = []
    if data.get("created_at") is not None and hasattr(data["created_at"], "isoformat"):
        data["created_at"] = data["created_at"].isoformat()
    return data


@router.get("/api/v1/sites")
async def list_sites(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    business_type: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=24, ge=1, le=60),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "sites": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT bp.*,
               (SELECT count(*) FROM store_items si WHERE si.profile_id = bp.id) AS item_count,
               (SELECT count(*) FROM business_posts post WHERE post.profile_id = bp.id) AS post_count
        FROM business_profiles bp
        WHERE ($1::text IS NULL OR bp.trade_name ILIKE '%' || $1 || '%'
               OR bp.category ILIKE '%' || $1 || '%'
               OR COALESCE(bp.tagline, '') ILIKE '%' || $1 || '%'
               OR bp.city ILIKE '%' || $1 || '%')
          AND ($2::text IS NULL OR bp.country = $2)
          AND ($3::text IS NULL OR bp.city ILIKE '%' || $3 || '%')
          AND ($4::text IS NULL OR bp.business_type = $4)
        ORDER BY (bp.verification_level <> 'self_listed') DESC, bp.created_at DESC
        LIMIT $5
        """,
        q,
        cc,
        city,
        business_type,
        limit,
    )
    sites = [_serialize_profile(r) for r in rows]
    return {"total": len(sites), "sites": sites}


@router.post("/api/v1/sites", status_code=201)
async def create_site(payload: BusinessSiteIn, request: Request, response: Response) -> dict[str, Any]:
    if not payload.genuineness_accepted:
        raise HTTPException(
            status_code=422,
            detail="You must accept the Mandatory Genuineness Declaration before publishing a business website.",
        )

    slug = _clean_slug(payload.slug)
    country = normalize_country(payload.country)
    if country is None:
        raise HTTPException(status_code=422, detail="country must be a 2-letter ISO code")

    _check_no_pii(
        payload.trade_name,
        payload.legal_name,
        payload.tagline,
        payload.about,
        payload.address_line,
        payload.landmark,
        payload.bilingual_name,
        payload.extended_details,
        payload.country_verification,
        payload.social_links,
    )

    phone = normalize_phone(payload.phone, country) if payload.phone else None
    whatsapp = normalize_phone(payload.whatsapp, country) if payload.whatsapp else phone

    phone_verified = verify_contact_token("phone", phone or payload.phone, payload.phone_verification_token, country)
    email_verified = verify_contact_token("email", payload.email, payload.email_verification_token, country)

    pool = _pool_or_503(request)
    token = read_owner_token(request) or new_owner_token()
    try:
        row = await pool.fetchrow(
            """
            INSERT INTO business_profiles (
                slug, trade_name, legal_name, business_type, category, tagline, about,
                year_established, team_size, country, city, suburb, postcode, address_line,
                service_radius_km, phone, whatsapp, email, external_website,
                registry_authority, registry_id, operating_hours, payment_methods,
                entity_archetype, state_region, landmark, lat, lon, service_mode,
                secondary_phone, bilingual_name, extended_details, country_verification,
                social_links, genuineness_accepted, genuineness_statement, publishing_owner_digest
            )
            VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb,$23,
                $24,$25,$26,$27,$28,$29,$30,$31,$32::jsonb,$33::jsonb,$34::jsonb,true,$35,$36
            )
            RETURNING *
            """,
            slug,
            payload.trade_name.strip(),
            payload.legal_name.strip() if payload.legal_name else None,
            payload.business_type,
            payload.category.strip(),
            payload.tagline.strip() if payload.tagline else None,
            payload.about.strip() if payload.about else None,
            payload.year_established,
            payload.team_size,
            country,
            payload.city.strip(),
            payload.suburb.strip() if payload.suburb else None,
            payload.postcode.strip() if payload.postcode else None,
            payload.address_line.strip() if payload.address_line else None,
            payload.service_radius_km,
            phone or payload.phone,
            whatsapp or payload.whatsapp,
            payload.email.strip() if payload.email else None,
            payload.external_website.strip() if payload.external_website else None,
            payload.registry_authority.strip() if payload.registry_authority else None,
            payload.registry_id.strip() if payload.registry_id else None,
            json.dumps(payload.operating_hours),
            [p.strip()[:40] for p in payload.payment_methods if p.strip()],
            payload.entity_archetype,
            payload.state_region.strip() if payload.state_region else None,
            payload.landmark.strip() if payload.landmark else None,
            payload.lat,
            payload.lon,
            payload.service_mode,
            payload.secondary_phone.strip() if payload.secondary_phone else None,
            payload.bilingual_name.strip() if payload.bilingual_name else None,
            json.dumps(payload.extended_details),
            json.dumps(payload.country_verification),
            json.dumps({k: v.strip() for k, v in payload.social_links.items() if v and v.strip()}),
            GENUINENESS_STATEMENT,
            owner_digest(token),
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="That business website URL slug is already taken.") from None

    # Update verified flags & atomically link/sync with global Business Directory (`businesses` table)
    linked_business_id: str | None = payload.business_id
    ver_level = (
        "registry_verified"
        if payload.registry_id
        else ("contact_verified" if (phone_verified or email_verified) else "self_listed")
    )
    from .routes_sabha_social import auto_template_for

    chosen_template = payload.template_key or auto_template_for(
        payload.category, payload.business_type, payload.entity_archetype
    )
    try:
        if linked_business_id is None and payload.lat is not None and payload.lon is not None:
            ekind = (
                "practitioner"
                if payload.entity_archetype == "freelancer_pro"
                else ("branch" if payload.entity_archetype == "branch" else "business")
            )
            cat_id = resolve_category(payload.category, country)
            dir_level = "contact_verified" if (phone_verified or email_verified) else "self_listed"
            biz_row = await pool.fetchrow(
                """
                INSERT INTO businesses (
                    kind, name, name_local, description_owner, category_id, country, admin_area,
                    city, suburb, postcode, address_line, landmark, location, phone_e164,
                    website, verification_level
                )
                VALUES (
                    $1::entity_kind, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                    ST_SetSRID(ST_MakePoint($13, $14), 4326)::geography, $15, $16, $17::verification_level
                )
                RETURNING id
                """,
                ekind,
                payload.trade_name.strip(),
                payload.bilingual_name.strip() if payload.bilingual_name else None,
                (payload.about or payload.tagline or "").strip()[:1000] or None,
                cat_id,
                country,
                payload.state_region.strip() if payload.state_region else None,
                payload.city.strip(),
                payload.suburb.strip() if payload.suburb else None,
                payload.postcode.strip() if payload.postcode else None,
                payload.address_line.strip() if payload.address_line else None,
                payload.landmark.strip() if payload.landmark else None,
                float(payload.lon),
                float(payload.lat),
                phone,
                f"/#/b/{slug}",
                dir_level,
            )
            if biz_row and biz_row.get("id"):
                linked_business_id = str(biz_row["id"])
                if phone:
                    await pool.execute(
                        """
                        INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary, last_verified_at)
                        VALUES ($1::uuid, 'phone', $2, $3, $4::contact_trust, 'owner_wizard', true, CASE WHEN $5 THEN now() ELSE NULL END)
                        ON CONFLICT DO NOTHING
                        """,
                        linked_business_id,
                        phone,
                        payload.phone or phone,
                        "direct_verified" if phone_verified else "unverified",
                        phone_verified,
                    )
        if phone_verified or email_verified or linked_business_id or ver_level != "self_listed" or chosen_template != "modern_classic":
            updated = await pool.fetchrow(
                """
                UPDATE business_profiles
                SET phone_verified = $2,
                    email_verified = $3,
                    phone_verified_at = CASE WHEN $2 THEN now() ELSE phone_verified_at END,
                    email_verified_at = CASE WHEN $3 THEN now() ELSE email_verified_at END,
                    verification_level = $4,
                    business_id = COALESCE($5::uuid, business_id),
                    template_key = $6
                WHERE id = $1
                RETURNING *
                """,
                row["id"],
                phone_verified,
                email_verified,
                ver_level,
                linked_business_id,
                chosen_template,
            )
            if updated is not None:
                row = updated
    except Exception as exc:  # noqa: BLE001
        logger.debug("optional directory/verification sync skipped: %s", exc)

    remember_owner(request, response, token)
    profile = _serialize_profile(row)
    profile["phone_verified"] = bool(profile.get("phone_verified", phone_verified))
    profile["email_verified"] = bool(profile.get("email_verified", email_verified))
    return {
        "site": profile,
        "business_id": linked_business_id,
        "website_route": f"/#/b/{slug}",
        "embed_script": f'<script src="{str(request.base_url).rstrip("/")}/embed/{slug}.js" async></script>',
        "detail": "Business directory listing & hosted website published under the Genuineness Declaration.",
    }


class ListingClaimIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


@router.post("/api/v1/sites/{slug}/claim")
async def claim_listing(
    slug: str, payload: ListingClaimIn, request: Request, response: Response,
) -> dict[str, str]:
    pool = _pool_or_503(request)
    token = read_owner_token(request) or new_owner_token()
    row = await pool.fetchrow(
        """
        UPDATE business_profiles
        SET publishing_owner_digest = $3,
            claim_code_digest = NULL,
            claim_expires_at = NULL
        WHERE slug = $1 AND claim_code_digest = $2 AND claim_expires_at > now()
        RETURNING slug
        """,
        slug.lower(),
        owner_digest(payload.code),
        owner_digest(token),
    )
    if row is None:
        raise HTTPException(status_code=403, detail="This claim code is invalid, expired, or already used.")
    remember_owner(request, response, token)
    return {"slug": row["slug"], "detail": "Listing access is active in this browser."}


@router.get("/api/v1/sites/{slug}")
async def get_site(slug: str, request: Request) -> dict[str, Any]:
    pool = _pool_or_503(request)
    row = await pool.fetchrow("SELECT * FROM business_profiles WHERE slug = $1", slug.lower())
    if row is None:
        raise HTTPException(status_code=404, detail="Business website not found")

    items = await pool.fetch(
        "SELECT * FROM store_items WHERE profile_id = $1 ORDER BY created_at DESC",
        row["id"],
    )
    posts = await pool.fetch(
        """
        SELECT id, post_type, title, body, city, country, tags, price_hint, moq_hint, created_at
        FROM business_posts
        WHERE profile_id = $1
        ORDER BY created_at DESC
        LIMIT 12
        """,
        row["id"],
    )
    groups = await pool.fetch(
        """
        SELECT bg.slug, bg.name, bg.industry, bg.city, bg.country, gm.role
        FROM group_members gm
        JOIN business_groups bg ON bg.id = gm.group_id
        WHERE gm.profile_id = $1
        ORDER BY gm.joined_at DESC
        """,
        row["id"],
    )
    inquiries_count = await pool.fetchval(
        "SELECT count(*) FROM store_inquiries WHERE profile_id = $1",
        row["id"],
    )
    photos_rows = await pool.fetch(
        """
        SELECT * FROM business_photos
        WHERE profile_id = $1
        ORDER BY is_cover DESC, sort_order ASC, created_at DESC
        """,
        row["id"],
    )
    proofs_rows = await pool.fetch(
        "SELECT * FROM business_proofs WHERE profile_id = $1 ORDER BY created_at DESC",
        row["id"],
    )
    photos_list = [
        {
            **dict(ph),
            "id": str(ph["id"]),
            "profile_id": str(ph["profile_id"]),
            "created_at": ph["created_at"].isoformat() if hasattr(ph.get("created_at"), "isoformat") else ph.get("created_at"),
        }
        for ph in photos_rows
    ]
    proofs_list = [
        {
            **dict(pr),
            "id": str(pr["id"]),
            "profile_id": str(pr["profile_id"]),
            "created_at": pr["created_at"].isoformat() if hasattr(pr.get("created_at"), "isoformat") else pr.get("created_at"),
        }
        for pr in proofs_rows
    ]
    base = str(request.base_url).rstrip("/")
    return {
        "profile": _serialize_profile(row),
        "can_manage": await can_manage_site(pool, request, row),
        "items": [_serialize_item(it) for it in items],
        "photos": photos_list,
        "photo_quota": {
            "count": len(photos_list),
            "max_allowed": 50,
            "remaining": max(0, 50 - len(photos_list)),
        },
        "proofs": proofs_list,
        "posts": [
            {**dict(p), "id": str(p["id"]), "created_at": p["created_at"].isoformat()}
            for p in posts
        ],
        "groups": [dict(g) for g in groups],
        "inquiries_count": int(inquiries_count or 0),
        "embed_script": f'<script src="{base}/embed/{row["slug"]}.js" async></script>',
    }


@router.post("/api/v1/sites/{slug}/items", status_code=201)
async def add_store_item(slug: str, payload: StoreItemIn, request: Request) -> dict[str, Any]:
    _check_no_pii(payload.title, payload.description)
    pool = _pool_or_503(request)
    profile = await pool.fetchrow("SELECT id FROM business_profiles WHERE slug = $1", slug.lower())
    if profile is None:
        raise HTTPException(status_code=404, detail="Business website not found")

    row = await pool.fetchrow(
        """
        INSERT INTO store_items (
            profile_id, title, description, category, price_amount, currency, unit, moq,
            trade_mode, in_stock, image_url, gallery_urls, sku_code, delivery_time, warranty_note, highlights
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16)
        RETURNING *
        """,
        profile["id"],
        payload.title.strip(),
        payload.description.strip() if payload.description else None,
        payload.category.strip() if payload.category else None,
        payload.price_amount,
        payload.currency.upper(),
        payload.unit.strip(),
        payload.moq,
        payload.trade_mode,
        payload.in_stock,
        payload.image_url.strip() if payload.image_url else None,
        json.dumps([u.strip() for u in payload.gallery_urls if u.strip()][:5]),
        payload.sku_code.strip() if payload.sku_code else None,
        payload.delivery_time.strip() if payload.delivery_time else None,
        payload.warranty_note.strip() if payload.warranty_note else None,
        [h.strip()[:120] for h in payload.highlights if h.strip()][:6],
    )
    return {"item": _serialize_item(row), "detail": "Product or service added to online storefront."}


class InquiryStatusIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["new", "contacted", "quoted", "won"]


@router.get("/api/v1/sites/{slug}/inquiries")
async def list_inquiries(slug: str, request: Request) -> dict[str, Any]:
    pool, profile = await publishing_profile(request, slug)
    rows = await pool.fetch(
        """
        SELECT inquiry.id, inquiry.buyer_name, inquiry.buyer_contact, inquiry.quantity,
               inquiry.inquiry_type, inquiry.message, COALESCE(inquiry.status, 'new') AS status,
               inquiry.created_at, item.title AS item_title, item.price_amount AS item_price, item.currency AS item_currency
        FROM store_inquiries inquiry
        LEFT JOIN store_items item ON item.id = inquiry.item_id AND item.profile_id = inquiry.profile_id
        WHERE inquiry.profile_id = $1
        ORDER BY inquiry.created_at DESC, inquiry.id DESC
        LIMIT 50
        """,
        profile["id"],
    )
    return {
        "inquiries": [
            {
                **dict(row),
                "id": str(row["id"]),
                "item_price": float(dict(row)["item_price"]) if dict(row).get("item_price") is not None else None,
                "created_at": row["created_at"].isoformat(),
            }
            for row in rows
        ],
    }


@router.patch("/api/v1/sites/{slug}/inquiries/{inquiry_id}")
async def update_inquiry_status(slug: str, inquiry_id: str, payload: InquiryStatusIn, request: Request) -> dict[str, Any]:
    pool, profile = await publishing_profile(request, slug)
    row = await pool.fetchrow(
        """
        UPDATE store_inquiries
        SET status = $3
        WHERE id = $1::uuid AND profile_id = $2
        RETURNING id, status
        """,
        inquiry_id,
        profile["id"],
        payload.status,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Inquiry not found.")
    return {"id": str(row["id"]), "status": row["status"], "detail": f"Updated lead status to {row['status']}."}


@router.post("/api/v1/sites/{slug}/inquiries", status_code=201)
async def create_inquiry(slug: str, payload: StoreInquiryIn, request: Request) -> dict[str, Any]:
    _check_no_pii(payload.buyer_name, payload.buyer_contact, payload.message)
    pool = _pool_or_503(request)
    profile = await pool.fetchrow("SELECT id, trade_name FROM business_profiles WHERE slug = $1", slug.lower())
    if profile is None:
        raise HTTPException(status_code=404, detail="Business website not found")

    row = await pool.fetchrow(
        """
        INSERT INTO store_inquiries (profile_id, item_id, buyer_name, buyer_contact, quantity, inquiry_type, message)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING id, created_at
        """,
        profile["id"],
        payload.item_id,
        payload.buyer_name.strip(),
        payload.buyer_contact.strip(),
        payload.quantity,
        payload.inquiry_type,
        payload.message.strip(),
    )
    return {
        "id": str(row["id"]),
        "created_at": row["created_at"].isoformat(),
        "detail": f"Sent directly to {profile['trade_name']} with zero middlemen or commission.",
    }


@router.get("/embed/{slug}.js")
async def embed_widget_js(slug: str, request: Request) -> Response:
    """Lightweight vanilla JS widget for embedding Chanikya Store & Business Feed on external websites."""
    pool = _pool_or_503(request)
    row = await pool.fetchrow(
        """
        SELECT slug, trade_name, tagline, city, country, whatsapp, verification_level,
               (SELECT count(*) FROM store_items si WHERE si.profile_id = business_profiles.id) AS items
        FROM business_profiles WHERE slug = $1
        """,
        slug.lower(),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Business not found")

    base = str(request.base_url).rstrip("/")
    site_url = f"{base}/#/b/{row['slug']}"
    wa_digits = re.sub(r"[^0-9]", "", row["whatsapp"] or "")
    wa_url = f"https://wa.me/{wa_digits}" if wa_digits else ""
    meta = json.dumps(
        {
            "name": row["trade_name"],
            "tagline": row["tagline"] or f"{row['city']}, {row['country']}",
            "items": int(row["items"] or 0),
            "siteUrl": site_url,
            "waUrl": wa_url,
            "badge": row["verification_level"].replace("_", " ").title(),
        }
    )
    js = f"""(function(){{
  var d={meta};
  var box=document.createElement('div');
  box.style.cssText='font-family:Inter,system-ui,sans-serif;max-width:340px;border:1px solid #d4a333;border-radius:12px;padding:14px;background:#fff;color:#09090b;box-shadow:0 4px 16px rgba(0,0,0,0.08)';
  box.innerHTML='<div style="font-size:11px;font-weight:700;color:#b8861a;letter-spacing:.06em;text-transform:uppercase">Chanikya Verified · '+d.badge+'</div>'
    +'<div style="font-size:15px;font-weight:700;margin-top:4px">'+d.name+'</div>'
    +'<div style="font-size:12px;color:#52525b;margin-top:2px">'+d.tagline+'</div>'
    +'<div style="display:flex;gap:8px;margin-top:10px">'
    +'<a href="'+d.siteUrl+'" target="_blank" rel="noopener" style="padding:6px 12px;border-radius:8px;background:#b8861a;color:#fff;font-size:12px;font-weight:600;text-decoration:none">Visit Store ('+d.items+')</a>'
    +(d.waUrl?'<a href="'+d.waUrl+'" target="_blank" rel="noopener" style="padding:6px 12px;border-radius:8px;border:1px solid #059669;color:#059669;font-size:12px;font-weight:600;text-decoration:none">WhatsApp</a>':'')
    +'</div>';
  var cur=document.currentScript;
  if(cur&&cur.parentNode){{cur.parentNode.insertBefore(box,cur.nextSibling);}}else{{document.body.appendChild(box);}}
}})();"""
    return Response(content=js, media_type="application/javascript; charset=utf-8")
