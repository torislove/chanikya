"""Chanikya Sabha — Verified Business Social Network: Company News, B2B Trade/RFQs & Photo Offers."""

from __future__ import annotations

import uuid
from typing import Any, Literal

from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.refusals import assert_no_identity_numbers

from .routes_business_media import MEDIA_ROOT, _sanitize_image

router = APIRouter(tags=["business_social"])
REQUIRED_POST_PHOTO = File(...)


class BusinessPostIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    post_type: Literal["company_news", "b2b_trade", "b2c_offer"]
    title: str = Field(min_length=3, max_length=180)
    body: str = Field(min_length=10, max_length=3000)
    city: str | None = Field(default=None, max_length=80)
    tags: list[str] = Field(default_factory=list, max_length=8)
    price_hint: str | None = Field(default=None, max_length=60)
    moq_hint: str | None = Field(default=None, max_length=60)
    photo_url: str | None = Field(default=None, max_length=500)
    genuineness_confirmed: bool = False


@router.post("/api/v1/feed/upload-photo", status_code=201)
async def upload_sabha_photo(file: UploadFile = REQUIRED_POST_PHOTO) -> dict[str, str]:
    """Upload a sanitized photo for a Chanikya Sabha product spotlight or company update."""
    raw = await file.read()
    clean_bytes, ext, _ = _sanitize_image(raw)
    folder = (MEDIA_ROOT / "sabha").resolve()
    folder.mkdir(parents=True, exist_ok=True)
    fname = f"{uuid.uuid4().hex}{ext}"
    (folder / fname).write_bytes(clean_bytes)
    return {"photo_url": f"/media/sabha/{fname}"}


@router.get("/api/v1/feed")
async def list_feed(
    request: Request,
    post_type: str | None = Query(default=None, pattern="^(company_news|b2b_trade|b2c_offer)$"),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=30, ge=1, le=60),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "posts": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT post.id, post.post_type, post.title, post.body, post.city, post.country,
               post.tags, post.price_hint, post.moq_hint, post.photo_url, post.created_at,
               bp.slug AS profile_slug, bp.trade_name, bp.business_type, bp.category,
               bp.verification_level, bp.phone_verified, bp.email_verified, bp.logo_url,
               bp.whatsapp, bp.phone, bp.external_website
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE ($1::text IS NULL OR post.post_type = $1)
          AND ($2::text IS NULL OR post.country = $2)
          AND ($3::text IS NULL OR COALESCE(post.city, bp.city) ILIKE '%' || $3 || '%')
          AND ($4::text IS NULL OR post.title ILIKE '%' || $4 || '%'
               OR post.body ILIKE '%' || $4 || '%'
               OR bp.trade_name ILIKE '%' || $4 || '%'
               OR array_to_string(post.tags, ' ') ILIKE '%' || $4 || '%')
        ORDER BY post.created_at DESC
        LIMIT $5
        """,
        post_type,
        cc,
        city,
        q,
        limit,
    )
    posts = [
        {**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()}
        for r in rows
    ]
    return {"total": len(posts), "posts": posts}


@router.post("/api/v1/feed", status_code=201)
async def create_post(payload: BusinessPostIn, request: Request) -> dict[str, Any]:
    if not payload.genuineness_confirmed:
        raise HTTPException(
            status_code=422,
            detail="You must confirm this post contains genuine, accurate business information.",
        )

    for text in (payload.title, payload.body, payload.price_hint, payload.moq_hint):
        if text:
            try:
                assert_no_identity_numbers(text)
            except ValueError:
                raise HTTPException(
                    status_code=422,
                    detail="post contains a refused personal identity or bank number",
                ) from None

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    profile = await pool.fetchrow(
        "SELECT id, slug, trade_name, city, country FROM business_profiles WHERE slug = $1",
        payload.profile_slug.lower(),
    )
    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="Business profile not found. Create your free business website first to post.",
        )

    clean_tags = [t.strip().lower()[:30] for t in payload.tags if t.strip()][:8]
    photo_url = payload.photo_url.strip()[:500] if payload.photo_url and payload.photo_url.strip() else None
    row = await pool.fetchrow(
        """
        INSERT INTO business_posts (
            profile_id, post_type, title, body, city, country, tags,
            price_hint, moq_hint, photo_url, genuineness_confirmed
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)
        RETURNING id, post_type, title, body, city, country, tags, price_hint, moq_hint, photo_url, created_at
        """,
        profile["id"],
        payload.post_type,
        payload.title.strip(),
        payload.body.strip(),
        payload.city.strip() if payload.city else profile["city"],
        profile["country"],
        clean_tags,
        payload.price_hint.strip() if payload.price_hint else None,
        payload.moq_hint.strip() if payload.moq_hint else None,
        photo_url,
    )
    return {
        "post": {
            **dict(row),
            "id": str(row["id"]),
            "created_at": row["created_at"].isoformat(),
            "profile_slug": profile["slug"],
            "trade_name": profile["trade_name"],
        },
        "detail": "Published to Chanikya Sabha (Verified Business Social Network).",
    }
