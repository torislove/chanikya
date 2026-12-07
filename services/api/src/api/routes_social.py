"""Chanikya Sabha — Verified Business Social Network: Company News, B2B Trade/RFQs & Photo Offers."""

from __future__ import annotations

import json
import uuid
from typing import Any, Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.refusals import assert_no_identity_numbers

from .listing_owner import owner_digest, publishing_profile, read_owner_token, signed_in_account
from .routes_business_media import MEDIA_ROOT, _sanitize_image

router = APIRouter(tags=["business_social"])
REQUIRED_POST_PHOTO = File(...)
MAX_VIDEO_BYTES = 35 * 1024 * 1024  # 35 MB short product reel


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
    media_urls: list[str] = Field(default_factory=list, max_length=8)
    video_url: str | None = Field(default=None, max_length=500)
    promo_badge: str | None = Field(default=None, max_length=60)
    category_name: str | None = Field(default=None, max_length=120)
    linked_item_id: str | None = Field(default=None, max_length=64)
    genuineness_confirmed: bool = False


@router.get("/api/v1/feed/publishing-profiles")
async def publishing_profiles(request: Request) -> dict[str, Any]:
    token = read_owner_token(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"sites": []}
    acc = await signed_in_account(pool, request)
    if token is None and acc is None:
        return {"sites": []}
    if acc is None:
        rows = await pool.fetch(
            """
            SELECT slug, trade_name, city FROM business_profiles
            WHERE publishing_owner_digest = $1
            ORDER BY trade_name, slug
            """,
            owner_digest(token),
        )
    else:
        digest = owner_digest(token) if token else None
        rows = await pool.fetch(
            """
            SELECT slug, trade_name, city FROM business_profiles
            WHERE ($1::text IS NOT NULL AND publishing_owner_digest = $1)
               OR ($2::text = 'phone' AND phone_verified = true AND phone = $3)
               OR ($2::text = 'email' AND email_verified = true AND lower(email) = lower($3))
            ORDER BY trade_name, slug
            """,
            digest,
            acc["channel"],
            acc["contact_target"],
        )
    return {"sites": [{"slug": r["slug"], "trade_name": r["trade_name"], "city": r["city"]} for r in rows]}


@router.post("/api/v1/feed/upload-photo", status_code=201)
async def upload_sabha_photo(
    request: Request,
    profile_slug: str = Form(min_length=3, max_length=49),
    file: UploadFile = REQUIRED_POST_PHOTO,
) -> dict[str, str]:
    """Upload a sanitized photo for a Chanikya Sabha product spotlight or company update."""
    await publishing_profile(request, profile_slug)
    raw = await file.read()
    clean_bytes, ext, _ = _sanitize_image(raw)
    folder = (MEDIA_ROOT / "sabha").resolve()
    folder.mkdir(parents=True, exist_ok=True)
    fname = f"{uuid.uuid4().hex}{ext}"
    (folder / fname).write_bytes(clean_bytes)
    return {"photo_url": f"/media/sabha/{fname}"}


@router.post("/api/v1/feed/upload-video", status_code=201)
async def upload_sabha_video(
    request: Request,
    profile_slug: str = Form(min_length=3, max_length=49),
    file: UploadFile = REQUIRED_POST_PHOTO,
) -> dict[str, str]:
    """Upload a short business/product video reel (MP4 or WEBM, max 35 MB)."""
    await publishing_profile(request, profile_slug)
    raw = await file.read()
    if len(raw) > MAX_VIDEO_BYTES:
        raise HTTPException(status_code=413, detail="Video exceeds 35 MB limit.")
    ct = (file.content_type or "").lower()
    fname_low = (file.filename or "").lower()
    if ct == "video/webm" or fname_low.endswith(".webm"):
        ext = ".webm"
    elif ct in {"video/mp4", "video/quicktime"} or fname_low.endswith((".mp4", ".mov")):
        ext = ".mp4"
    else:
        raise HTTPException(status_code=422, detail="Upload an MP4 or WEBM video file.")
    folder = (MEDIA_ROOT / "sabha" / "videos").resolve()
    folder.mkdir(parents=True, exist_ok=True)
    fname = f"{uuid.uuid4().hex}{ext}"
    (folder / fname).write_bytes(raw)
    return {"video_url": f"/media/sabha/videos/{fname}"}


