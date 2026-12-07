"""City & Industry Business Community Groups: Join, Member Directory & B2B Sourcing Threads."""

from __future__ import annotations

import re
from typing import Any, Literal

import asyncpg
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country
from shared_schemas.refusals import assert_no_identity_numbers

router = APIRouter(tags=["business_groups"])


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")[:58]
    if len(slug) < 3:
        raise HTTPException(status_code=422, detail="Group name must contain at least 3 letters or numbers.")
    return slug


def _check_no_pii(*values: str | None) -> None:
    for text in values:
        if not text:
            continue
        try:
            assert_no_identity_numbers(text)
        except ValueError:
            raise HTTPException(
                status_code=422,
                detail="text contains a refused personal identity or bank number",
            ) from None


class GroupIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=3, max_length=140)
    industry: str = Field(min_length=2, max_length=80)
    city: str = Field(min_length=2, max_length=80)
    country: str = Field(min_length=2, max_length=2)
    description: str = Field(min_length=10, max_length=1200)
    founder_profile_slug: str = Field(min_length=3, max_length=49)


class GroupJoinIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)


class GroupThreadIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_slug: str = Field(min_length=3, max_length=49)
    thread_type: Literal["sourcing_rfq", "announcement", "referral", "discussion"] = "sourcing_rfq"
    title: str = Field(min_length=3, max_length=180)
    body: str = Field(min_length=10, max_length=3000)


