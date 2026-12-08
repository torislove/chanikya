"""Extended Executive Admin Operations: Accounts, Sites, Varta, Moderation, Downloads & Inquiries."""

from __future__ import annotations

import contextlib
import hashlib
import json
import re
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, ConfigDict, Field

from .r2_storage import backup_leads_and_orders_to_r2, persist_media_bytes, r2_status_summary
from .routes_business_media import MEDIA_ROOT

router = APIRouter(tags=["admin_operations"])
SAFE_ASSET_SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{2,70}$")
ALLOWED_UPLOAD_EXT = {".exe", ".msi", ".dmg", ".zip", ".apk", ".pdf", ".csv", ".vcf", ".png", ".webp", ".svg"}
UPLOAD_FILE_REQ = File(...)


def _require_admin_op(request: Request) -> dict[str, str]:
    from .routes_admin import _require_admin

    return _require_admin(request)


async def record_admin_audit(
    pool: Any,
    admin_email: str,
    action: str,
    target_type: str,
    target_id: str | None = None,
    detail: dict[str, Any] | None = None,
) -> None:
    if pool is None:
        return
    with contextlib.suppress(Exception):
        await pool.execute(
            """
            INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, detail_json)
            VALUES ($1, $2, $3, $4, $5::jsonb)
            """,
            admin_email,
            action,
            target_type,
            target_id,
            json.dumps(detail or {}),
        )


class AdminAccountPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role_type: Literal["buyer", "business", "professional", "startup", "investor"] | None = None
    is_active: bool | None = None


class AdminSitePatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_active: bool | None = None
    is_featured: bool | None = None
    verification_level: Literal["self_listed", "contact_verified", "domain_verified", "registry_verified"] | None = None


class AdminVartaPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    extend_days: int | None = Field(default=None, ge=1, le=365)
    expire_now: bool | None = None


class AdminDownloadIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    slug: str = Field(min_length=3, max_length=70)
    title: str = Field(min_length=3, max_length=140)
    platform: Literal["windows", "macos", "linux", "android", "ios", "pwa", "pdf_guide", "press_kit", "dataset"]
    version: str = Field(default="1.0.0", min_length=1, max_length=40)
    min_supported_version: str = Field(default="1.0.0", min_length=1, max_length=40)
    summary: str = Field(default="", max_length=500)
    release_notes: str | None = Field(default=None, max_length=1000)
    file_url: str | None = Field(default=None, max_length=500)
    external_url: str | None = Field(default=None, max_length=500)
    file_size_label: str = Field(default="Direct Download", max_length=60)
    sha256_checksum: str | None = Field(default=None, max_length=128)
    updater_signature: str | None = Field(default=None, max_length=2048)
    is_featured: bool = False
    is_active: bool = True
    force_update: bool = False
    sort_order: int = 10


class AdminDownloadPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str | None = Field(default=None, max_length=140)
    version: str | None = Field(default=None, max_length=40)
    min_supported_version: str | None = Field(default=None, max_length=40)
    summary: str | None = Field(default=None, max_length=500)
    release_notes: str | None = Field(default=None, max_length=1000)
    updater_signature: str | None = Field(default=None, max_length=2048)
    is_featured: bool | None = None
    is_active: bool | None = None
    force_update: bool | None = None


class AdminInquiryPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["open", "in_progress", "resolved", "archived"]
    admin_notes: str | None = Field(default=None, max_length=1000)


class AdminShowcasePatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_published: bool


class AdminInvestorPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    verification_status: Literal["pending", "verified", "needs_update"]
    is_active: bool | None = None


@router.get("/api/v1/admin/accounts")
async def admin_list_accounts(
    request: Request,
    q: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=60, ge=1, le=150),
) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"accounts": []}
    rows = await pool.fetch(
        """
        SELECT id, display_name, role_type, channel, contact_target, email, avatar_url,
               COALESCE(is_active, true) AS is_active, created_at, last_seen_at
        FROM chanikya_accounts
        WHERE ($1::text IS NULL OR display_name ILIKE '%' || $1 || '%'
               OR COALESCE(email, '') ILIKE '%' || $1 || '%'
               OR contact_target ILIKE '%' || $1 || '%')
        ORDER BY last_seen_at DESC NULLS LAST, created_at DESC
        LIMIT $2
        """,
        q,
        limit,
    )
    return {
        "accounts": [
            {
                "id": str(r["id"]),
                "display_name": r["display_name"],
                "role_type": r["role_type"],
                "channel": r["channel"],
                "contact_target": r["contact_target"],
                "email": r["email"],
                "avatar_url": r["avatar_url"],
                "is_active": bool(r["is_active"]),
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
                "last_seen_at": r["last_seen_at"].isoformat() if r["last_seen_at"] else None,
            }
            for r in rows
        ]
    }


