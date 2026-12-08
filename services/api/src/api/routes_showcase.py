"""Verified Showcase routes: create a profile, add links, claim a domain, upload proof.

Ranking stays organic: `placement` is written as 'organic' and the schema refuses
anything else. Verification level is never accepted from the client.
"""

from __future__ import annotations

import io
import secrets
from pathlib import Path
from typing import Any, Literal

import asyncpg
from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country
from shared_schemas.phones import normalize_phone

from .showcase import (
    ALLOWED_IMAGE_TYPES,
    MAX_UPLOAD_BYTES,
    ShowcaseError,
    clean_domain,
    clean_handle,
    document_like,
    fingerprint,
    refusal_in_text,
    safe_public_url,
    storage_key,
)

router = APIRouter(tags=["showcase"])

MEDIA_DIR = Path(__file__).resolve().parents[2] / "media"
MEDIA_DIR.mkdir(parents=True, exist_ok=True)


class ProfileIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    handle: str = Field(min_length=3, max_length=40)
    profile_type: Literal["business", "professional", "student_researcher"]
    display_name: str = Field(min_length=2, max_length=120)
    headline: str | None = Field(default=None, max_length=160)
    bio: str | None = Field(default=None, max_length=2000)
    country: str = Field(min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=80)
    pincode: str | None = Field(default=None, max_length=12)
    primary_phone: str | None = Field(default=None, max_length=24)
    whatsapp_enabled: bool = False
    public_email: str | None = Field(default=None, max_length=200)
    registry_id: str | None = Field(default=None, max_length=40)
    skills: list[str] = Field(default_factory=list, max_length=20)
    availability: Literal["open_for_projects", "consulting", "hiring", "closed", "unknown"] = (
        "unknown"
    )
    category_tag: Literal["indie_app", "saas_app", "ai_tool", "design_agency", "hardware_maker", "consulting_pro"] = "indie_app"
    live_url: str | None = Field(default=None, max_length=500)
    pitch_summary: str | None = Field(default=None, max_length=320)
    cover_image_url: str | None = Field(default=None, max_length=500)


class LinkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str = Field(pattern="^(linkedin|github|behance|dribbble|x|orcid|website|youtube|other)$")
    url: str = Field(min_length=12, max_length=500)
    label: str | None = Field(default=None, max_length=80)


class DomainIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    domain: str = Field(min_length=4, max_length=253)
    method: Literal["dns_txt", "file"] = "dns_txt"


