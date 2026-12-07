"""Chanikya Circles (Mandala Network) & Instagram-Style Business Stories API."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from .listing_owner import publishing_profile
from .routes_business_site import _check_no_pii, _pool_or_503

router = APIRouter(tags=["circles_stories"])


class CircleCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subscriber_id: str = Field(min_length=4, max_length=80)
    name: str = Field(min_length=2, max_length=60)
    circle_kind: Literal["suppliers", "buyers", "peers", "advisors", "custom"] = "custom"
    description: str | None = Field(default=None, max_length=240)


class CircleMemberIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subscriber_id: str = Field(min_length=4, max_length=80)
    profile_slug: str = Field(min_length=3, max_length=49)
    note: str | None = Field(default=None, max_length=160)


class StoryCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    story_kind: Literal["promo", "product", "video", "update"] = "promo"
    headline: str = Field(min_length=2, max_length=120)
    caption: str | None = Field(default=None, max_length=400)
    media_url: str | None = Field(default=None, max_length=500)
    video_url: str | None = Field(default=None, max_length=500)


@router.get("/api/v1/circles")
async def list_circles(
    request: Request,
    subscriber_id: str = Query(min_length=4, max_length=80),
) -> dict[str, Any]:
    """List user's Chanikya Circles along with added Businesses & Professionals."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"circles": []}

    sub_id = subscriber_id.strip()[:80]
    rows = await pool.fetch(
        """
        SELECT c.id, c.name, c.circle_kind, c.description, c.created_at
        FROM chanikya_circles c
        WHERE c.subscriber_id = $1
        ORDER BY c.created_at ASC
        """,
        sub_id,
    )
    circles: list[dict[str, Any]] = []
    for r in rows:
        members = await pool.fetch(
            """
            SELECT bp.slug, bp.trade_name, bp.category, bp.city, bp.country,
                   bp.entity_archetype, bp.logo_url, bp.whatsapp, bp.phone,
                   bp.phone_verified, bp.verification_level, cm.note, cm.added_at
            FROM circle_members cm
            JOIN business_profiles bp ON bp.id = cm.profile_id
            WHERE cm.circle_id = $1
            ORDER BY cm.added_at DESC
            """,
            r["id"],
        )
        circles.append({
            "id": str(r["id"]),
            "name": r["name"],
            "circle_kind": r["circle_kind"],
            "description": r.get("description"),
            "member_count": len(members),
            "members": [
                {
                    **dict(m),
                    "added_at": m["added_at"].isoformat() if hasattr(m.get("added_at"), "isoformat") else None,
                }
                for m in members
            ],
        })
    return {"circles": circles}


@router.post("/api/v1/circles", status_code=201)
async def create_circle(payload: CircleCreateIn, request: Request) -> dict[str, Any]:
    """Create a named Chanikya Circle to organize trusted Businesses & Professionals."""
    _check_no_pii(payload.name, payload.description)
    pool = _pool_or_503(request)
    sub_id = payload.subscriber_id.strip()[:80]
    row = await pool.fetchrow(
        """
        INSERT INTO chanikya_circles (subscriber_id, name, circle_kind, description)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (subscriber_id, name) DO UPDATE
        SET circle_kind = EXCLUDED.circle_kind,
            description = COALESCE(EXCLUDED.description, chanikya_circles.description)
        RETURNING id, name, circle_kind, description, created_at
        """,
        sub_id,
        payload.name.strip(),
        payload.circle_kind,
        payload.description.strip() if payload.description else None,
    )
    return {
        "circle": {
            "id": str(row["id"]),
            "name": row["name"],
            "circle_kind": row["circle_kind"],
            "description": row.get("description"),
            "member_count": 0,
            "members": [],
        },
        "detail": f"Created Circle '{row['name']}'.",
    }


