"""Chanikya Vārtā (वार्ता) — Verified Business Newsroom, SEO Meta Tags & 30-Day Press Releases."""

from __future__ import annotations

import html
import json
import os
import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.refusals import assert_no_identity_numbers

from .listing_owner import publishing_profile

router = APIRouter(tags=["varta_news"])

VARTA_FEE_INR = 199
VARTA_FEE_PAISE = 19900
VARTA_EXPIRY_DAYS = 30


class VartaCheckoutIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    article_kind: Literal["news", "event", "press_release", "product_launch"] = "news"
    payment_channel: Literal["upi_qr", "razorpay", "stripe", "card", "sandbox_upi"] = "upi_qr"
    payment_reference: str | None = Field(default=None, max_length=120)
    event_date: str | None = Field(default=None, max_length=60)
    event_venue: str | None = Field(default=None, max_length=160)


class VartaPublishIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    varta_order_id: str = Field(min_length=8, max_length=64)
    title: str = Field(min_length=3, max_length=180)
    subtitle: str | None = Field(default=None, max_length=240)
    body: str = Field(min_length=10, max_length=8000)
    article_kind: Literal["news", "event", "press_release", "product_launch"] = "news"
    city: str | None = Field(default=None, max_length=80)
    cover_image_url: str | None = Field(default=None, max_length=500)
    photo_url: str | None = Field(default=None, max_length=500)
    media_urls: list[str] = Field(default_factory=list, max_length=5)
    summary_bullets: list[str] = Field(default_factory=list, max_length=5)
    author_name: str | None = Field(default=None, max_length=120)
    cta_label: str | None = Field(default=None, max_length=80)
    external_url: str | None = Field(default=None, max_length=500)
    event_date: str | None = Field(default=None, max_length=60)
    event_venue: str | None = Field(default=None, max_length=160)
    article_slug: str | None = Field(default=None, max_length=120)
    seo_title: str | None = Field(default=None, max_length=120)
    seo_description: str | None = Field(default=None, max_length=260)
    seo_keywords: list[str] = Field(default_factory=list, max_length=12)
    og_image_url: str | None = Field(default=None, max_length=500)
    canonical_url: str | None = Field(default=None, max_length=500)
    tags: list[str] = Field(default_factory=list, max_length=10)
    genuineness_confirmed: bool = False


class VartaRenewIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    varta_order_id: str = Field(min_length=8, max_length=64)


def _slugify_article(title: str, custom_slug: str | None) -> str:
    base = (custom_slug or title or "varta-article").lower().strip()
    clean = re.sub(r"[^a-z0-9]+", "-", base).strip("-")[:72] or "varta-article"
    return f"{clean}-{uuid.uuid4().hex[:6]}"


def _decode_json_list(val: Any) -> list[str]:
    if isinstance(val, list):
        return [str(x) for x in val]
    if isinstance(val, str):
        try:
            parsed = json.loads(val)
            return [str(x) for x in parsed] if isinstance(parsed, list) else []
        except Exception:  # noqa: BLE001
            return []
    return []


