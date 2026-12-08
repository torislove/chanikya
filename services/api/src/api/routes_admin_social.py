"""Executive Admin Social Studio API: LinkedIn, YouTube, Facebook & Instagram -> Varta + Sabha."""

from __future__ import annotations

import json
import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country

from .routes_admin_ops import _require_admin_op, record_admin_audit
from .routes_business_site import _check_no_pii
from .routes_sabha_seo import ping_sabha_post_and_syndication
from .routes_varta_seo import _public_base, ping_search_and_syndication
from .social_syndicator import (
    detect_social_platform,
    fetch_youtube_atom_entries,
    inspect_social_url,
    resolve_youtube_feed_url,
)

router = APIRouter(tags=["admin_social_studio"])


class SocialChannelCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    platform: Literal["youtube", "linkedin", "facebook", "instagram", "x"]
    channel_label: str = Field(min_length=2, max_length=120)
    handle_or_url: str = Field(min_length=2, max_length=300)
    rss_feed_url: str | None = Field(default=None, max_length=400)
    default_country: str = Field(default="IN", min_length=2, max_length=2)
    default_city: str = Field(default="Hyderabad", min_length=2, max_length=80)
    auto_publish_varta: bool = True
    auto_publish_sabha: bool = True


class SocialInspectIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(min_length=8, max_length=500)


class SocialPublishIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    external_post_url: str = Field(min_length=8, max_length=500)
    platform: Literal["youtube", "linkedin", "facebook", "instagram", "x"] | None = None
    title: str = Field(min_length=4, max_length=160)
    body: str = Field(min_length=12, max_length=4000)
    country: str = Field(default="IN", min_length=2, max_length=2)
    city: str = Field(default="Hyderabad", min_length=2, max_length=80)
    category_name: str = Field(default="Business News & Media", min_length=2, max_length=100)
    thumbnail_url: str | None = Field(default=None, max_length=500)
    author_name: str | None = Field(default=None, max_length=100)
    publish_to_varta: bool = True
    publish_to_sabha: bool = True
    sabha_post_type: Literal["b2c_offer", "b2b_trade"] = "b2c_offer"
    tags: list[str] = Field(default_factory=list, max_length=8)


async def _publisher_profile(pool: Any) -> dict[str, Any]:
    row = await pool.fetchrow(
        "SELECT id, slug, trade_name, country, city, category FROM business_profiles WHERE slug = 'chanikya-official'"
    )
    if row is None:
        row = await pool.fetchrow(
            "SELECT id, slug, trade_name, country, city, category FROM business_profiles ORDER BY created_at ASC LIMIT 1"
        )
    if row is None:
        raise HTTPException(status_code=400, detail="Create or seed at least one verified publisher profile first.")
    return dict(row)


def _article_slug(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:55] or "update"
    return f"{base}-{uuid.uuid4().hex[:6]}"


