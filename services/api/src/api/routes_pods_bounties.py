"""Sabha Peer Micro-Pods (5-15), Live Help Signal & Open Bounties API."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country

from .showcase import refusal_in_text

router = APIRouter(tags=["pods_and_bounties"])


class SignalIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    help_signal: Literal["none", "need_backup", "can_help", "available_sprint"]
    help_topic: str | None = Field(default=None, max_length=160)


class PodJoinIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    handle: str = Field(min_length=3, max_length=40, pattern=r"^[a-z0-9][a-z0-9_-]{2,39}$")


class BountyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=4, max_length=160)
    org_name: str = Field(min_length=2, max_length=120)
    country: str = Field(default="IN", min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=80)
    bounty_type: Literal["sprint", "vendor_rfp", "audit", "prototype"] = "sprint"
    required_skills: list[str] = Field(default_factory=list, max_length=12)
    budget_band: str | None = Field(default=None, max_length=80)
    summary: str = Field(min_length=15, max_length=2000)
    contact_handle: str | None = Field(default=None, max_length=40)


class BountyApplyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    applicant_handle: str = Field(min_length=3, max_length=40, pattern=r"^[a-z0-9][a-z0-9_-]{2,39}$")
    pitch: str = Field(min_length=10, max_length=2000)


@router.patch("/showcase/{handle}/signal")
async def update_help_signal(handle: str, payload: SignalIn, request: Request) -> dict[str, Any]:
    """Toggle Need Backup / Can Help / Available for Sprint on a creator profile."""
    refused = refusal_in_text(payload.help_topic)
    if refused:
        raise HTTPException(status_code=422, detail=f"text contains {refused}: never collected or stored")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    topic = payload.help_topic.strip() if payload.help_topic else None
    row = await pool.fetchrow(
        """
        UPDATE showcase_profiles
        SET help_signal = $2,
            help_topic = CASE WHEN $2 = 'none' THEN NULL ELSE $3 END,
            last_active_at = now(),
            updated_at = now()
        WHERE handle = $1
        RETURNING handle, help_signal, help_topic
        """,
        handle.lower(),
        payload.help_signal,
        topic,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")
    return dict(row)


@router.get("/api/v1/pods")
async def list_pods(request: Request, handle: str | None = Query(default=None, max_length=40)) -> dict[str, Any]:
    """Return active 5-15 person Sabha Micro-Pods with live peer signals."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"pods": []}
    pod_rows = await pool.fetch(
        """
        SELECT sp.id, sp.slug, sp.name, sp.craft_focus, sp.timezone_band, sp.max_members,
               (SELECT count(*) FROM sabha_pod_members m WHERE m.pod_id = sp.id) AS member_count,
               ($1::text IS NOT NULL AND EXISTS (
                   SELECT 1 FROM sabha_pod_members m WHERE m.pod_id = sp.id AND m.handle = $1
               )) AS joined
        FROM sabha_pods sp
        ORDER BY member_count DESC, sp.created_at ASC
        """,
        handle.lower() if handle else None,
    )
    pods: list[dict[str, Any]] = []
    for pod in pod_rows:
        peers = await pool.fetch(
            """
            SELECT m.handle, m.role,
                   COALESCE(p.display_name, m.handle) AS display_name,
                   COALESCE(p.help_signal, 'none') AS help_signal,
                   p.help_topic, p.city, p.country
            FROM sabha_pod_members m
            LEFT JOIN showcase_profiles p ON p.handle = m.handle
            WHERE m.pod_id = $1
            ORDER BY (COALESCE(p.help_signal, 'none') <> 'none') DESC, m.joined_at ASC
            LIMIT 15
            """,
            pod["id"],
        )
        pods.append(
            {
                "id": str(pod["id"]),
                "slug": pod["slug"],
                "name": pod["name"],
                "craft_focus": pod["craft_focus"],
                "timezone_band": pod["timezone_band"],
                "max_members": int(pod["max_members"]),
                "member_count": int(pod["member_count"]),
                "joined": bool(pod["joined"]),
                "peers": [dict(peer) for peer in peers],
            }
        )
    return {"pods": pods}