@router.get("/api/v1/groups")
async def list_groups(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    industry: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=30, ge=1, le=60),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "groups": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT bg.id, bg.slug, bg.name, bg.industry, bg.city, bg.country, bg.description, bg.created_at,
               (SELECT count(*) FROM group_members gm WHERE gm.group_id = bg.id) AS member_count,
               (SELECT count(*) FROM group_threads gt WHERE gt.group_id = bg.id) AS thread_count
        FROM business_groups bg
        WHERE ($1::text IS NULL OR bg.name ILIKE '%' || $1 || '%'
               OR bg.industry ILIKE '%' || $1 || '%'
               OR bg.city ILIKE '%' || $1 || '%'
               OR bg.description ILIKE '%' || $1 || '%')
          AND ($2::text IS NULL OR bg.country = $2)
          AND ($3::text IS NULL OR bg.city ILIKE '%' || $3 || '%')
          AND ($4::text IS NULL OR bg.industry ILIKE '%' || $4 || '%')
        ORDER BY member_count DESC, bg.created_at DESC
        LIMIT $5
        """,
        q,
        cc,
        city,
        industry,
        limit,
    )
    groups = [
        {**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()}
        for r in rows
    ]
    return {"total": len(groups), "groups": groups}


@router.post("/api/v1/groups", status_code=201)
async def create_group(payload: GroupIn, request: Request) -> dict[str, Any]:
    _check_no_pii(payload.name, payload.industry, payload.description)
    country = normalize_country(payload.country)
    if country is None:
        raise HTTPException(status_code=422, detail="country must be a 2-letter ISO code")

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    founder = await pool.fetchrow(
        "SELECT id, slug FROM business_profiles WHERE slug = $1",
        payload.founder_profile_slug.lower(),
    )
    if founder is None:
        raise HTTPException(status_code=404, detail="Founder business profile not found.")

    slug = _slugify(payload.name)
    try:
        row = await pool.fetchrow(
            """
            INSERT INTO business_groups (slug, name, industry, city, country, description, created_by_profile_id)
            VALUES ($1,$2,$3,$4,$5,$6,$7)
            RETURNING id, slug, name, industry, city, country, description, created_at
            """,
            slug,
            payload.name.strip(),
            payload.industry.strip(),
            payload.city.strip(),
            country,
            payload.description.strip(),
            founder["id"],
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="A business group with a similar name already exists.") from None

    await pool.execute(
        "INSERT INTO group_members (group_id, profile_id, role) VALUES ($1, $2, 'founder') ON CONFLICT DO NOTHING",
        row["id"],
        founder["id"],
    )
    return {
        "group": {**dict(row), "id": str(row["id"]), "created_at": row["created_at"].isoformat()},
        "detail": "Business community group created.",
    }


@router.get("/api/v1/groups/{slug}")
async def get_group(slug: str, request: Request) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    group = await pool.fetchrow("SELECT * FROM business_groups WHERE slug = $1", slug.lower())
    if group is None:
        raise HTTPException(status_code=404, detail="Business group not found")

    members = await pool.fetch(
        """
        SELECT bp.slug, bp.trade_name, bp.business_type, bp.category, bp.city, bp.country,
               bp.verification_level, bp.whatsapp, gm.role, gm.joined_at
        FROM group_members gm
        JOIN business_profiles bp ON bp.id = gm.profile_id
        WHERE gm.group_id = $1
        ORDER BY (gm.role = 'founder') DESC, gm.joined_at DESC
        """,
        group["id"],
    )
    threads = await pool.fetch(
        """
        SELECT gt.id, gt.thread_type, gt.title, gt.body, gt.created_at,
               bp.slug AS profile_slug, bp.trade_name, bp.city, bp.country, bp.whatsapp, bp.verification_level
        FROM group_threads gt
        JOIN business_profiles bp ON bp.id = gt.profile_id
        WHERE gt.group_id = $1
        ORDER BY gt.created_at DESC
        LIMIT 30
        """,
        group["id"],
    )
    return {
        "group": {
            **dict(group),
            "id": str(group["id"]),
            "created_by_profile_id": str(group["created_by_profile_id"]) if group["created_by_profile_id"] else None,
            "created_at": group["created_at"].isoformat(),
        },
        "members": [{**dict(m), "joined_at": m["joined_at"].isoformat()} for m in members],
        "threads": [{**dict(t), "id": str(t["id"]), "created_at": t["created_at"].isoformat()} for t in threads],
    }


@router.post("/api/v1/groups/{slug}/join", status_code=201)
async def join_group(slug: str, payload: GroupJoinIn, request: Request) -> dict[str, str]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    group = await pool.fetchrow("SELECT id, name FROM business_groups WHERE slug = $1", slug.lower())
    if group is None:
        raise HTTPException(status_code=404, detail="Business group not found")

    profile = await pool.fetchrow("SELECT id, trade_name FROM business_profiles WHERE slug = $1", payload.profile_slug.lower())
    if profile is None:
        raise HTTPException(status_code=404, detail="Business profile not found")

    await pool.execute(
        "INSERT INTO group_members (group_id, profile_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING",
        group["id"],
        profile["id"],
    )
    return {"state": "joined", "detail": f"{profile['trade_name']} joined {group['name']}."}


@router.post("/api/v1/groups/{slug}/threads", status_code=201)
async def create_thread(slug: str, payload: GroupThreadIn, request: Request) -> dict[str, Any]:
    _check_no_pii(payload.title, payload.body)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    group = await pool.fetchrow("SELECT id FROM business_groups WHERE slug = $1", slug.lower())
    if group is None:
        raise HTTPException(status_code=404, detail="Business group not found")

    profile = await pool.fetchrow(
        "SELECT id, slug, trade_name FROM business_profiles WHERE slug = $1",
        payload.profile_slug.lower(),
    )
    if profile is None:
        raise HTTPException(status_code=404, detail="Business profile not found")

    await pool.execute(
        "INSERT INTO group_members (group_id, profile_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING",
        group["id"],
        profile["id"],
    )
    row = await pool.fetchrow(
        """
        INSERT INTO group_threads (group_id, profile_id, thread_type, title, body)
        VALUES ($1,$2,$3,$4,$5)
        RETURNING id, thread_type, title, body, created_at
        """,
        group["id"],
        profile["id"],
        payload.thread_type,
        payload.title.strip(),
        payload.body.strip(),
    )
    return {
        "thread": {
            **dict(row),
            "id": str(row["id"]),
            "created_at": row["created_at"].isoformat(),
            "profile_slug": profile["slug"],
            "trade_name": profile["trade_name"],
        },
        "detail": "Posted to business community group.",
    }