@router.patch("/api/v1/admin/accounts/{account_id}")
async def admin_patch_account(account_id: str, payload: AdminAccountPatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        UPDATE chanikya_accounts
        SET role_type = COALESCE($2, role_type),
            is_active = COALESCE($3, is_active)
        WHERE id = $1::uuid
        RETURNING id, display_name, role_type, COALESCE(is_active, true) AS is_active
        """,
        account_id,
        payload.role_type,
        payload.is_active,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="account not found")
    await record_admin_audit(pool, admin["email"], "update_account", "account", account_id, payload.model_dump(exclude_none=True))
    return {"account": {**dict(row), "id": str(row["id"])}}


@router.get("/api/v1/admin/sites")
async def admin_list_sites(
    request: Request,
    q: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=60, ge=1, le=150),
) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"sites": []}
    rows = await pool.fetch(
        """
        SELECT p.id, p.slug, p.trade_name, p.category, p.business_type, p.country, p.city,
               p.verification_level::text AS verification_level,
               COALESCE(p.sabha_membership_status, 'approved') AS sabha_membership_status,
               COALESCE(p.is_active, true) AS is_active,
               COALESCE(p.is_featured, false) AS is_featured,
               p.created_at,
               (SELECT count(*) FROM store_items si WHERE si.profile_id = p.id) AS item_count,
               (SELECT count(*) FROM business_posts bp WHERE bp.profile_id = p.id) AS post_count
        FROM business_profiles p
        WHERE ($1::text IS NULL OR p.trade_name ILIKE '%' || $1 || '%'
               OR p.slug ILIKE '%' || $1 || '%'
               OR p.category ILIKE '%' || $1 || '%'
               OR p.city ILIKE '%' || $1 || '%')
        ORDER BY p.is_featured DESC, p.created_at DESC
        LIMIT $2
        """,
        q,
        limit,
    )
    return {"sites": [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in rows]}


@router.patch("/api/v1/admin/sites/{profile_id}")
async def admin_patch_site(profile_id: str, payload: AdminSitePatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        UPDATE business_profiles
        SET is_active = COALESCE($2, is_active),
            is_featured = COALESCE($3, is_featured),
            verification_level = COALESCE($4, verification_level),
            updated_at = now()
        WHERE id = $1::uuid
        RETURNING id, slug, trade_name, verification_level::text AS verification_level, is_active, is_featured
        """,
        profile_id,
        payload.is_active,
        payload.is_featured,
        payload.verification_level,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="business profile not found")
    await record_admin_audit(pool, admin["email"], "update_site", "business_profile", profile_id, payload.model_dump(exclude_none=True))
    return {"site": {**dict(row), "id": str(row["id"])}}


@router.get("/api/v1/admin/varta/articles")
async def admin_list_varta_articles(request: Request, limit: int = Query(default=40, ge=1, le=100)) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"articles": []}
    rows = await pool.fetch(
        """
        SELECT bp.id, bp.article_slug, bp.title, bp.city, bp.country, bp.article_kind,
               bp.is_varta_paid, bp.created_at, bp.expires_at, pr.trade_name, pr.slug AS business_slug
        FROM business_posts bp
        JOIN business_profiles pr ON pr.id = bp.profile_id
        WHERE bp.post_type = 'company_news'
        ORDER BY bp.created_at DESC
        LIMIT $1
        """,
        limit,
    )
    return {
        "articles": [
            {
                **dict(r),
                "id": str(r["id"]),
                "created_at": r["created_at"].isoformat(),
                "expires_at": r["expires_at"].isoformat() if r["expires_at"] else None,
            }
            for r in rows
        ]
    }