@router.post("/api/v1/pods/{slug}/join", status_code=201)
async def join_pod(slug: str, payload: PodJoinIn, request: Request) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    pod = await pool.fetchrow(
        "SELECT id, slug, name, max_members FROM sabha_pods WHERE slug = $1", slug.lower()
    )
    if pod is None:
        raise HTTPException(status_code=404, detail="pod not found")
    count = int(await pool.fetchval("SELECT count(*) FROM sabha_pod_members WHERE pod_id = $1", pod["id"]) or 0)
    if count >= int(pod["max_members"]):
        raise HTTPException(status_code=409, detail="pod is full (max 15 peers for tight accountability)")
    await pool.execute(
        "INSERT INTO sabha_pod_members (pod_id, handle, role) VALUES ($1, $2, 'peer') ON CONFLICT DO NOTHING",
        pod["id"],
        payload.handle.lower(),
    )
    return {"slug": pod["slug"], "name": pod["name"], "handle": payload.handle.lower(), "state": "joined"}


@router.get("/api/v1/bounties")
async def list_bounties(
    request: Request,
    skill: str | None = Query(default=None, max_length=60),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    limit: int = Query(default=24, ge=1, le=50),
) -> dict[str, Any]:
    """List open startup & enterprise bounties with skill-matched creator counts."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"bounties": []}
    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT ob.id, ob.title, ob.org_name, ob.country, ob.city, ob.bounty_type,
               ob.required_skills, ob.budget_band, ob.summary, ob.contact_handle,
               ob.status, ob.placement, ob.created_at,
               (SELECT count(*) FROM bounty_applications ba WHERE ba.bounty_id = ob.id) AS application_count
        FROM open_bounties ob
        WHERE ob.status = 'open'
          AND ($1::text IS NULL OR ob.country = $1)
          AND ($2::text IS NULL OR array_to_string(ob.required_skills, ' ') ILIKE '%' || $2 || '%'
               OR ob.title ILIKE '%' || $2 || '%' OR ob.summary ILIKE '%' || $2 || '%')
        ORDER BY ob.created_at DESC
        LIMIT $3
        """,
        cc,
        skill,
        limit,
    )
    bounties: list[dict[str, Any]] = []
    for row in rows:
        matched_pros = await pool.fetch(
            """
            SELECT handle, display_name, verification_level::text, help_signal
            FROM showcase_profiles
            WHERE is_published AND skills && $1::text[]
            ORDER BY (help_signal IN ('available_sprint', 'can_help')) DESC, upvotes DESC
            LIMIT 4
            """,
            row["required_skills"],
        )
        bounties.append(
            {
                **dict(row),
                "id": str(row["id"]),
                "created_at": row["created_at"].isoformat() if row["created_at"] else None,
                "matched_pros": [dict(p) for p in matched_pros],
            }
        )
    return {"bounties": bounties}


@router.post("/api/v1/bounties", status_code=201)
async def create_bounty(payload: BountyIn, request: Request) -> dict[str, Any]:
    country = normalize_country(payload.country)
    if country is None:
        raise HTTPException(status_code=422, detail="country must be an ISO 3166-1 alpha-2 code")
    refused = refusal_in_text(payload.title, payload.org_name, payload.budget_band, payload.summary)
    if refused:
        raise HTTPException(status_code=422, detail=f"text contains {refused}: never collected or stored")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        INSERT INTO open_bounties
            (title, org_name, country, city, bounty_type, required_skills, budget_band, summary, contact_handle)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, title, placement, status, created_at
        """,
        payload.title.strip(),
        payload.org_name.strip(),
        country,
        payload.city.strip() if payload.city else None,
        payload.bounty_type,
        [s.strip()[:40] for s in payload.required_skills if s.strip()][:12],
        payload.budget_band.strip() if payload.budget_band else None,
        payload.summary.strip(),
        payload.contact_handle.lower() if payload.contact_handle else None,
    )
    return {
        "id": str(row["id"]),
        "title": row["title"],
        "placement": row["placement"],
        "status": row["status"],
        "created_at": row["created_at"].isoformat(),
    }


@router.post("/api/v1/bounties/{bounty_id}/apply", status_code=201)
async def apply_bounty(bounty_id: str, payload: BountyApplyIn, request: Request) -> dict[str, Any]:
    refused = refusal_in_text(payload.pitch)
    if refused:
        raise HTTPException(status_code=422, detail=f"text contains {refused}: never collected or stored")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow("SELECT id FROM open_bounties WHERE id = $1::uuid", bounty_id)
    if row is None:
        raise HTTPException(status_code=404, detail="bounty not found")
    app_id = await pool.fetchval(
        """
        INSERT INTO bounty_applications (bounty_id, applicant_handle, pitch)
        VALUES ($1::uuid, $2, $3)
        RETURNING id
        """,
        bounty_id,
        payload.applicant_handle.lower(),
        payload.pitch.strip(),
    )
    return {"id": str(app_id), "state": "received", "detail": "Direct pitch sent with 0% commission."}
