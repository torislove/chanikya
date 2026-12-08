"""Zero-AI Admin Operations, Subdomain Resolution & Moderation API."""

from __future__ import annotations

import hmac
import os
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country
from shared_schemas.phones import normalize_phone

from .routes_admin_verify import router as verify_admin_router
from .showcase import refusal_in_text
from .slug_guard import RESERVED_SLUGS, deterministic_editorial_clean, validate_subdomain_slug

router = APIRouter(tags=["admin_and_subdomains"])
router.include_router(verify_admin_router)

ALLOWED_ADMIN_EMAILS = {
    email.strip().lower()
    for email in os.environ.get("ADMIN_EMAILS", "manojkadiyala8@gmail.com").split(",")
    if email.strip()
}
ADMIN_TOKEN = os.environ.get("CHANIKYA_ADMIN_TOKEN", "").strip()


def _require_admin(request: Request) -> dict[str, str]:
    """Fail-closed admin check via signed token or allowlisted local dev admin email."""
    token = request.headers.get("x-admin-token", "").strip()
    email = request.headers.get("x-admin-email", "").strip().lower()
    if ADMIN_TOKEN:
        if not token or not hmac.compare_digest(token, ADMIN_TOKEN):
            raise HTTPException(status_code=401, detail="Admin authentication required.")
        return {"email": email or next(iter(ALLOWED_ADMIN_EMAILS), "admin@chanikya.in")}

    # Local dev workbench mode when server has no external token set
    client_host = request.client.host if request.client else ""
    is_local = client_host in ("127.0.0.1", "::1", "localhost", "testclient", "")
    if is_local and (not email or email in ALLOWED_ADMIN_EMAILS):
        return {"email": email or "manojkadiyala8@gmail.com"}
    raise HTTPException(status_code=403, detail="Restricted to authorized Chanikya admin operators.")


class CleanBatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    updates: list[dict[str, str]] = Field(default_factory=list, max_length=100)


class AdminIngestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=140)
    category: str = Field(min_length=2, max_length=80)
    city: str = Field(min_length=2, max_length=80)
    country_code: str = Field(default="IN", min_length=2, max_length=2)
    address: str | None = Field(default=None, max_length=240)
    phone: str | None = Field(default=None, max_length=32)
    source_channel: str = Field(default="admin_import", max_length=40)


@router.get("/api/v1/subdomains/resolve/{slug}")
async def resolve_subdomain(slug: str, request: Request) -> dict[str, Any]:
    """Resolve `<slug>.chanikya.in` / `.co.in` cleanly with reserved-slug enforcement."""
    ok, clean, reason = validate_subdomain_slug(slug)
    if not ok:
        return {"slug": clean, "found": False, "reserved": clean in RESERVED_SLUGS, "reason": reason}
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"slug": clean, "found": False, "reserved": False, "site": None, "items": [], "posts": []}
    site = await pool.fetchrow(
        """
        SELECT slug, trade_name, category, tagline, about, country, city, verification_level::text,
               custom_domain, logo_url, whatsapp, phone
        FROM business_profiles
        WHERE slug = $1
        """,
        clean,
    )
    if site is None:
        return {"slug": clean, "found": False, "reserved": False, "site": None, "items": [], "posts": []}
    items = await pool.fetch(
        "SELECT id, title, description, price_amount, currency FROM store_items WHERE profile_id = (SELECT id FROM business_profiles WHERE slug = $1) LIMIT 20",
        clean,
    )
    posts = await pool.fetch(
        "SELECT id, post_type, title, body, created_at FROM business_posts WHERE profile_id = (SELECT id FROM business_profiles WHERE slug = $1) ORDER BY created_at DESC LIMIT 8",
        clean,
    )
    return {
        "slug": clean,
        "found": True,
        "reserved": False,
        "site": dict(site),
        "items": [{**dict(i), "id": str(i["id"])} for i in items],
        "posts": [{**dict(p), "id": str(p["id"]), "created_at": p["created_at"].isoformat()} for p in posts],
    }


@router.get("/api/v1/admin/me")
async def admin_me(request: Request) -> dict[str, Any]:
    admin = _require_admin(request)
    return {
        "authenticated": True,
        "admin": admin,
        "server": {
            "service": "chanikya-zero-ai-fastapi",
            "version": "2.1.0",
            "publicAiStripped": True,
            "localAiRemoved": True,
        },
    }