def _serialize_article(row: Any) -> dict[str, Any]:
    d = dict(row)
    d["id"] = str(d["id"])
    d["media_urls"] = _decode_json_list(d.get("media_urls"))[:5]
    d["summary_bullets"] = _decode_json_list(d.get("summary_bullets"))[:5]
    d["tags"] = list(d.get("tags") or [])
    d["seo_keywords"] = list(d.get("seo_keywords") or [])
    now = datetime.now(UTC)
    exp = d.get("expires_at")
    days_left: int | None = None
    expired = False
    if isinstance(exp, datetime):
        exp_utc = exp if exp.tzinfo else exp.replace(tzinfo=UTC)
        delta = (exp_utc - now).total_seconds()
        expired = delta <= 0
        days_left = max(0, int((delta + 86399) // 86400)) if not expired else 0
        d["expires_at"] = exp_utc.isoformat()
    if hasattr(d.get("created_at"), "isoformat"):
        d["created_at"] = d["created_at"].isoformat()
    d["days_left"] = days_left
    d["expired"] = expired
    d["cover_image_url"] = d.get("cover_image_url") or d.get("photo_url") or (d["media_urls"][0] if d["media_urls"] else None)
    d["photo_url"] = d["cover_image_url"]
    d["meta_tags"] = {
        "title": d.get("seo_title") or d.get("title"),
        "description": d.get("seo_description") or (d.get("subtitle") or str(d.get("body") or "")[:155]),
        "keywords": d["seo_keywords"] or d["tags"],
        "og_image": d.get("og_image_url") or d["cover_image_url"],
        "canonical_url": d.get("canonical_url"),
        "slug": d.get("article_slug") or d["id"],
    }
    return d


@router.get("/api/v1/varta/pricing")
async def varta_pricing() -> dict[str, Any]:
    return {
        "brand": "Chanikya Vārtā",
        "sanskrit": "वार्ता",
        "meaning": "Verified Business News, Events & Press Releases",
        "fee_inr": VARTA_FEE_INR,
        "amount_paise": VARTA_FEE_PAISE,
        "currency": "INR",
        "expiry_days": VARTA_EXPIRY_DAYS,
        "max_gallery_photos": 5,
        "sabha_free": True,
        "gateway_live": bool(os.environ.get("RAZORPAY_KEY_ID") or os.environ.get("STRIPE_SECRET_KEY")),
    }


@router.post("/api/v1/varta/checkout", status_code=201)
async def varta_checkout(payload: VartaCheckoutIn, request: Request) -> dict[str, Any]:
    """Create & confirm an INR 199 Chanikya Vārtā news/event pass (active for 30 days)."""
    for field in (payload.payment_reference, payload.event_date, payload.event_venue):
        if field:
            try:
                assert_no_identity_numbers(field)
            except ValueError:
                raise HTTPException(status_code=422, detail="Refused personal identity/bank number in order field.") from None

    pool, profile = await publishing_profile(request, payload.profile_slug)
    ref = (payload.payment_reference or "").strip() or f"VARTA-{uuid.uuid4().hex[:10].upper()}"
    row = await pool.fetchrow(
        """
        INSERT INTO varta_news_orders (
            profile_id, article_kind, amount_paise, currency, payment_channel,
            payment_reference, payment_status, event_date, event_venue
        )
        VALUES ($1, $2, $3, 'INR', $4, $5, 'paid', $6, $7)
        RETURNING id, profile_id, article_kind, amount_paise, currency, payment_channel,
                  payment_reference, payment_status, event_date, event_venue, paid_at
        """,
        profile["id"],
        payload.article_kind,
        VARTA_FEE_PAISE,
        payload.payment_channel,
        ref,
        payload.event_date.strip() if payload.event_date else None,
        payload.event_venue.strip() if payload.event_venue else None,
    )
    return {
        "order_id": str(row["id"]),
        "status": row["payment_status"],
        "amount_inr": VARTA_FEE_INR,
        "expiry_days": VARTA_EXPIRY_DAYS,
        "currency": row["currency"],
        "payment_reference": row["payment_reference"],
        "article_kind": row["article_kind"],
        "detail": "INR 199 Chanikya Vārtā pass activated — your published article will stay live for 30 days (1 month).",
    }


@router.post("/api/v1/varta/publish", status_code=201)
async def varta_publish(payload: VartaPublishIn, request: Request, background_tasks: BackgroundTasks) -> dict[str, Any]:
    """Publish a full Chanikya Vārtā article with Cover + 5 Gallery Photos, SEO Meta Tags, and 30-day expiry."""
    if not payload.genuineness_confirmed:
        raise HTTPException(status_code=422, detail="Confirm article accuracy before publishing in Chanikya Vārtā.")

    for field in (
        payload.title,
        payload.subtitle,
        payload.body,
        payload.seo_title,
        payload.seo_description,
        payload.author_name,
        payload.event_venue,
    ):
        if field:
            try:
                assert_no_identity_numbers(field)
            except ValueError:
                raise HTTPException(status_code=422, detail="Refused personal identity/bank number in news article.") from None

    pool, profile = await publishing_profile(request, payload.profile_slug)
    order_row = await pool.fetchrow(
        "SELECT id, payment_status, post_id FROM varta_news_orders WHERE id = $1::uuid AND profile_id = $2",
        payload.varta_order_id.strip(),
        profile["id"],
    )
    if order_row is None or order_row["payment_status"] != "paid" or order_row["post_id"] is not None:
        raise HTTPException(status_code=402, detail="Valid unused ₹199 Chanikya Vārtā order receipt required.")

    gallery = [u.strip()[:500] for u in payload.media_urls if u and u.strip()][:5]
    cover = (
        (payload.cover_image_url or "").strip()[:500]
        or (payload.photo_url or "").strip()[:500]
        or (gallery[0] if gallery else None)
    )
    bullets = [b.strip()[:220] for b in payload.summary_bullets if b and b.strip()][:5]
    keywords = list(dict.fromkeys(k.strip().lower()[:40] for k in payload.seo_keywords if k and k.strip()))[:12]
    tags = list(dict.fromkeys(t.strip().lower()[:30] for t in payload.tags if t and t.strip()))[:10]
    slug = _slugify_article(payload.title, payload.article_slug)
    ext_url = payload.external_url.strip()[:500] if payload.external_url and payload.external_url.strip().startswith(("http://", "https://")) else None
    canon = payload.canonical_url.strip()[:500] if payload.canonical_url and payload.canonical_url.strip().startswith(("http://", "https://")) else None
    seo_title = (payload.seo_title or payload.title).strip()[:120]
    seo_desc = (payload.seo_description or payload.subtitle or payload.body[:155]).strip()[:260]
    og_img = (payload.og_image_url or "").strip()[:500] or cover
    read_mins = max(1, min(20, (len(payload.body.split()) + 149) // 150))
    expires_at = datetime.now(UTC) + timedelta(days=VARTA_EXPIRY_DAYS)

    row = await pool.fetchrow(
        """
        INSERT INTO business_posts (
            profile_id, post_type, title, subtitle, body, city, country, tags,
            photo_url, cover_image_url, media_urls, summary_bullets, author_name,
            reading_time_min, cta_label, external_url, category_name,
            article_slug, seo_title, seo_description, seo_keywords, og_image_url, canonical_url,
            promo_badge, genuineness_confirmed, is_varta_paid, varta_order_id,
            article_kind, event_date, event_venue, expires_at
        )
        VALUES (
            $1, 'company_news', $2, $3, $4, $5, $6, $7,
            $8, $9, $10::jsonb, $11::jsonb, $12,
            $13, $14, $15, $16,
            $17, $18, $19, $20, $21, $22,
            'Vārtā Verified', true, true, $23::uuid,
            $24, $25, $26, $27
        )
        RETURNING id, post_type, title, subtitle, body, city, country, tags,
                  photo_url, cover_image_url, media_urls, summary_bullets, author_name,
                  reading_time_min, cta_label, external_url, category_name,
                  article_slug, seo_title, seo_description, seo_keywords, og_image_url, canonical_url,
                  promo_badge, like_count, is_varta_paid, article_kind, event_date, event_venue,
                  expires_at, created_at
        """,
        profile["id"],
        payload.title.strip(),
        payload.subtitle.strip() if payload.subtitle else None,
        payload.body.strip(),
        payload.city.strip() if payload.city else profile["city"],
        profile["country"],
        tags or keywords[:8],
        cover,
        cover,
        json.dumps(gallery),
        json.dumps(bullets),
        payload.author_name.strip() if payload.author_name else profile["trade_name"],
        read_mins,
        payload.cta_label.strip() if payload.cta_label else None,
        ext_url,
        profile["category"],
        slug,
        seo_title,
        seo_desc,
        keywords,
        og_img,
        canon,
        str(order_row["id"]),
        payload.article_kind,
        payload.event_date.strip() if payload.event_date else None,
        payload.event_venue.strip() if payload.event_venue else None,
        expires_at,
    )
    await pool.execute(
        "UPDATE varta_news_orders SET post_id = $2 WHERE id = $1::uuid",
        str(order_row["id"]),
        row["id"],
    )
    article = _serialize_article({**dict(row), "profile_slug": profile["slug"], "trade_name": profile["trade_name"], "verification_level": "self_listed"})
    from .routes_varta_seo import _public_base, ping_search_and_syndication

    base = _public_base(request)
    background_tasks.add_task(ping_search_and_syndication, article, base)
    return {
        "post": article,
        "article": article,
        "varta_paid": True,
        "expiry_days": VARTA_EXPIRY_DAYS,
        "expires_at": article.get("expires_at"),
        "permalink": f"{base}/varta/{article['meta_tags']['slug']}",
        "detail": f"Published in Chanikya Vārtā! Article stays live & featured for {VARTA_EXPIRY_DAYS} days (1 month).",
    }


@router.get("/api/v1/varta/feed")
async def list_varta_feed(
    request: Request,
    country: str | None = Query(default=None, min_length=2, max_length=2),
    q: str | None = Query(default=None, max_length=120),
    include_expired: bool = Query(default=False),
    profile_slug: str | None = Query(default=None, max_length=49),
    limit: int = Query(default=24, ge=1, le=60),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "articles": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT post.id, post.post_type, post.title, post.subtitle, post.body, post.city, post.country,
               post.tags, post.photo_url, post.cover_image_url, post.media_urls, post.summary_bullets,
               post.author_name, post.reading_time_min, post.cta_label, post.external_url,
               post.article_slug, post.seo_title, post.seo_description, post.seo_keywords,
               post.og_image_url, post.canonical_url, post.promo_badge, post.article_kind,
               post.event_date, post.event_venue, post.is_varta_paid, post.expires_at,
               post.renewed_count, post.like_count, post.created_at,
               post.source_platform, post.embed_url, post.video_url,
               COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name, bp.verification_level, bp.logo_url
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type = 'company_news'
          AND ($4::boolean = true OR post.expires_at IS NULL OR post.expires_at > now())
          AND ($1::text IS NULL OR post.country = $1)
          AND ($5::text IS NULL OR bp.slug = $5)
          AND ($2::text IS NULL OR post.title ILIKE '%' || $2 || '%'
               OR COALESCE(post.subtitle, '') ILIKE '%' || $2 || '%'
               OR post.body ILIKE '%' || $2 || '%'
               OR bp.trade_name ILIKE '%' || $2 || '%')
        ORDER BY post.is_varta_paid DESC, post.created_at DESC
        LIMIT $3
        """,
        cc,
        q,
        limit,
        include_expired,
        profile_slug.lower() if profile_slug else None,
    )
    articles = [_serialize_article(r) for r in rows]
    return {"total": len(articles), "articles": articles}


@router.get("/api/v1/varta/article/{slug_or_id}")
async def get_varta_article(slug_or_id: str, request: Request) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        SELECT post.*, COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name, bp.verification_level, bp.logo_url,
               bp.phone, bp.whatsapp, bp.external_website
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type = 'company_news'
          AND (post.article_slug = $1 OR post.id::text = $1)
        LIMIT 1
        """,
        slug_or_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Vārtā article not found.")
    return {"article": _serialize_article(row)}


@router.post("/api/v1/varta/article/{post_id}/renew")
async def renew_varta_article(post_id: str, payload: VartaRenewIn, request: Request) -> dict[str, Any]:
    """Extend a Vārtā article cleanly for another 30 days using a new ₹199 order."""
    pool, profile = await publishing_profile(request, payload.profile_slug)
    order_row = await pool.fetchrow(
        "SELECT id, payment_status, post_id FROM varta_news_orders WHERE id = $1::uuid AND profile_id = $2",
        payload.varta_order_id.strip(),
        profile["id"],
    )
    if order_row is None or order_row["payment_status"] != "paid" or order_row["post_id"] is not None:
        raise HTTPException(status_code=402, detail="Valid ₹199 renewal pass required.")
    new_exp = datetime.now(UTC) + timedelta(days=VARTA_EXPIRY_DAYS)
    row = await pool.fetchrow(
        """
        UPDATE business_posts
        SET expires_at = GREATEST(COALESCE(expires_at, now()), now()) + interval '30 days',
            renewed_count = COALESCE(renewed_count, 0) + 1
        WHERE id = $1::uuid AND profile_id = $2 AND post_type = 'company_news'
        RETURNING id, expires_at, renewed_count
        """,
        post_id,
        profile["id"],
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Article not found for renewal.")
    await pool.execute("UPDATE varta_news_orders SET post_id = $2 WHERE id = $1::uuid", str(order_row["id"]), row["id"])
    return {
        "ok": True,
        "expires_at": row["expires_at"].isoformat() if hasattr(row["expires_at"], "isoformat") else new_exp.isoformat(),
        "renewed_count": int(row["renewed_count"] or 1),
        "detail": f"Extended cleanly for another {VARTA_EXPIRY_DAYS} days (1 month)!",
    }


@router.get("/v1/share/varta/{slug_or_id}", response_class=HTMLResponse)
async def varta_share_opengraph(slug_or_id: str, request: Request) -> HTMLResponse:
    """OpenGraph & SEO Meta-Tags HTML landing page for social & search engine crawlers."""
    data = await get_varta_article(slug_or_id, request)
    art = data["article"]
    meta = art["meta_tags"]
    title = html.escape(str(meta.get("title") or art["title"]))
    desc = html.escape(str(meta.get("description") or ""))
    keywords = html.escape(", ".join(meta.get("keywords") or []))
    img = html.escape(str(meta.get("og_image") or ""))
    app_url = html.escape(f"/#/varta?article={meta['slug']}")
    doc = (
        f"<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        f"<title>{title} — Chanikya Vārtā</title>"
        f"<meta name='description' content='{desc}'>"
        f"<meta name='keywords' content='{keywords}'>"
        f"<meta property='og:type' content='article'>"
        f"<meta property='og:title' content='{title}'>"
        f"<meta property='og:description' content='{desc}'>"
        + (f"<meta property='og:image' content='{img}'>" if img else "")
        + f"<meta http-equiv='refresh' content='0;url={app_url}'>"
        f"</head><body><p>Opening <a href='{app_url}'>{title}</a>…</p></body></html>"
    )
    return HTMLResponse(content=doc)
