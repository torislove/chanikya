"""Public Downloads Center (/downloads) & Contact Support Inquiry APIs (/contact)."""

from __future__ import annotations

import re
import secrets
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.enums import normalize_country

from .routes_business_media import MEDIA_ROOT
from .routes_business_site import _check_no_pii, _pool_or_503

router = APIRouter(tags=["downloads_and_contact"])


class ContactInquiryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sender_name: str = Field(min_length=2, max_length=120)
    sender_email: str | None = Field(default=None, max_length=160)
    sender_phone: str | None = Field(default=None, max_length=40)
    subject_category: Literal[
        "general",
        "verification_compliance",
        "claim_business",
        "varta_press",
        "bug_feature",
        "partnership",
    ] = "general"
    city: str | None = Field(default=None, max_length=80)
    country: str = Field(default="IN", min_length=2, max_length=2)
    related_slug: str | None = Field(default=None, max_length=80)
    message: str = Field(min_length=10, max_length=3000)


def _format_asset(row: Any) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "slug": row["slug"],
        "title": row["title"],
        "platform": row["platform"],
        "version": row["version"],
        "summary": row["summary"],
        "file_url": row["file_url"],
        "external_url": row["external_url"],
        "file_size_label": row["file_size_label"],
        "sha256_checksum": row["sha256_checksum"],
        "is_featured": bool(row["is_featured"]),
        "download_count": int(row["download_count"] or 0),
        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None,
    }