@router.get("/api/v1/feed")
async def list_feed(
    request: Request,
    post_id: uuid.UUID | None = None,
    post_type: str | None = Query(default=None, pattern="^(company_news|b2b_trade|b2c_offer)$"),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    category: str | None = Query(default=None, max_length=120),
    mode: str = Query(default="all", pattern="^(all|for_you|products|videos|promotions|circle)$"),
    circle_id: str | None = Query(default=None, max_length=64),
    subscriber_id: str | None = Query(default=None, max_length=80),
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=30, ge=1, le=60),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "posts": []}
    cc = country.upper() if country else None
    sub_id = subscriber_id.strip()[:80] if subscriber_id and subscriber_id.strip() else None
    rows = await pool.fetch(
        """
        SELECT post.id, post.post_type, post.title, post.body, post.city, post.country,
               post.tags, post.price_hint, post.moq_hint, post.photo_url, post.video_url,
               post.media_urls, post.promo_badge, post.linked_item_id,
               COALESCE(post.category_name, bp.category) AS category_name,
               post.shared_by_label, post.like_count, post.share_count, post.created_at,
               bp.slug AS profile_slug, bp.trade_name, bp.business_type, bp.category,
               bp.verification_level, bp.phone_verified, bp.email_verified, bp.logo_url,
               bp.follower_count, bp.whatsapp, bp.phone, bp.external_website,
               si.title AS item_title, si.price_amount AS item_price, si.currency AS item_currency,
               si.unit AS item_unit, si.moq AS item_moq, si.trade_mode AS item_trade_mode,
               si.image_url AS item_image_url, si.delivery_time AS item_delivery_time
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        LEFT JOIN store_items si ON si.id = post.linked_item_id
        WHERE ($1::text IS NULL OR post.post_type = $1)
          AND ($2::text IS NULL OR post.country = $2)
          AND ($3::text IS NULL OR COALESCE(post.city, bp.city) ILIKE '%' || $3 || '%')
          AND ($4::text IS NULL OR post.title ILIKE '%' || $4 || '%'
               OR post.body ILIKE '%' || $4 || '%'
               OR bp.trade_name ILIKE '%' || $4 || '%'
               OR COALESCE(post.category_name, bp.category) ILIKE '%' || $4 || '%'
               OR array_to_string(post.tags, ' ') ILIKE '%' || $4 || '%')
          AND ($5::text IS NULL OR COALESCE(post.category_name, bp.category) ILIKE '%' || $5 || '%'
               OR array_to_string(post.tags, ' ') ILIKE '%' || $5 || '%')
          AND ($6::text <> 'products' OR post.linked_item_id IS NOT NULL)
          AND ($6::text <> 'videos' OR post.video_url IS NOT NULL)
          AND ($6::text <> 'promotions' OR post.promo_badge IS NOT NULL OR post.post_type = 'b2c_offer')
          AND ($6::text <> 'circle' OR $10::text IS NULL OR EXISTS (
               SELECT 1 FROM circle_members cm WHERE cm.circle_id = $10::uuid AND cm.profile_id = bp.id
          ))
          AND ($6::text <> 'for_you' OR $7::text IS NULL OR (
               EXISTS (SELECT 1 FROM sabha_follows sf WHERE sf.subscriber_id = $7 AND sf.profile_id = bp.id)
               OR EXISTS (
                   SELECT 1 FROM sabha_category_subscriptions sc
                   WHERE sc.subscriber_id = $7
                     AND (COALESCE(post.category_name, bp.category) ILIKE '%' || sc.category_name || '%'
                          OR sc.category_name ILIKE '%' || COALESCE(post.category_name, bp.category) || '%')
               )
          ))
          AND ($9::uuid IS NULL OR post.id = $9)
        ORDER BY post.created_at DESC
        LIMIT $8
        """,
        post_type,
        cc,
        city,
        q,
        category,
        mode,
        sub_id,
        limit,
        post_id,
        circle_id or None,
    )
    posts = []
    for r in rows:
        d = dict(r)
        linked_item = None
        if d.get("linked_item_id") and d.get("item_title"):
            linked_item = {
                "id": str(d["linked_item_id"]),
                "title": d["item_title"],
                "price_amount": float(d["item_price"]) if d.get("item_price") is not None else None,
                "currency": d.get("item_currency") or "INR",
                "unit": d.get("item_unit") or "unit",
                "moq": int(d.get("item_moq") or 1),
                "trade_mode": d.get("item_trade_mode") or "both",
                "image_url": d.get("item_image_url"),
                "delivery_time": d.get("item_delivery_time"),
            }
        for k in ("item_title", "item_price", "item_currency", "item_unit", "item_moq", "item_trade_mode", "item_image_url", "item_delivery_time"):
            d.pop(k, None)
        if isinstance(d.get("media_urls"), str):
            try:
                d["media_urls"] = json.loads(d["media_urls"])
            except Exception:  # noqa: BLE001
                d["media_urls"] = []
        d["id"] = str(d["id"])
        d["linked_item_id"] = str(d["linked_item_id"]) if d.get("linked_item_id") else None
        d["linked_item"] = linked_item
        d["created_at"] = d["created_at"].isoformat() if hasattr(d.get("created_at"), "isoformat") else d.get("created_at")
        posts.append(d)
    return {"total": len(posts), "posts": posts}


