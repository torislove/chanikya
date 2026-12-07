"""Website Studio Customizer & Chanikya Sabha Social Engagement API.

Powers:
- 1-click Live Website Studio (6 category templates, brand accent, CTA label, section toggles)
- Follow / Subscribe to Businesses & Professionals (with live follower counter)
- Subscribe to any of the 86+ Business Categories for a personalized 'For You' Sabha feed
- Like posts & 1-click Share ANY Storefront Product directly into Chanikya Sabha
"""

from __future__ import annotations

import json
import re
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from .listing_owner import publishing_profile
from .routes_business_site import _check_no_pii, _pool_or_503, _serialize_profile

router = APIRouter(tags=["sabha_studio"])

TEMPLATE_KEYS = {
    "clinic_health",
    "industrial_b2b",
    "retail_shop",
    "pro_studio",
    "trades_service",
    "modern_classic",
}


def auto_template_for(category: str, business_type: str, archetype: str = "business") -> str:
    """Choose the best-fitting category template automatically on listing creation."""
    low_cat = (category or "").lower()
    if archetype == "freelancer_pro" or business_type in {"freelancer", "professional"}:
        return "pro_studio"
    if any(k in low_cat for k in ("dent", "doctor", "clinic", "hospital", "pharma", "health", "diagnost", "ayur", "vet")):
        return "clinic_health"
    if business_type in {"manufacturer", "wholesaler_b2b", "exporter_importer"} or any(
        k in low_cat for k in ("cnc", "manufactur", "packag", "spice", "textile", "steel", "plastic", "chemical", "export", "wholesale")
    ):
        return "industrial_b2b"
    if business_type == "contractor" or any(
        k in low_cat for k in ("plumb", "electr", "solar", "logistics", "freight", "repair", "mechanic", "carpenter", "builder", "interior")
    ):
        return "trades_service"
    if business_type == "retail_b2c" or any(
        k in low_cat for k in ("kirana", "grocery", "bakery", "restaurant", "cafe", "shop", "retail", "jewel", "hardware", "apparel", "boutique")
    ):
        return "retail_shop"
    return "modern_classic"


class StudioUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    template_key: Literal[
        "clinic_health",
        "industrial_b2b",
        "retail_shop",
        "pro_studio",
        "trades_service",
        "modern_classic",
    ] | None = None
    brand_accent: Literal["gold", "emerald", "slate", "monochrome"] | None = None
    primary_cta_label: str | None = Field(default=None, max_length=60)
    tagline: str | None = Field(default=None, max_length=220)
    studio_config: dict[str, Any] | None = None


class SubscriberActionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subscriber_id: str = Field(min_length=4, max_length=80)


class CategorySubscribeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subscriber_id: str = Field(min_length=4, max_length=80)
    category_id: str = Field(min_length=2, max_length=80)
    category_name: str = Field(min_length=2, max_length=120)


class ShareProductIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    item_id: str = Field(min_length=8, max_length=64)
    commentary: str | None = Field(default=None, max_length=1200)
    post_type: Literal["b2b_trade", "b2c_offer", "company_news"] = "b2c_offer"
    shared_by_label: str | None = Field(default=None, max_length=100)
    genuineness_confirmed: bool = False


def _clean_sub_id(raw: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9_.:-]", "", raw.strip())
    if len(clean) < 4:
        raise HTTPException(status_code=422, detail="Invalid subscriber_id")
    return clean[:80]