async def _publish_dual_rows(
    pool: Any,
    publisher: dict[str, Any],
    *,
    platform: str,
    title: str,
    body: str,
    country: str,
    city: str,
    category_name: str,
    external_url: str,
    embed_url: str | None,
    thumb_url: str | None,
    author_name: str,
    publish_varta: bool,
    publish_sabha: bool,
    sabha_post_type: str,
    tags: list[str],
    background_tasks: BackgroundTasks,
    base_url: str,
) -> dict[str, Any]:
    clean_tags = list(dict.fromkeys([platform, *(t.strip().lower()[:30] for t in tags if t.strip())]))[:8]
    gallery = [thumb_url] if thumb_url else []
    created_varta_id: str | None = None
    created_sabha_id: str | None = None
    slug: str | None = None

    if publish_varta:
        slug = _article_slug(title)
        expires_at = datetime.now(UTC) + timedelta(days=90)
        v_row = await pool.fetchrow(
            """
            INSERT INTO business_posts (
                profile_id, post_type, title, body, city, country, tags,
                photo_url, cover_image_url, media_urls, author_name, reading_time_min,
                cta_label, external_url, category_name, article_slug, seo_title, seo_description,
                og_image_url, promo_badge, genuineness_confirmed, is_varta_paid, article_kind,
                source_platform, embed_url, video_url, expires_at
            ) VALUES (
                $1, 'company_news', $2, $3, $4, $5, $6,
                $7, $7, $8::jsonb, $9, 2,
                $10, $11, $12, $13, $14, $15,
                $7, $16, true, true, 'news',
                $17, $18, $18, $19
            )
            RETURNING id, title, body, city, country, article_slug, cover_image_url, photo_url,
                      created_at, author_name, category_name
            """,
            publisher["id"],
            title,
            body,
            city,
            country,
            clean_tags,
            thumb_url,
            json.dumps(gallery),
            author_name,
            f"Watch / View on {platform.title()}",
            external_url,
            category_name,
            slug,
            title[:120],
            body[:240],
            f"{platform.upper()} · Vārtā",
            platform,
            embed_url,
            expires_at,
        )
        created_varta_id = str(v_row["id"])
        background_tasks.add_task(
            ping_search_and_syndication,
            {"id": created_varta_id, "title": title, "meta_tags": {"slug": slug}},
            base_url,
        )

    if publish_sabha:
        s_row = await pool.fetchrow(
            """
            INSERT INTO business_posts (
                profile_id, post_type, title, body, city, country, tags,
                photo_url, media_urls, promo_badge, external_url, category_name,
                genuineness_confirmed, source_platform, embed_url, video_url
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                $8, $9::jsonb, $10, $11, $12,
                true, $13, $14, $14
            )
            RETURNING id, title, city, country, created_at
            """,
            publisher["id"],
            sabha_post_type,
            title,
            body,
            city,
            country,
            clean_tags,
            thumb_url,
            json.dumps(gallery),
            f"{platform.upper()} Live",
            external_url,
            category_name,
            platform,
            embed_url,
        )
        created_sabha_id = str(s_row["id"])
        background_tasks.add_task(ping_sabha_post_and_syndication, {"id": created_sabha_id, "title": title}, base_url)

    return {
        "varta_post_id": created_varta_id,
        "varta_slug": slug,
        "sabha_post_id": created_sabha_id,
    }


@router.get("/api/v1/admin/social/channels")
async def admin_list_social_channels(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"channels": []}
    rows = await pool.fetch("SELECT * FROM social_channels ORDER BY created_at DESC")
    return {
        "channels": [
            {
                **dict(r),
                "id": str(r["id"]),
                "created_at": r["created_at"].isoformat(),
                "last_synced_at": r["last_synced_at"].isoformat() if r.get("last_synced_at") else None,
            }
            for r in rows
        ]
    }