@router.get("/api/v1/admin/overview")
async def admin_overview(request: Request) -> dict[str, Any]:
    _require_admin(request)
    pool = getattr(request.app.state, "pool", None)
    counts = {
        "verified_records": 0,
        "directory_listed": 0,
        "seeded_records": 0,
        "total_directory": 0,
        "totalPosts": 0,
        "totalGroups": 0,
        "totalBounties": 0,
        "claimedSubdomains": 0,
    }
    if pool is not None:
        counts["verified_records"] = int(await pool.fetchval("SELECT count(*) FROM business_profiles") or 0)
        counts["total_directory"] = int(await pool.fetchval("SELECT count(*) FROM businesses") or 0)
        counts["directory_listed"] = counts["total_directory"]
        counts["seeded_records"] = int(await pool.fetchval("SELECT count(*) FROM submissions") or 0)
        counts["totalPosts"] = int(await pool.fetchval("SELECT count(*) FROM business_posts") or 0)
        counts["totalGroups"] = int(await pool.fetchval("SELECT count(*) FROM business_groups") or 0)
        counts["totalBounties"] = int(await pool.fetchval("SELECT count(*) FROM open_bounties") or 0)
        counts["claimedSubdomains"] = counts["verified_records"]

    return {
        "records": {
            "verified_records": counts["verified_records"],
            "directory_listed": counts["directory_listed"],
            "seeded_records": counts["seeded_records"],
            "total_directory": counts["total_directory"],
        },
        "search": {
            "indexedDocuments": counts["total_directory"],
            "outboxPending": 0,
            "totalFlushed": counts["total_directory"],
            "meilisearchConfigured": getattr(request.app.state, "search_index", None) is not None,
        },
        "cache": {
            "backend": "redis" if getattr(request.app.state, "redis", None) else "memory",
            "entries": 0,
            "hitRate": 1.0,
        },
        "media": {
            "r2Configured": bool(os.environ.get("R2_BUCKET")),
            "maxImageBytes": 512000,
            "nativeVideoBlocked": False,
        },
        "sabha": {
            "totalPosts": counts["totalPosts"],
            "totalGroups": counts["totalGroups"],
            "totalBounties": counts["totalBounties"],
        },
        "subdomains": {
            "reservedCount": len(RESERVED_SLUGS),
            "reservedSlugs": sorted(RESERVED_SLUGS),
            "claimedSubdomains": counts["claimedSubdomains"],
        },
        "backup": {
            "r2BackupConfigured": bool(os.environ.get("R2_BACKUP_BUCKET")),
            "schedule": "0 2 * * * (Nightly pg_dump -> Cloudflare R2)",
        },
    }


@router.get("/api/v1/admin/records")
async def admin_records(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=40, ge=1, le=100),
) -> dict[str, Any]:
    _require_admin(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"records": []}
    rows = await pool.fetch(
        """
        SELECT b.id, b.name, COALESCE(b.category_id, 'general') AS category,
               COALESCE(b.city, '') AS city, b.country AS country_code,
               COALESCE(b.description_owner, '') AS description
        FROM businesses b
        WHERE ($1::text IS NULL OR b.name ILIKE '%' || $1 || '%' OR COALESCE(b.city, '') ILIKE '%' || $1 || '%')
        ORDER BY b.updated_at DESC NULLS LAST
        LIMIT $2
        """,
        q,
        limit,
    )
    records = [
        {
            "id": str(r["id"]),
            "record_table": "businesses",
            "name": r["name"],
            "category": r["category"],
            "city": r["city"],
            "country_code": r["country_code"],
            "description": r["description"],
            "suggested_clean": deterministic_editorial_clean(
                r["name"], r["category"], r["city"], r["country_code"], r["description"]
            ),
        }
        for r in rows
    ]
    return {"records": records}


@router.post("/api/v1/admin/records/clean")
async def admin_clean_records(payload: CleanBatchIn, request: Request) -> dict[str, Any]:
    _require_admin(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"updated": 0}
    updated = 0
    for item in payload.updates:
        bid = item.get("id")
        desc = item.get("description", "").strip()
        if not bid or not desc:
            continue
        if refusal_in_text(desc):
            raise HTTPException(status_code=422, detail="text contains refused personal ID or bank number")
        res = await pool.execute(
            "UPDATE businesses SET description_owner = $2 WHERE id = $1::uuid",
            bid,
            desc[:1000],
        )
        if res.endswith("1"):
            updated += 1
    return {"updated": updated}


@router.get("/api/v1/admin/sabha/posts")
async def admin_sabha_posts(request: Request, limit: int = Query(default=40, ge=1, le=100)) -> dict[str, Any]:
    _require_admin(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"posts": []}
    rows = await pool.fetch(
        """
        SELECT bp.id, pr.trade_name AS author_name, bp.title, bp.body, bp.city, bp.created_at
        FROM business_posts bp
        JOIN business_profiles pr ON pr.id = bp.profile_id
        ORDER BY bp.created_at DESC
        LIMIT $1
        """,
        limit,
    )
    return {
        "posts": [
            {
                "id": str(r["id"]),
                "author_name": r["author_name"],
                "title": r["title"],
                "body": r["body"],
                "city": r["city"],
                "created_at": r["created_at"].isoformat(),
            }
            for r in rows
        ]
    }


@router.delete("/api/v1/admin/sabha/posts/{post_id}")
async def admin_delete_sabha_post(post_id: str, request: Request) -> dict[str, Any]:
    _require_admin(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    res = await pool.execute("DELETE FROM business_posts WHERE id = $1::uuid", post_id)
    if not res.endswith("1"):
        raise HTTPException(status_code=404, detail="post not found")
    return {"deleted": True, "id": post_id}


@router.post("/api/v1/admin/ingest", status_code=201)
async def admin_ingest(payload: AdminIngestIn, request: Request) -> dict[str, Any]:
    _require_admin(request)
    country = normalize_country(payload.country_code)
    if country is None:
        raise HTTPException(status_code=422, detail="country_code must be an ISO 3166-1 alpha-2 code")
    refused = refusal_in_text(payload.name, payload.category, payload.address)
    if refused:
        raise HTTPException(status_code=422, detail=f"text contains {refused}: never collected or stored")
    phone = normalize_phone(payload.phone, country) if payload.phone else None
    sub_id = await request.app.state.repository.create_submission(
        {
            "name": payload.name.strip(),
            "category_id": payload.category.strip(),
            "country": country,
            "city": payload.city.strip(),
            "address": payload.address.strip() if payload.address else None,
            "phone": phone,
            "source_channel": payload.source_channel,
        }
    )
    return {"id": sub_id, "state": "queued_for_verification", "country": country, "phone": phone}