@router.post("/api/v1/circles/{circle_id}/members", status_code=201)
async def add_circle_member(circle_id: str, payload: CircleMemberIn, request: Request) -> dict[str, Any]:
    """Add any Business or Professional into a Chanikya Circle."""
    _check_no_pii(payload.note)
    pool = _pool_or_503(request)
    circle = await pool.fetchrow(
        "SELECT id, name FROM chanikya_circles WHERE id = $1::uuid AND subscriber_id = $2",
        circle_id,
        payload.subscriber_id.strip()[:80],
    )
    if circle is None:
        raise HTTPException(status_code=404, detail="Circle not found.")

    site = await pool.fetchrow(
        "SELECT id, slug, trade_name FROM business_profiles WHERE slug = $1",
        payload.profile_slug.lower(),
    )
    if site is None:
        raise HTTPException(status_code=404, detail="Business or professional profile not found.")

    await pool.execute(
        """
        INSERT INTO circle_members (circle_id, profile_id, note)
        VALUES ($1::uuid, $2, $3)
        ON CONFLICT (circle_id, profile_id) DO UPDATE SET note = EXCLUDED.note
        """,
        circle_id,
        site["id"],
        payload.note.strip() if payload.note else None,
    )
    return {
        "added": True,
        "circle_name": circle["name"],
        "profile_slug": site["slug"],
        "detail": f"Added {site['trade_name']} to '{circle['name']}'!",
    }


@router.delete("/api/v1/circles/{circle_id}/members/{slug}")
async def remove_circle_member(
    circle_id: str,
    slug: str,
    request: Request,
    subscriber_id: str = Query(min_length=4, max_length=80),
) -> dict[str, Any]:
    pool = _pool_or_503(request)
    await pool.execute(
        """
        DELETE FROM circle_members cm
        USING chanikya_circles c, business_profiles bp
        WHERE cm.circle_id = c.id
          AND cm.profile_id = bp.id
          AND c.id = $1::uuid
          AND c.subscriber_id = $2
          AND bp.slug = $3
        """,
        circle_id,
        subscriber_id.strip()[:80],
        slug.lower(),
    )
    return {"removed": True}


@router.get("/api/v1/stories")
async def list_stories(request: Request) -> dict[str, Any]:
    """List active Instagram-style Business Stories, Promos & Video Spotlights."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"stories": []}
    rows = await pool.fetch(
        """
        SELECT s.id, s.story_kind, s.headline, s.caption, s.media_url, s.video_url,
               s.cta_route, s.expires_at, s.created_at,
               bp.slug AS profile_slug, bp.trade_name, bp.city, bp.country, bp.category,
               bp.logo_url, bp.whatsapp, bp.phone_verified
        FROM business_stories s
        JOIN business_profiles bp ON bp.id = s.profile_id
        WHERE s.expires_at > now()
        ORDER BY s.created_at DESC
        LIMIT 24
        """
    )
    return {
        "stories": [
            {
                **dict(r),
                "id": str(r["id"]),
                "expires_at": r["expires_at"].isoformat(),
                "created_at": r["created_at"].isoformat(),
            }
            for r in rows
        ]
    }


@router.post("/api/v1/stories", status_code=201)
async def create_story(payload: StoryCreateIn, request: Request) -> dict[str, Any]:
    """Publish a gold-ring Business Story / Promo spotlight (requires listing owner)."""
    _check_no_pii(payload.headline, payload.caption)
    pool, site = await publishing_profile(request, payload.profile_slug)
    row = await pool.fetchrow(
        """
        INSERT INTO business_stories (profile_id, story_kind, headline, caption, media_url, video_url, cta_route)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
        """,
        site["id"],
        payload.story_kind,
        payload.headline.strip(),
        payload.caption.strip() if payload.caption else None,
        payload.media_url.strip()[:500] if payload.media_url else None,
        payload.video_url.strip()[:500] if payload.video_url else None,
        f"/b/{site['slug']}",
    )
    return {
        "story": {
            **dict(row),
            "id": str(row["id"]),
            "profile_id": str(row["profile_id"]),
            "profile_slug": site["slug"],
            "trade_name": site["trade_name"],
            "expires_at": row["expires_at"].isoformat(),
            "created_at": row["created_at"].isoformat(),
        },
        "detail": "Published live to Business Stories!",
    }