@router.patch("/api/v1/sites/{slug}/studio")
async def update_site_studio(slug: str, payload: StudioUpdateIn, request: Request) -> dict[str, Any]:
    """Update a business website's category template, accent, CTA label, and section config live."""
    _check_no_pii(payload.primary_cta_label, payload.tagline, payload.studio_config)
    pool, _ = await publishing_profile(request, slug)
    row = await pool.fetchrow(
        """
        UPDATE business_profiles
        SET template_key = COALESCE($2, template_key),
            brand_accent = COALESCE($3, brand_accent),
            primary_cta_label = COALESCE($4, primary_cta_label),
            tagline = COALESCE($5, tagline),
            studio_config = COALESCE($6::jsonb, studio_config),
            updated_at = now()
        WHERE slug = $1
        RETURNING *
        """,
        slug.lower(),
        payload.template_key,
        payload.brand_accent,
        payload.primary_cta_label.strip() if payload.primary_cta_label else None,
        payload.tagline.strip() if payload.tagline else None,
        json.dumps(payload.studio_config) if payload.studio_config is not None else None,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Business website not found.")
    return {
        "profile": _serialize_profile(row),
        "detail": "Website Studio settings published live.",
    }


@router.post("/api/v1/sabha/follow/{slug}")
async def toggle_follow_business(slug: str, payload: SubscriberActionIn, request: Request) -> dict[str, Any]:
    """Follow or unfollow any business or professional on Chanikya Sabha."""
    sub_id = _clean_sub_id(payload.subscriber_id)
    pool = _pool_or_503(request)
    site = await pool.fetchrow("SELECT id, slug, trade_name, follower_count FROM business_profiles WHERE slug = $1", slug.lower())
    if site is None:
        raise HTTPException(status_code=404, detail="Business not found.")

    existing = await pool.fetchrow(
        "SELECT id FROM sabha_follows WHERE subscriber_id = $1 AND profile_id = $2",
        sub_id,
        site["id"],
    )
    if existing:
        await pool.execute("DELETE FROM sabha_follows WHERE id = $1", existing["id"])
        updated = await pool.fetchrow(
            "UPDATE business_profiles SET follower_count = GREATEST(0, follower_count - 1) WHERE id = $1 RETURNING follower_count",
            site["id"],
        )
        count = int(updated["follower_count"]) if updated else max(0, int(site.get("follower_count") or 0) - 1)
        return {"following": False, "slug": site["slug"], "follower_count": count}

    await pool.execute(
        "INSERT INTO sabha_follows (subscriber_id, profile_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        sub_id,
        site["id"],
    )
    updated = await pool.fetchrow(
        "UPDATE business_profiles SET follower_count = follower_count + 1 WHERE id = $1 RETURNING follower_count",
        site["id"],
    )
    count = int(updated["follower_count"]) if updated else int(site.get("follower_count") or 0) + 1
    return {
        "following": True,
        "slug": site["slug"],
        "follower_count": count,
        "detail": f"Following {site['trade_name']} on Chanikya Sabha.",
    }


@router.post("/api/v1/sabha/categories/subscribe")
async def toggle_category_subscription(payload: CategorySubscribeIn, request: Request) -> dict[str, Any]:
    """Subscribe or unsubscribe to a business category in Chanikya Sabha."""
    sub_id = _clean_sub_id(payload.subscriber_id)
    cat_id = payload.category_id.strip().lower()[:80]
    cat_name = payload.category_name.strip()[:120]
    pool = _pool_or_503(request)

    existing = await pool.fetchrow(
        "SELECT id FROM sabha_category_subscriptions WHERE subscriber_id = $1 AND category_id = $2",
        sub_id,
        cat_id,
    )
    if existing:
        await pool.execute("DELETE FROM sabha_category_subscriptions WHERE id = $1", existing["id"])
        subscribed = False
    else:
        await pool.execute(
            """
            INSERT INTO sabha_category_subscriptions (subscriber_id, category_id, category_name)
            VALUES ($1, $2, $3)
            ON CONFLICT DO NOTHING
            """,
            sub_id,
            cat_id,
            cat_name,
        )
        subscribed = True

    rows = await pool.fetch(
        "SELECT category_id, category_name FROM sabha_category_subscriptions WHERE subscriber_id = $1 ORDER BY created_at DESC",
        sub_id,
    )
    return {
        "subscribed": subscribed,
        "category_id": cat_id,
        "category_name": cat_name,
        "categories": [dict(r) for r in rows],
    }


@router.get("/api/v1/sabha/subscriptions")
async def get_sabha_subscriptions(
    request: Request,
    subscriber_id: str = Query(min_length=4, max_length=80),
) -> dict[str, Any]:
    """Return all followed businesses, subscribed categories, and liked posts for a user."""
    sub_id = _clean_sub_id(subscriber_id)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"followed_slugs": [], "categories": [], "liked_post_ids": []}

    follows = await pool.fetch(
        """
        SELECT bp.slug
        FROM sabha_follows sf
        JOIN business_profiles bp ON bp.id = sf.profile_id
        WHERE sf.subscriber_id = $1
        """,
        sub_id,
    )
    cats = await pool.fetch(
        "SELECT category_id, category_name FROM sabha_category_subscriptions WHERE subscriber_id = $1 ORDER BY created_at DESC",
        sub_id,
    )
    likes = await pool.fetch(
        "SELECT post_id FROM sabha_post_likes WHERE subscriber_id = $1",
        sub_id,
    )
    return {
        "followed_slugs": [str(r["slug"]) for r in follows],
        "categories": [dict(r) for r in cats],
        "liked_post_ids": [str(r["post_id"]) for r in likes],
    }