@router.post("/api/v1/admin/social/channels", status_code=201)
async def admin_add_social_channel(payload: SocialChannelCreateIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    _check_no_pii(payload.channel_label, payload.handle_or_url)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    rss = resolve_youtube_feed_url(payload.handle_or_url, payload.rss_feed_url) if payload.platform == "youtube" else None
    row = await pool.fetchrow(
        """
        INSERT INTO social_channels (
            platform, channel_label, handle_or_url, rss_feed_url,
            default_country, default_city, auto_publish_varta, auto_publish_sabha
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
        """,
        payload.platform,
        payload.channel_label.strip(),
        payload.handle_or_url.strip(),
        rss,
        normalize_country(payload.default_country) or "IN",
        payload.default_city.strip(),
        payload.auto_publish_varta,
        payload.auto_publish_sabha,
    )
    await record_admin_audit(pool, admin["email"], "add_social_channel", "social_channel", str(row["id"]), {"platform": payload.platform})
    return {"channel": {**dict(row), "id": str(row["id"]), "created_at": row["created_at"].isoformat()}}


@router.delete("/api/v1/admin/social/channels/{channel_id}")
async def admin_delete_social_channel(channel_id: str, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    await pool.execute("DELETE FROM social_channels WHERE id = $1::uuid", channel_id)
    await record_admin_audit(pool, admin["email"], "delete_social_channel", "social_channel", channel_id)
    return {"deleted": True}


@router.post("/api/v1/admin/social/inspect")
async def admin_inspect_social_post(payload: SocialInspectIn, request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    try:
        return await inspect_social_url(payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None


@router.post("/api/v1/admin/social/publish", status_code=201)
async def admin_publish_social_to_varta_and_sabha(
    payload: SocialPublishIn,
    request: Request,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Simultaneously publish LinkedIn/YouTube/Facebook/Instagram video or post into Varta & Sabha."""
    admin = _require_admin_op(request)
    _check_no_pii(payload.title, payload.body, payload.author_name)
    if not payload.publish_to_varta and not payload.publish_to_sabha:
        raise HTTPException(status_code=422, detail="Select at least one destination: Vārtā News or Sabha Feed.")

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    try:
        detected = detect_social_platform(payload.external_post_url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    platform = payload.platform or str(detected["platform"])
    embed_url = detected["embed_url"]
    thumb = payload.thumbnail_url.strip() if payload.thumbnail_url else detected.get("fallback_image")
    publisher = await _publisher_profile(pool)
    cc = normalize_country(payload.country) or "IN"
    base_url = _public_base(request)

    result = await _publish_dual_rows(
        pool,
        publisher,
        platform=platform,
        title=payload.title.strip(),
        body=payload.body.strip(),
        country=cc,
        city=payload.city.strip(),
        category_name=payload.category_name.strip(),
        external_url=payload.external_post_url.strip(),
        embed_url=embed_url,
        thumb_url=thumb,
        author_name=(payload.author_name or publisher["trade_name"]).strip(),
        publish_varta=payload.publish_to_varta,
        publish_sabha=payload.publish_to_sabha,
        sabha_post_type=payload.sabha_post_type,
        tags=payload.tags,
        background_tasks=background_tasks,
        base_url=base_url,
    )
    await record_admin_audit(pool, admin["email"], "social_dual_publish", "social_post", result["varta_post_id"] or result["sabha_post_id"], {"platform": platform, **result})
    return {
        "ok": True,
        "platform": platform,
        "embed_url": embed_url,
        **result,
        "detail": "Published simultaneously to Vārtā & location-aware Sabha!",
    }


@router.post("/api/v1/admin/social/sync-youtube")
async def admin_sync_youtube_channels(request: Request, background_tasks: BackgroundTasks) -> dict[str, Any]:
    """Poll saved YouTube Atom XML feeds and publish new videos cleanly to Varta & Sabha."""
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"published": 0}
    channels = await pool.fetch("SELECT * FROM social_channels WHERE platform = 'youtube' AND is_active = true AND rss_feed_url IS NOT NULL")
    publisher = await _publisher_profile(pool)
    base_url = _public_base(request)
    published_count = 0

    for ch in channels:
        entries = await fetch_youtube_atom_entries(ch["rss_feed_url"], limit=3)
        for ent in entries:
            exists = await pool.fetchval(
                "SELECT 1 FROM business_posts WHERE external_url = $1 LIMIT 1",
                ent["external_url"],
            )
            if exists:
                continue
            await _publish_dual_rows(
                pool,
                publisher,
                platform="youtube",
                title=ent["title"],
                body=ent["summary"] or f"Official video update from {ch['channel_label']}: {ent['title']}",
                country=ch["default_country"],
                city=ch["default_city"],
                category_name="Business News & Media",
                external_url=ent["external_url"],
                embed_url=ent["embed_url"],
                thumb_url=ent["thumbnail_url"],
                author_name=ent["author_name"],
                publish_varta=ch["auto_publish_varta"],
                publish_sabha=ch["auto_publish_sabha"],
                sabha_post_type="b2c_offer",
                tags=["youtube", "video"],
                background_tasks=background_tasks,
                base_url=base_url,
            )
            published_count += 1
        await pool.execute("UPDATE social_channels SET last_synced_at = now() WHERE id = $1", ch["id"])

    await record_admin_audit(pool, admin["email"], "sync_youtube_feeds", "social_channel", None, {"published": published_count})
    return {"published": published_count}