@router.get("/api/v1/downloads")
async def list_public_downloads(
    request: Request,
    platform: str | None = Query(default=None, max_length=24),
) -> dict[str, Any]:
    """List active downloadable apps, installers, compliance guides & exports."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"downloads": []}
    rows = await pool.fetch(
        """
        SELECT id, slug, title, platform, version, summary, file_url, external_url,
               file_size_label, sha256_checksum, is_featured, download_count, updated_at
        FROM download_assets
        WHERE is_active = true
          AND ($1::text IS NULL OR platform = $1)
        ORDER BY is_featured DESC, sort_order ASC, created_at DESC
        LIMIT 60
        """,
        platform.strip().lower() if platform else None,
    )
    return {"downloads": [_format_asset(r) for r in rows]}


@router.post("/api/v1/downloads/{slug}/track")
async def track_download_hit(slug: str, request: Request) -> dict[str, Any]:
    """Increment download counter atomically and return resolved target URL."""
    pool = _pool_or_503(request)
    row = await pool.fetchrow(
        """
        UPDATE download_assets
        SET download_count = download_count + 1,
            updated_at = now()
        WHERE slug = $1 AND is_active = true
        RETURNING id, slug, title, platform, version, summary, file_url, external_url,
                  file_size_label, sha256_checksum, is_featured, download_count, updated_at
        """,
        slug.strip().lower(),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="download asset not found")
    return {"asset": _format_asset(row)}


@router.get("/api/v1/downloads/{slug}/file")
async def download_asset_file(slug: str, request: Request):
    """Serve uploaded file or redirect to external release URL after counting hit."""
    pool = _pool_or_503(request)
    row = await pool.fetchrow(
        """
        UPDATE download_assets
        SET download_count = download_count + 1,
            updated_at = now()
        WHERE slug = $1 AND is_active = true
        RETURNING slug, file_url, external_url
        """,
        slug.strip().lower(),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="download asset not found")
    file_url = row["file_url"] or ""
    if file_url.startswith("/media/downloads/"):
        rel = file_url.removeprefix("/media/")
        target = (MEDIA_ROOT / rel).resolve()
        if str(target).startswith(str((MEDIA_ROOT / "downloads").resolve())) and target.is_file():
            return FileResponse(target, filename=target.name)
    destination = row["file_url"] or row["external_url"] or "/#/downloads"
    return RedirectResponse(url=destination, status_code=307)


@router.post("/api/v1/contact", status_code=201)
async def submit_contact_inquiry(payload: ContactInquiryIn, request: Request) -> dict[str, Any]:
    """Store public contact / compliance / support message for Admin Panel triage."""
    pool = _pool_or_503(request)
    _check_no_pii(payload.sender_name, payload.sender_email, payload.sender_phone, payload.message)
    cc = normalize_country(payload.country) or "IN"
    ticket_code = f"INQ-{secrets.token_hex(3).upper()}"
    row = await pool.fetchrow(
        """
        INSERT INTO contact_inquiries (
            ticket_code, sender_name, sender_email, sender_phone,
            subject_category, city, country, related_slug, message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, ticket_code, status, created_at
        """,
        ticket_code,
        payload.sender_name.strip(),
        payload.sender_email.strip() if payload.sender_email else None,
        payload.sender_phone.strip() if payload.sender_phone else None,
        payload.subject_category,
        payload.city.strip() if payload.city else None,
        cc,
        payload.related_slug.strip() if payload.related_slug else None,
        payload.message.strip(),
    )
    return {
        "id": str(row["id"]),
        "ticket_code": row["ticket_code"],
        "status": row["status"],
        "created_at": row["created_at"].isoformat(),
        "detail": f"Thank you! Ticket {row['ticket_code']} has been routed to the Chanikya Support & Verification Desk.",
    }


def _ver_tuple(ver: str | None) -> tuple[int, ...]:
    nums = [int(x) for x in re.findall(r"\d+", str(ver or "0"))]
    return tuple((nums + [0, 0, 0])[:3])


@router.get("/api/v1/updates/desktop/{target}/{arch}/{current_version}")
async def desktop_updater_manifest(
    target: str,
    arch: str,
    current_version: str,
    request: Request,
):
    """Tauri v2 auto-updater feed returning 200 JSON manifest or 204 if current."""
    del arch
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return Response(status_code=204)
    plat_map = {"windows": "windows", "linux": "linux", "darwin": "macos", "macos": "macos"}
    platform = plat_map.get(target.strip().lower())
    if not platform:
        return Response(status_code=204)
    row = await pool.fetchrow(
        """
        SELECT slug, version, file_url, external_url, release_notes, updater_signature, updated_at
        FROM download_assets
        WHERE platform = $1 AND is_active = true
        ORDER BY updated_at DESC
        LIMIT 1
        """,
        platform,
    )
    if row is None or _ver_tuple(row["version"]) <= _ver_tuple(current_version):
        return Response(status_code=204)
    dl_url = row["external_url"] or row["file_url"]
    if dl_url and dl_url.startswith("/"):
        dl_url = f"{str(request.base_url).rstrip('/')}{dl_url}"
    if not dl_url or not row.get("updater_signature"):
        return Response(status_code=204)
    pub_date = row["updated_at"].strftime("%Y-%m-%dT%H:%M:%SZ") if row["updated_at"] else "2026-12-08T00:00:00Z"
    return {
        "version": row["version"],
        "notes": row.get("release_notes") or "Chanikya performance, directory & compliance improvements.",
        "pub_date": pub_date,
        "url": dl_url,
        "signature": row["updater_signature"],
    }


@router.get("/api/v1/updates/mobile/{platform}")
async def mobile_app_update_check(
    platform: str,
    request: Request,
    current_version: str = Query(default="2.5.0", max_length=32),
) -> dict[str, Any]:
    """Check latest active version for Android, iOS, Desktop, or PWA anytime from Admin Manager."""
    clean_plat = platform.strip().lower()
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"update_available": False, "platform": clean_plat, "latest_version": current_version}
    row = await pool.fetchrow(
        """
        SELECT slug, version, min_supported_version, force_update, release_notes, file_url, external_url
        FROM download_assets
        WHERE platform = $1 AND is_active = true
        ORDER BY updated_at DESC
        LIMIT 1
        """,
        clean_plat,
    )
    if row is None:
        return {"update_available": False, "platform": clean_plat, "latest_version": current_version}
    latest = row["version"]
    min_ver = row.get("min_supported_version") or "1.0.0"
    newer = _ver_tuple(latest) > _ver_tuple(current_version)
    forced = newer and (
        bool(row.get("force_update")) or (_ver_tuple(current_version) < _ver_tuple(min_ver))
    )
    return {
        "update_available": newer,
        "platform": clean_plat,
        "asset_slug": row["slug"],
        "latest_version": latest,
        "min_supported_version": min_ver,
        "force_update": forced,
        "release_notes": row.get("release_notes"),
        "download_url": row["external_url"] or f"/api/v1/downloads/{row['slug']}/file",
    }