@router.patch("/api/v1/admin/varta/articles/{post_id}")
async def admin_patch_varta_article(post_id: str, payload: AdminVartaPatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    if payload.expire_now:
        row = await pool.fetchrow(
            "UPDATE business_posts SET expires_at = now() - interval '1 minute' WHERE id = $1::uuid RETURNING id, expires_at",
            post_id,
        )
    elif payload.extend_days:
        row = await pool.fetchrow(
            "UPDATE business_posts SET expires_at = COALESCE(GREATEST(expires_at, now()), now()) + make_interval(days => $2), renewed_count = renewed_count + 1 WHERE id = $1::uuid RETURNING id, expires_at",
            post_id,
            payload.extend_days,
        )
    else:
        raise HTTPException(status_code=422, detail="specify extend_days or expire_now")
    if row is None:
        raise HTTPException(status_code=404, detail="article not found")
    await record_admin_audit(pool, admin["email"], "update_varta_article", "varta_article", post_id, payload.model_dump(exclude_none=True))
    return {"id": str(row["id"]), "expires_at": row["expires_at"].isoformat() if row["expires_at"] else None}


@router.get("/api/v1/admin/content/summary")
async def admin_content_summary(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"groups": [], "jobs": [], "showcase": []}
    groups = await pool.fetch("SELECT id, slug, name, industry, city, country, created_at FROM business_groups ORDER BY created_at DESC LIMIT 30")
    jobs = await pool.fetch("SELECT id, title, employer_name, city, country, job_type::text AS job_type, created_at FROM jobs ORDER BY created_at DESC LIMIT 30")
    showcase = await pool.fetch("SELECT id, handle, display_name, category_tag, city, country, is_published, upvotes, created_at FROM showcase_profiles ORDER BY created_at DESC LIMIT 30")
    return {
        "groups": [{**dict(g), "id": str(g["id"]), "created_at": g["created_at"].isoformat()} for g in groups],
        "jobs": [{**dict(j), "id": str(j["id"]), "created_at": j["created_at"].isoformat()} for j in jobs],
        "showcase": [{**dict(s), "id": str(s["id"]), "created_at": s["created_at"].isoformat()} for s in showcase],
    }


@router.delete("/api/v1/admin/groups/{group_id}")
async def admin_delete_group(group_id: str, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    res = await pool.execute("DELETE FROM business_groups WHERE id = $1::uuid", group_id)
    if not res.endswith("1"):
        raise HTTPException(status_code=404, detail="group not found")
    await record_admin_audit(pool, admin["email"], "delete_group", "business_group", group_id)
    return {"deleted": True}


@router.delete("/api/v1/admin/jobs/{job_id}")
async def admin_delete_job(job_id: str, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    res = await pool.execute("DELETE FROM jobs WHERE id = $1::uuid", job_id)
    if not res.endswith("1"):
        raise HTTPException(status_code=404, detail="job not found")
    await record_admin_audit(pool, admin["email"], "delete_job", "job", job_id)
    return {"deleted": True}


@router.patch("/api/v1/admin/showcase/{handle}")
async def admin_patch_showcase(handle: str, payload: AdminShowcasePatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        "UPDATE showcase_profiles SET is_published = $2, updated_at = now() WHERE handle = $1 RETURNING handle, is_published",
        handle,
        payload.is_published,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="showcase profile not found")
    await record_admin_audit(pool, admin["email"], "update_showcase", "showcase_profile", handle, {"is_published": payload.is_published})
    return dict(row)


@router.get("/api/v1/admin/downloads")
async def admin_list_downloads(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"downloads": []}
    rows = await pool.fetch(
        """
        SELECT id, slug, title, platform, version, min_supported_version, force_update,
               release_notes, summary, file_url, external_url,
               file_size_label, sha256_checksum, is_featured, is_active, download_count, sort_order, created_at
        FROM download_assets
        ORDER BY sort_order ASC, created_at DESC
        """
    )
    return {"downloads": [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in rows]}


@router.post("/api/v1/admin/downloads", status_code=201)
async def admin_create_download(payload: AdminDownloadIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    slug = payload.slug.strip().lower()
    if not SAFE_ASSET_SLUG.match(slug):
        raise HTTPException(status_code=422, detail="invalid download slug format")
    row = await pool.fetchrow(
        """
        INSERT INTO download_assets (
            slug, title, platform, version, min_supported_version, summary, release_notes,
            file_url, external_url, file_size_label, sha256_checksum, updater_signature,
            is_featured, is_active, force_update, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        ON CONFLICT (slug) DO UPDATE SET
            title = EXCLUDED.title,
            platform = EXCLUDED.platform,
            version = EXCLUDED.version,
            min_supported_version = EXCLUDED.min_supported_version,
            summary = EXCLUDED.summary,
            release_notes = COALESCE(EXCLUDED.release_notes, download_assets.release_notes),
            file_url = COALESCE(EXCLUDED.file_url, download_assets.file_url),
            external_url = COALESCE(EXCLUDED.external_url, download_assets.external_url),
            file_size_label = EXCLUDED.file_size_label,
            sha256_checksum = COALESCE(EXCLUDED.sha256_checksum, download_assets.sha256_checksum),
            updater_signature = COALESCE(EXCLUDED.updater_signature, download_assets.updater_signature),
            is_featured = EXCLUDED.is_featured,
            is_active = EXCLUDED.is_active,
            force_update = EXCLUDED.force_update,
            sort_order = EXCLUDED.sort_order,
            updated_at = now()
        RETURNING id, slug, title, platform, version, min_supported_version, is_featured, is_active, force_update, download_count
        """,
        slug,
        payload.title.strip(),
        payload.platform,
        payload.version.strip(),
        payload.min_supported_version.strip(),
        payload.summary.strip(),
        payload.release_notes.strip() if payload.release_notes else None,
        payload.file_url.strip() if payload.file_url else None,
        payload.external_url.strip() if payload.external_url else None,
        payload.file_size_label.strip(),
        payload.sha256_checksum.strip() if payload.sha256_checksum else None,
        payload.updater_signature.strip() if payload.updater_signature else None,
        payload.is_featured,
        payload.is_active,
        payload.force_update,
        payload.sort_order,
    )
    await record_admin_audit(pool, admin["email"], "upsert_download", "download_asset", slug, {"version": payload.version})
    return {"asset": {**dict(row), "id": str(row["id"])}}


@router.post("/api/v1/admin/downloads/upload", status_code=201)
async def admin_upload_download_file(
    request: Request,
    slug: str = Form(min_length=3, max_length=70),
    file: UploadFile = UPLOAD_FILE_REQ,
) -> dict[str, Any]:
    admin = _require_admin_op(request)
    clean_slug = slug.strip().lower()
    if not SAFE_ASSET_SLUG.match(clean_slug):
        raise HTTPException(status_code=422, detail="invalid download slug")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_UPLOAD_EXT:
        raise HTTPException(status_code=422, detail=f"unsupported release extension {ext or '(none)'}")
    raw = await file.read()
    if not raw or len(raw) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="file must be 1B–25MB")
    dl_dir = (MEDIA_ROOT / "downloads").resolve()
    fname = f"{clean_slug}{ext}"
    file_url = await persist_media_bytes(
        f"downloads/{fname}",
        dl_dir / fname,
        raw,
        "application/octet-stream",
    )
    sha = hashlib.sha256(raw).hexdigest()
    size_mb = len(raw) / (1024 * 1024)
    size_label = f"{size_mb:.1f} MB" if size_mb >= 1 else f"{max(1, len(raw) // 1024)} KB"
    pool = getattr(request.app.state, "pool", None)
    if pool is not None:
        await pool.execute(
            "UPDATE download_assets SET file_url = $2, sha256_checksum = $3, file_size_label = $4, updated_at = now() WHERE slug = $1",
            clean_slug,
            file_url,
            sha,
            size_label,
        )
        await record_admin_audit(pool, admin["email"], "upload_download_file", "download_asset", clean_slug, {"size": size_label})
    return {"file_url": file_url, "sha256": sha, "file_size_label": size_label}


@router.patch("/api/v1/admin/downloads/{asset_id}")
async def admin_patch_download(asset_id: str, payload: AdminDownloadPatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        UPDATE download_assets
        SET title = COALESCE($2, title),
            version = COALESCE($3, version),
            min_supported_version = COALESCE($4, min_supported_version),
            summary = COALESCE($5, summary),
            release_notes = COALESCE($6, release_notes),
            updater_signature = COALESCE($7, updater_signature),
            is_featured = COALESCE($8, is_featured),
            is_active = COALESCE($9, is_active),
            force_update = COALESCE($10, force_update),
            updated_at = now()
        WHERE id = $1::uuid
        RETURNING id, slug, title, version, min_supported_version, is_featured, is_active, force_update
        """,
        asset_id,
        payload.title,
        payload.version,
        payload.min_supported_version,
        payload.summary,
        payload.release_notes,
        payload.updater_signature,
        payload.is_featured,
        payload.is_active,
        payload.force_update,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="download asset not found")
    await record_admin_audit(pool, admin["email"], "patch_download", "download_asset", asset_id)
    return {"asset": {**dict(row), "id": str(row["id"])}}


@router.delete("/api/v1/admin/downloads/{asset_id}")
async def admin_delete_download(asset_id: str, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    res = await pool.execute("DELETE FROM download_assets WHERE id = $1::uuid", asset_id)
    if not res.endswith("1"):
        raise HTTPException(status_code=404, detail="download asset not found")
    await record_admin_audit(pool, admin["email"], "delete_download", "download_asset", asset_id)
    return {"deleted": True}


@router.get("/api/v1/admin/inquiries")
async def admin_list_inquiries(
    request: Request,
    status: str | None = Query(default=None, max_length=20),
) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"inquiries": []}
    rows = await pool.fetch(
        """
        SELECT id, ticket_code, sender_name, sender_email, sender_phone, subject_category,
               city, country, related_slug, message, status, admin_notes, resolved_by, created_at
        FROM contact_inquiries
        WHERE ($1::text IS NULL OR status = $1)
        ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, created_at DESC
        LIMIT 80
        """,
        status,
    )
    return {"inquiries": [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in rows]}


@router.patch("/api/v1/admin/inquiries/{inquiry_id}")
async def admin_patch_inquiry(inquiry_id: str, payload: AdminInquiryPatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        UPDATE contact_inquiries
        SET status = $2,
            admin_notes = COALESCE($3, admin_notes),
            resolved_by = $4,
            updated_at = now()
        WHERE id = $1::uuid
        RETURNING id, ticket_code, status, admin_notes, resolved_by
        """,
        inquiry_id,
        payload.status,
        payload.admin_notes,
        admin["email"],
    )
    if row is None:
        raise HTTPException(status_code=404, detail="inquiry not found")
    await record_admin_audit(pool, admin["email"], "triage_inquiry", "contact_inquiry", inquiry_id, {"status": payload.status})
    return {"inquiry": {**dict(row), "id": str(row["id"])}}


@router.get("/api/v1/admin/investors")
async def admin_list_investors(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"investors": []}
    rows = await pool.fetch(
        """
        SELECT id, slug, investor_name, investor_type, firm_or_fund, city, country,
               ticket_min_inr, ticket_max_inr, preferred_sectors, thesis_summary,
               linkedin_or_fund_url, contact_email, verification_status, is_active, created_at
        FROM angel_investors
        ORDER BY CASE verification_status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC
        LIMIT 80
        """
    )
    return {"investors": [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in rows]}


@router.patch("/api/v1/admin/investors/{investor_id}")
async def admin_patch_investor(investor_id: str, payload: AdminInvestorPatchIn, request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        UPDATE angel_investors
        SET verification_status = $2,
            is_active = COALESCE($3, is_active)
        WHERE id = $1::uuid
        RETURNING id, slug, investor_name, verification_status, is_active
        """,
        investor_id,
        payload.verification_status,
        payload.is_active,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="investor not found")
    await record_admin_audit(pool, admin["email"], "verify_investor", "angel_investor", investor_id, payload.model_dump(exclude_none=True))
    return {"investor": {**dict(row), "id": str(row["id"])}}


@router.get("/api/v1/admin/pitches/orders")
async def admin_list_pitch_orders(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"orders": []}
    rows = await pool.fetch(
        "SELECT id, handle, startup_name, amount_paise, currency, payment_channel, payment_reference, payment_status, created_at FROM startup_pitch_orders ORDER BY created_at DESC LIMIT 60"
    )
    return {"orders": [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in rows]}


@router.get("/api/v1/admin/ops/r2-status")
async def admin_r2_status(request: Request) -> dict[str, Any]:
    _require_admin_op(request)
    return {"r2": r2_status_summary()}


@router.post("/api/v1/admin/ops/backup-leads-r2")
async def admin_backup_leads_to_r2(request: Request) -> dict[str, Any]:
    admin = _require_admin_op(request)
    pool = getattr(request.app.state, "pool", None)
    result = await backup_leads_and_orders_to_r2(pool)
    if result.get("ok"):
        await record_admin_audit(
            pool,
            admin["email"],
            "backup_leads_r2",
            "r2_archive",
            result.get("object_key"),
            {"destination": result.get("destination"), "counts": result.get("counts")},
        )
    return result