@router.post("/api/v1/sabha/posts/{post_id}/like")
async def toggle_like_post(post_id: str, payload: SubscriberActionIn, request: Request) -> dict[str, Any]:
    """Toggle like/appreciation on a Chanikya Sabha post."""
    sub_id = _clean_sub_id(payload.subscriber_id)
    pool = _pool_or_503(request)
    post = await pool.fetchrow("SELECT id, like_count FROM business_posts WHERE id = $1::uuid", post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Chanikya Sabha post not found.")

    existing = await pool.fetchrow(
        "SELECT id FROM sabha_post_likes WHERE subscriber_id = $1 AND post_id = $2::uuid",
        sub_id,
        post_id,
    )
    if existing:
        await pool.execute("DELETE FROM sabha_post_likes WHERE id = $1", existing["id"])
        updated = await pool.fetchrow(
            "UPDATE business_posts SET like_count = GREATEST(0, like_count - 1) WHERE id = $1::uuid RETURNING like_count",
            post_id,
        )
        return {"liked": False, "post_id": post_id, "like_count": int(updated["like_count"]) if updated else 0}

    await pool.execute(
        "INSERT INTO sabha_post_likes (subscriber_id, post_id) VALUES ($1, $2::uuid) ON CONFLICT DO NOTHING",
        sub_id,
        post_id,
    )
    updated = await pool.fetchrow(
        "UPDATE business_posts SET like_count = like_count + 1 WHERE id = $1::uuid RETURNING like_count",
        post_id,
    )
    return {
        "liked": True,
        "post_id": post_id,
        "like_count": int(updated["like_count"]) if updated else int(post.get("like_count") or 0) + 1,
    }


@router.post("/api/v1/sabha/share-product", status_code=201)
async def share_store_product_to_sabha(payload: ShareProductIn, request: Request) -> dict[str, Any]:
    """1-click share ANY store product directly into Chanikya Sabha with an embedded live product card."""
    if not payload.genuineness_confirmed:
        raise HTTPException(
            status_code=422,
            detail="Please confirm this shared product post is genuine before publishing to Chanikya Sabha.",
        )
    _check_no_pii(payload.commentary, payload.shared_by_label)
    pool, site = await publishing_profile(request, payload.profile_slug)

    item = await pool.fetchrow(
        "SELECT * FROM store_items WHERE id = $1::uuid AND profile_id = $2",
        payload.item_id,
        site["id"],
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Product or service not found in this store.")

    price_hint = (
        f"{item['currency']} {float(item['price_amount']):,.0f} / {item['unit']}"
        if item.get("price_amount") is not None
        else "Request Direct Quote"
    )
    moq_hint = f"MOQ {item['moq']} {item['unit']}" if item.get("moq") else None
    trade_post_type = "b2b_trade" if item.get("trade_mode") == "b2b" else payload.post_type
    title = f"Product Spotlight: {item['title']} — {site['trade_name']}"
    body = (
        payload.commentary.strip()
        if payload.commentary and payload.commentary.strip()
        else (
            item.get("description")
            or f"Now available directly from {site['trade_name']} in {site['city']} ({price_hint}). Order or request a direct quote with zero middlemen."
        )
    )
    tags = list(
        dict.fromkeys(
            t.lower()
            for t in [
                str(site.get("category") or "").split()[0] if site.get("category") else "",
                str(site.get("city") or ""),
                str(item.get("trade_mode") or ""),
                "product-spotlight",
            ]
            if t and len(t) >= 2
        )
    )[:8]

    row = await pool.fetchrow(
        """
        INSERT INTO business_posts (
            profile_id, post_type, title, body, city, country, tags,
            price_hint, moq_hint, photo_url, linked_item_id, category_name,
            shared_by_label, genuineness_confirmed
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::uuid,$12,$13,true)
        RETURNING *
        """,
        site["id"],
        trade_post_type,
        title[:180],
        body[:3000],
        site["city"],
        site["country"],
        tags,
        price_hint[:60],
        moq_hint[:60] if moq_hint else None,
        item.get("image_url"),
        str(item["id"]),
        site["category"],
        payload.shared_by_label.strip()[:100] if payload.shared_by_label and payload.shared_by_label.strip() else None,
    )
    return {
        "post": {
            **dict(row),
            "id": str(row["id"]),
            "linked_item_id": str(row["linked_item_id"]) if row.get("linked_item_id") else None,
            "created_at": row["created_at"].isoformat() if hasattr(row.get("created_at"), "isoformat") else None,
            "profile_slug": site["slug"],
            "trade_name": site["trade_name"],
            "linked_item": {
                "id": str(item["id"]),
                "title": item["title"],
                "price_amount": float(item["price_amount"]) if item.get("price_amount") is not None else None,
                "currency": item["currency"],
                "unit": item["unit"],
                "moq": item["moq"],
                "trade_mode": item["trade_mode"],
                "image_url": item.get("image_url"),
                "delivery_time": item.get("delivery_time"),
            },
        },
        "detail": f"Shared '{item['title']}' directly to Chanikya Sabha!",
    }