@router.post("/api/v1/feed", status_code=201)
async def create_post(payload: BusinessPostIn, request: Request) -> dict[str, Any]:
    if not payload.genuineness_confirmed:
        raise HTTPException(
            status_code=422,
            detail="You must confirm this post contains genuine, accurate business information.",
        )

    for text in (payload.title, payload.body, payload.price_hint, payload.moq_hint, payload.promo_badge):
        if text:
            try:
                assert_no_identity_numbers(text)
            except ValueError:
                raise HTTPException(
                    status_code=422,
                    detail="post contains a refused personal identity or bank number",
                ) from None

    pool, profile = await publishing_profile(request, payload.profile_slug)

    clean_tags = [t.strip().lower()[:30] for t in payload.tags if t.strip()][:8]
    clean_media = [u.strip()[:500] for u in payload.media_urls if u and u.strip()][:8]
    photo_url = payload.photo_url.strip()[:500] if payload.photo_url and payload.photo_url.strip() else (clean_media[0] if clean_media else None)
    video_url = payload.video_url.strip()[:500] if payload.video_url and payload.video_url.strip() else None
    promo_badge = payload.promo_badge.strip()[:60] if payload.promo_badge and payload.promo_badge.strip() else None
    cat_name = payload.category_name.strip()[:120] if payload.category_name and payload.category_name.strip() else profile.get("category")
    row = await pool.fetchrow(
        """
        INSERT INTO business_posts (
            profile_id, post_type, title, body, city, country, tags,
            price_hint, moq_hint, photo_url, media_urls, video_url, promo_badge,
            category_name, linked_item_id, genuineness_confirmed
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15::uuid,true)
        RETURNING id, post_type, title, body, city, country, tags, price_hint, moq_hint,
                  photo_url, media_urls, video_url, promo_badge, category_name, linked_item_id, like_count, created_at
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
        json.dumps(clean_media),
        video_url,
        promo_badge,
        cat_name,
        payload.linked_item_id or None,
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


class SabhaCommentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    profile_slug: str = Field(min_length=3, max_length=49)
    body: str = Field(min_length=1, max_length=1500)
    parent_id: uuid.UUID | None = None


def _comment_json(row: Any) -> dict[str, Any]:
    return {
        **dict(row),
        "id": str(row["id"]),
        "parent_id": str(row["parent_id"]) if row["parent_id"] else None,
        "created_at": row["created_at"].isoformat(),
    }


@router.get("/api/v1/feed/{post_id}/comments")
async def list_post_comments(post_id: uuid.UUID, request: Request) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    rows = await pool.fetch(
        """
        WITH roots AS (
            SELECT * FROM sabha_comments
            WHERE post_id = $1 AND parent_id IS NULL
            ORDER BY created_at DESC, id DESC LIMIT 20
        ), recent_comments AS (
            SELECT * FROM roots
            UNION ALL
            SELECT reply.* FROM roots root
            CROSS JOIN LATERAL (
                SELECT * FROM sabha_comments
                WHERE post_id = $1 AND parent_id = root.id
                ORDER BY created_at DESC, id DESC LIMIT 10
            ) reply
        )
        SELECT c.id, c.parent_id, c.body, c.created_at, bp.slug AS profile_slug, bp.trade_name
        FROM recent_comments c
        JOIN business_profiles bp ON bp.id = c.profile_id
        ORDER BY c.created_at DESC, c.id DESC
        """,
        post_id,
    )
    return {"comments": [_comment_json(row) for row in rows]}


@router.post("/api/v1/feed/{post_id}/comments", status_code=201)
async def add_post_comment(post_id: uuid.UUID, payload: SabhaCommentIn, request: Request) -> dict[str, Any]:
    pool, profile = await publishing_profile(request, payload.profile_slug)
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=422, detail="Enter a comment.")
    try:
        assert_no_identity_numbers(body)
    except ValueError:
        raise HTTPException(status_code=422, detail="Comment contains a refused personal identity or bank number.") from None

    row = await pool.fetchrow(
        """
        INSERT INTO sabha_comments (post_id, profile_id, parent_id, body)
        SELECT post.id, $2, $3, $4
        FROM business_posts post
        WHERE post.id = $1 AND ($3::uuid IS NULL OR EXISTS (
            SELECT 1 FROM sabha_comments parent
            WHERE parent.id = $3 AND parent.post_id = post.id AND parent.parent_id IS NULL
        ))
        RETURNING id, parent_id, body, created_at
        """,
        post_id, profile["id"], payload.parent_id, body,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="The post or top-level comment is unavailable.")
    return {"comment": _comment_json({**dict(row), "profile_slug": profile["slug"], "trade_name": profile["trade_name"]})}