def _mask_registry(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = value.strip().upper()
    if len(cleaned) < 4:
        return None
    return "•" * max(len(cleaned) - 4, 4) + cleaned[-4:]


async def _profile_or_404(request: Request, handle: str) -> asyncpg.Record:
    row = await request.app.state.pool.fetchrow(
        "SELECT * FROM showcase_profiles WHERE handle = $1", handle
    )
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")
    return row


@router.get("/showcase")
async def list_showcase(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    profile_type: str | None = Query(default=None, pattern="^(business|professional|student_researcher)$"),
    category_tag: str | None = Query(default=None, max_length=40),
    help_signal: str | None = Query(default=None, pattern="^(none|need_backup|can_help|available_sprint)$"),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    limit: int = Query(default=24, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"total": 0, "count": 0, "profiles": []}
    country_code = country.upper() if country else None
    where = """
        is_published
        AND ($1::text IS NULL OR display_name ILIKE '%' || $1 || '%'
             OR COALESCE(headline, '') ILIKE '%' || $1 || '%'
             OR COALESCE(pitch_summary, '') ILIKE '%' || $1 || '%'
             OR COALESCE(help_topic, '') ILIKE '%' || $1 || '%'
             OR COALESCE(city, '') ILIKE '%' || $1 || '%'
             OR array_to_string(skills, ' ') ILIKE '%' || $1 || '%')
        AND ($2::text IS NULL OR profile_type::text = $2)
        AND ($3::text IS NULL OR country = $3)
        AND ($4::text IS NULL OR category_tag = $4)
        AND ($5::text IS NULL OR help_signal = $5)
    """
    total = await pool.fetchval(f"SELECT count(*) FROM showcase_profiles WHERE {where}", q, profile_type, country_code, category_tag, help_signal)
    rows = await pool.fetch(
        f"""
        SELECT handle, profile_type::text, display_name, headline, country, city,
               verification_level::text, skills, availability, whatsapp_enabled, placement,
               category_tag, live_url, pitch_summary, upvotes,
               COALESCE(help_signal, 'none') AS help_signal, help_topic,
               COALESCE(
                   cover_image_url,
                   (
                       SELECT '/media/' || sm.storage_key
                       FROM showcase_media sm
                       WHERE sm.profile_id = showcase_profiles.id
                         AND sm.kind = 'image'
                         AND sm.state = 'approved'
                       ORDER BY sm.created_at DESC
                       LIMIT 1
                   )
               ) AS cover_url
        FROM showcase_profiles
        WHERE {where}
        ORDER BY upvotes DESC, (verification_level <> 'self_listed') DESC,
                 md5(handle || ':' || floor(extract(epoch from now()) / 3600)::text) ASC
        LIMIT $6 OFFSET $7
        """,
        q,
        profile_type,
        country_code,
        category_tag,
        help_signal,
        limit,
        offset,
    )
    return {
        "total": int(total or 0),
        "count": len(rows),
        "profiles": [dict(row) for row in rows],
    }


@router.post("/showcase", status_code=201)
async def create_profile(payload: ProfileIn, request: Request) -> dict[str, Any]:
    try:
        handle = clean_handle(payload.handle)
    except ShowcaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    country = normalize_country(payload.country)
    if country is None:
        raise HTTPException(status_code=422, detail="country must be an ISO 3166-1 alpha-2 code")

    refused = refusal_in_text(payload.display_name, payload.headline, payload.bio, payload.pitch_summary)
    if refused:
        raise HTTPException(
            status_code=422, detail=f"text contains {refused}: never collected or stored"
        )

    clean_live_url: str | None = None
    if payload.live_url and payload.live_url.strip():
        try:
            clean_live_url = safe_public_url(payload.live_url)
        except ShowcaseError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from None

    clean_cover_url: str | None = None
    if payload.cover_image_url and payload.cover_image_url.strip():
        raw_cover = payload.cover_image_url.strip()
        if raw_cover.startswith(("/images/", "/media/")):
            clean_cover_url = raw_cover[:500]
        else:
            try:
                clean_cover_url = safe_public_url(raw_cover)[:500]
            except ShowcaseError as exc:
                raise HTTPException(status_code=422, detail=str(exc)) from None

    phone = None
    if payload.primary_phone:
        phone = normalize_phone(payload.primary_phone, country)

    try:
        row = await request.app.state.pool.fetchrow(
            """
            INSERT INTO showcase_profiles
                (handle, profile_type, display_name, headline, bio, country, city, pincode,
                 primary_phone, whatsapp_enabled, public_email, registry_id_masked,
                 skills, availability, category_tag, live_url, pitch_summary, cover_image_url, is_published)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,true)
            RETURNING id, handle, verification_level
            """,
            handle,
            payload.profile_type,
            payload.display_name.strip(),
            payload.headline,
            payload.bio,
            country,
            payload.city,
            payload.pincode,
            phone,
            payload.whatsapp_enabled,
            payload.public_email,
            _mask_registry(payload.registry_id),
            [skill.strip()[:40] for skill in payload.skills if skill.strip()][:20],
            payload.availability,
            payload.category_tag,
            clean_live_url,
            payload.pitch_summary.strip() if payload.pitch_summary else None,
            clean_cover_url,
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="that handle is already taken") from None

    # Auto-assign to a matching Sabha Peer Pod (< max_members) so no builder starts alone
    pod_row = await request.app.state.pool.fetchrow(
        """
        SELECT sp.id, sp.slug, sp.name
        FROM sabha_pods sp
        WHERE (SELECT count(*) FROM sabha_pod_members m WHERE m.pod_id = sp.id) < sp.max_members
        ORDER BY (
            EXISTS (
                SELECT 1 FROM unnest($1::text[]) sk WHERE sp.craft_focus ILIKE '%' || sk || '%'
            )
        ) DESC, sp.created_at ASC
        LIMIT 1
        """,
        [s.strip() for s in payload.skills if s.strip()][:5],
    )
    if pod_row is not None:
        await request.app.state.pool.execute(
            "INSERT INTO sabha_pod_members (pod_id, handle, role) VALUES ($1, $2, 'peer') ON CONFLICT DO NOTHING",
            pod_row["id"],
            handle,
        )

    return {
        "id": str(row["id"]),
        "handle": row["handle"],
        "verification_level": row["verification_level"],
        "placement": "organic",
        "pod": {"slug": pod_row["slug"], "name": pod_row["name"]} if pod_row else None,
        "detail": "Published with self-listed status and matched to a Sabha Peer Pod.",
    }


@router.get("/showcase/{handle}")
async def get_profile(handle: str, request: Request) -> dict[str, Any]:
    row = await _profile_or_404(request, handle)
    pool = request.app.state.pool
    links = await pool.fetch(
        "SELECT kind, url, label, verified_at FROM showcase_links WHERE profile_id = $1 ORDER BY position",
        row["id"],
    )
    # Only approved media is public. An unreviewed upload could be an identity
    # document, so pending items are counted but never served to visitors.
    media = await pool.fetch(
        "SELECT kind, storage_key, sha256, width, height, bytes, state FROM showcase_media WHERE profile_id = $1 AND state = 'approved' ORDER BY created_at",
        row["id"],
    )
    pending_media = await pool.fetchval(
        "SELECT count(*) FROM showcase_media WHERE profile_id = $1 AND state = 'pending'",
        row["id"],
    )
    cases = await pool.fetch(
        "SELECT title, client_label, problem, approach, outcome, metric, client_confirmed_at FROM showcase_case_studies WHERE profile_id = $1 ORDER BY position",
        row["id"],
    )
    domains = await pool.fetch(
        "SELECT domain, method, verified_at FROM showcase_domains WHERE profile_id = $1",
        row["id"],
    )
    proofs = await pool.fetch(
        "SELECT proof_class, outcome, checked_at FROM showcase_proofs WHERE profile_id = $1",
        row["id"],
    )
    return {
        "id": str(row["id"]),
        "handle": row["handle"],
        "profile_type": row["profile_type"],
        "display_name": row["display_name"],
        "headline": row["headline"],
        "bio": row["bio"],
        "country": row["country"],
        "city": row["city"],
        "verification_level": row["verification_level"],
        "registry_id_masked": row["registry_id_masked"],
        "skills": row["skills"],
        "availability": row["availability"],
        "whatsapp_enabled": row["whatsapp_enabled"],
        "primary_phone": row["primary_phone"],
        "public_email": row["public_email"],
        "placement": row["placement"],
        "category_tag": dict(row).get("category_tag") or "indie_app",
        "live_url": dict(row).get("live_url"),
        "pitch_summary": dict(row).get("pitch_summary"),
        "upvotes": int(dict(row).get("upvotes") or 0),
        "help_signal": dict(row).get("help_signal") or "none",
        "help_topic": dict(row).get("help_topic"),
        "pods": [
            dict(p)
            for p in await pool.fetch(
                """
                SELECT sp.slug, sp.name, sp.craft_focus, sp.timezone_band,
                       (SELECT count(*) FROM sabha_pod_members m2 WHERE m2.pod_id = sp.id) AS member_count
                FROM sabha_pod_members m
                JOIN sabha_pods sp ON sp.id = m.pod_id
                WHERE m.handle = $1
                """,
                row["handle"],
            )
        ],
        "links": [dict(link) for link in links],
        "media": [
            {**dict(item), "url": f"/media/{item['storage_key']}", "storage_key": None}
            for item in media
        ],
        "pending_media": int(pending_media or 0),
        "case_studies": [dict(case) for case in cases],
        "domains": [dict(domain) for domain in domains],
        "proofs": [dict(proof) for proof in proofs],
    }


@router.post("/showcase/{handle}/upvote")
async def upvote_showcase(handle: str, request: Request) -> dict[str, Any]:
    """Boost an indie app, SaaS launch, or verified work showcase."""
    row = await request.app.state.pool.fetchrow(
        "UPDATE showcase_profiles SET upvotes = upvotes + 1 WHERE handle = $1 RETURNING handle, upvotes",
        handle.lower(),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")
    return {"handle": row["handle"], "upvotes": int(row["upvotes"])}


@router.post("/showcase/{handle}/links", status_code=201)
async def add_link(handle: str, payload: LinkIn, request: Request) -> dict[str, str]:
    row = await _profile_or_404(request, handle)
    try:
        url = safe_public_url(payload.url)
    except ShowcaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    try:
        await request.app.state.pool.execute(
            """
            INSERT INTO showcase_links (profile_id, kind, url, label)
            VALUES ($1, $2, $3, $4)
            """,
            row["id"],
            payload.kind,
            url,
            payload.label,
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="that link is already on the profile") from None
    return {"state": "added", "url": url}


@router.post("/showcase/{handle}/domains", status_code=201)
async def claim_domain(handle: str, payload: DomainIn, request: Request) -> dict[str, Any]:
    row = await _profile_or_404(request, handle)
    try:
        domain = clean_domain(payload.domain)
    except ShowcaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    token = secrets.token_hex(16)
    try:
        await request.app.state.pool.execute(
            """
            INSERT INTO showcase_domains (profile_id, domain, method)
            VALUES ($1, $2, $3)
            """,
            row["id"],
            domain,
            payload.method,
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="that domain is already claimed") from None

    instructions = (
        f"Add a DNS TXT record for {domain} with value: chanikya-verify={token}"
        if payload.method == "dns_txt"
        else f"Serve https://{domain}/.well-known/chanikya-verify.txt containing: chanikya-verify={token}"
    )
    return {
        "domain": domain,
        "state": "pending",
        "verification_token": token,
        "instructions": instructions,
        "detail": "Unverified until the record is checked. A domain belongs to one profile.",
    }


def _encode_image(data: bytes) -> tuple[bytes, int, int]:
    """Re-encode to WebP. Re-encoding is what strips EXIF, GPS and device metadata."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.load()
            width, height = image.size
            if width * height > 40_000_000:
                raise HTTPException(status_code=422, detail="image dimensions are too large")
            cleaned = image.convert("RGB")
            buffer = io.BytesIO()
            cleaned.save(buffer, format="WEBP", quality=82, method=4)
            return buffer.getvalue(), width, height
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=422, detail="that file is not a readable image") from None


@router.post("/showcase/{handle}/media", status_code=201)
async def upload_media(
    handle: str, request: Request, file: UploadFile = File(...)  # noqa: B008 - FastAPI dependency
) -> dict[str, Any]:
    row = await _profile_or_404(request, handle)

    filename = (file.filename or "upload").lower()
    refused = refusal_in_text(filename)
    if refused:
        raise HTTPException(status_code=422, detail=f"{refused} is never collected or stored")
    document = document_like(filename)
    if document:
        raise HTTPException(
            status_code=422,
            detail=f"{document} is never collected or stored; portfolio work only",
        )

    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="file is larger than 20 MB")
    if not data:
        raise HTTPException(status_code=422, detail="empty file")

    content_type = (file.content_type or "").lower()
    if content_type in ALLOWED_IMAGE_TYPES or data[:3] == b"\xff\xd8\xff":
        stored, width, height = _encode_image(data)
        extension = "webp"
        kind = "image"
        stripped = True
    elif data[:4] == b"%PDF":
        stored, width, height = data, None, None
        extension = "pdf"
        kind = "pdf"
        stripped = False
    else:
        raise HTTPException(status_code=415, detail="only JPG, PNG, WebP, GIF and PDF are accepted")

    digest = fingerprint(stored)
    key = storage_key(digest, extension)
    target = MEDIA_DIR / key
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists():
        target.write_bytes(stored)

    try:
        media_id = await request.app.state.pool.fetchval(
            """
            INSERT INTO showcase_media
                (profile_id, kind, storage_key, sha256, width, height, bytes, exif_stripped)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            RETURNING id
            """,
            row["id"],
            kind,
            key,
            digest,
            width,
            height,
            len(stored),
            stripped,
        )
    except asyncpg.RaiseError as exc:  # media cap trigger
        raise HTTPException(status_code=422, detail=str(exc)) from None

    return {
        "id": str(media_id),
        "kind": kind,
        "url": f"/media/{key}",
        "bytes": len(stored),
        "exif_stripped": stripped,
        "state": "pending",
    }
