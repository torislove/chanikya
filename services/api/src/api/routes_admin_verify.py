"""Admin Global Legal, Website & Individual Work-Proof Verification Routes."""

from __future__ import annotations

import json
import uuid
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from .admin_ai_verifier import run_admin_ai_audit
from .admin_verifier import run_automated_legal_verification
from .mailer import send_review_decision_email
from .routes_business_media import MEDIA_ROOT
from .routes_programmatic_seo import _base_url, ping_indexnow_urls

router = APIRouter(tags=["admin_verification"])


def _require_admin_dep(request: Request) -> dict[str, str]:
    from .routes_admin import _require_admin

    return _require_admin(request)


def _decode_json_field(val: Any) -> dict[str, Any]:
    if isinstance(val, dict):
        return val
    if isinstance(val, str):
        try:
            parsed = json.loads(val)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:  # noqa: BLE001
            return {}
    return {}


class AutoVerifyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    apply: bool = True


class ManualVerifyDecisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    verification_level: Literal["self_listed", "contact_verified", "domain_verified", "registry_verified"]
    proof_status: Literal["submitted", "verified", "needs_update"] = "verified"
    note: str | None = Field(default=None, max_length=400)


class MembershipDecisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["approved", "rejected"]
    note: str | None = Field(default=None, max_length=400)


async def _apply_verification_result(
    pool: Any,
    profile_row: dict[str, Any],
    result: dict[str, Any],
    *,
    verification_level: str,
    proof_status: str | None = None,
) -> None:
    await pool.execute(
        """
        UPDATE business_profiles
        SET verification_level = $2,
            auto_verified_summary = $3::jsonb,
            updated_at = now()
        WHERE id = $1::uuid
        """,
        profile_row["id"],
        verification_level,
        json.dumps(result),
    )
    if proof_status:
        await pool.execute(
            "UPDATE business_proofs SET verification_status = $2 WHERE profile_id = $1::uuid",
            profile_row["id"],
            proof_status,
        )
    else:
        for pr in result.get("proof_checks") or []:
            st = "verified" if pr.get("valid") else "submitted"
            await pool.execute(
                "UPDATE business_proofs SET verification_status = $2 WHERE id = $1::uuid",
                pr["id"],
                st,
            )
    if profile_row.get("business_id"):
        await pool.execute(
            """
            UPDATE businesses
            SET verification_level = $2::verification_level,
                updated_at = now()
            WHERE id = $1::uuid
            """,
            profile_row["business_id"],
            verification_level,
        )


@router.get("/api/v1/admin/verifications")
async def list_admin_verifications(
    request: Request,
    country: str | None = Query(default=None, min_length=2, max_length=2),
    archetype: str | None = Query(default=None, max_length=32),
    level: str | None = Query(default=None, max_length=32),
    membership_status: str | None = Query(default=None, pattern="^(pending|approved|rejected)$"),
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=40, ge=1, le=100),
) -> dict[str, Any]:
    _require_admin_dep(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"items": []}

    cc = country.upper() if country else None
    rows = await pool.fetch(
        """
        SELECT id, slug, trade_name, legal_name, entity_archetype, business_type, category,
               country, city, phone, whatsapp, email, external_website, registry_authority,
               registry_id, phone_verified, email_verified, verification_level,
               sabha_membership_status, membership_applied_at, membership_decided_at,
               membership_review_note, claimed_from_business_id,
               extended_details, country_verification, auto_verified_summary, business_id, created_at
        FROM business_profiles
        WHERE ($1::text IS NULL OR country = $1)
          AND ($2::text IS NULL OR entity_archetype = $2)
          AND ($3::text IS NULL OR verification_level = $3)
          AND ($4::text IS NULL OR trade_name ILIKE '%' || $4 || '%' OR city ILIKE '%' || $4 || '%' OR category ILIKE '%' || $4 || '%')
          AND ($6::text IS NULL OR sabha_membership_status = $6)
        ORDER BY (sabha_membership_status = 'pending') DESC,
                 (verification_level = 'self_listed') DESC,
                 COALESCE(membership_applied_at, created_at) ASC
        LIMIT $5
        """,
        cc,
        archetype,
        level,
        q,
        limit,
        membership_status,
    )
    items: list[dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        proofs_rows = await pool.fetch(
            "SELECT id, proof_type, title, issuing_authority, reference_number, file_url, verification_status, notes FROM business_proofs WHERE profile_id = $1 ORDER BY created_at DESC",
            r["id"],
        )
        d["id"] = str(d["id"])
        d["business_id"] = str(d["business_id"]) if d.get("business_id") else None
        d["claimed_from_business_id"] = str(d["claimed_from_business_id"]) if d.get("claimed_from_business_id") else None
        for ts in ("created_at", "membership_applied_at", "membership_decided_at"):
            if hasattr(d.get(ts), "isoformat"):
                d[ts] = d[ts].isoformat()
        d["extended_details"] = _decode_json_field(d.get("extended_details"))
        d["country_verification"] = _decode_json_field(d.get("country_verification"))
        d["auto_verified_summary"] = _decode_json_field(d.get("auto_verified_summary"))
        d["proofs"] = [{**dict(p), "id": str(p["id"])} for p in proofs_rows]
        items.append(d)
    return {"total": len(items), "items": items}


@router.post("/api/v1/admin/verifications/{profile_id}/auto-verify")
async def admin_auto_verify_profile(
    profile_id: str,
    payload: AutoVerifyIn,
    request: Request,
) -> dict[str, Any]:
    _require_admin_dep(request)
    try:
        uuid.UUID(profile_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="profile not found") from None

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    row = await pool.fetchrow("SELECT * FROM business_profiles WHERE id = $1::uuid", profile_id)
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")

    profile = dict(row)
    profile["extended_details"] = _decode_json_field(profile.get("extended_details"))
    profile["country_verification"] = _decode_json_field(profile.get("country_verification"))
    proofs_rows = await pool.fetch("SELECT * FROM business_proofs WHERE profile_id = $1", row["id"])
    proofs = [dict(p) for p in proofs_rows]

    result = await run_automated_legal_verification(profile, proofs, MEDIA_ROOT)
    applied = False
    if payload.apply:
        await _apply_verification_result(
            pool,
            profile,
            result,
            verification_level=result["recommended_level"],
        )
        applied = True

    return {"applied": applied, "result": result}


@router.post("/api/v1/admin/verifications/{profile_id}/ai-audit")
async def admin_ai_verify_profile(profile_id: str, request: Request) -> dict[str, Any]:
    """Run Admin-Only Local LLM + Government Registry cross-check dossier on a business profile."""
    _require_admin_dep(request)
    try:
        uuid.UUID(profile_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="profile not found") from None

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow("SELECT * FROM business_profiles WHERE id = $1::uuid", profile_id)
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")

    profile = dict(row)
    profile["extended_details"] = _decode_json_field(profile.get("extended_details"))
    profile["country_verification"] = _decode_json_field(profile.get("country_verification"))
    proofs_rows = await pool.fetch("SELECT * FROM business_proofs WHERE profile_id = $1", row["id"])
    proofs = [dict(p) for p in proofs_rows]

    base_result = await run_automated_legal_verification(profile, proofs, MEDIA_ROOT)
    dossier = await run_admin_ai_audit(
        profile,
        legal_checks=base_result.get("legal_checks") or [],
        website_check=base_result.get("website") or {},
        proofs=proofs,
    )
    merged = {**base_result, "ai_audit": dossier}
    await pool.execute(
        "UPDATE business_profiles SET auto_verified_summary = $2::jsonb, updated_at = now() WHERE id = $1::uuid",
        row["id"],
        json.dumps(merged),
    )
    return {"ai_audit": dossier, "legal_result": base_result}


@router.post("/api/v1/admin/verifications/batch-auto-verify")
async def admin_batch_auto_verify(request: Request, limit: int = Query(default=15, ge=1, le=30)) -> dict[str, Any]:
    _require_admin_dep(request)
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"processed": 0, "results": []}

    rows = await pool.fetch(
        """
        SELECT * FROM business_profiles
        WHERE verification_level IN ('self_listed', 'contact_verified')
        ORDER BY created_at DESC
        LIMIT $1
        """,
        limit,
    )
    results: list[dict[str, Any]] = []
    for row in rows:
        profile = dict(row)
        profile["extended_details"] = _decode_json_field(profile.get("extended_details"))
        profile["country_verification"] = _decode_json_field(profile.get("country_verification"))
        proofs_rows = await pool.fetch("SELECT * FROM business_proofs WHERE profile_id = $1", row["id"])
        res = await run_automated_legal_verification(profile, [dict(p) for p in proofs_rows], MEDIA_ROOT)
        await _apply_verification_result(
            pool,
            profile,
            res,
            verification_level=res["recommended_level"],
        )
        results.append(res)
    return {"processed": len(results), "results": results}


@router.post("/api/v1/admin/verifications/{profile_id}/decision")
async def admin_manual_verify_decision(
    profile_id: str,
    payload: ManualVerifyDecisionIn,
    request: Request,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    _require_admin_dep(request)
    try:
        uuid.UUID(profile_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="profile not found") from None

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow("SELECT * FROM business_profiles WHERE id = $1::uuid", profile_id)
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")

    profile = dict(row)
    summary = _decode_json_field(profile.get("auto_verified_summary"))
    summary["manual_decision"] = {
        "verification_level": payload.verification_level,
        "proof_status": payload.proof_status,
        "note": payload.note,
    }
    await _apply_verification_result(
        pool,
        profile,
        summary,
        verification_level=payload.verification_level,
        proof_status=payload.proof_status,
    )
    if payload.verification_level in ("contact_verified", "domain_verified", "registry_verified"):
        base = _base_url(request)
        background_tasks.add_task(ping_indexnow_urls, [f"{base}/b/{profile['slug']}"], base)
    if profile.get("email"):
        background_tasks.add_task(
            send_review_decision_email,
            profile["email"],
            profile["trade_name"],
            profile["slug"],
            payload.verification_level,
            payload.note,
            _base_url(request),
        )
    return {"ok": True, "verification_level": payload.verification_level, "proof_status": payload.proof_status}


@router.post("/api/v1/admin/verifications/{profile_id}/membership")
async def admin_membership_decision(
    profile_id: str,
    payload: MembershipDecisionIn,
    request: Request,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Approve or request changes on a 2-hour Free Chanikya Membership application."""
    _require_admin_dep(request)
    try:
        uuid.UUID(profile_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="profile not found") from None

    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    row = await pool.fetchrow(
        """
        UPDATE business_profiles
        SET sabha_membership_status = $2,
            membership_decided_at = now(),
            membership_review_note = $3,
            updated_at = now()
        WHERE id = $1::uuid
        RETURNING id, slug, trade_name, email, sabha_membership_status, membership_decided_at, membership_review_note
        """,
        profile_id,
        payload.decision,
        payload.note.strip() if payload.note else None,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="profile not found")
    data = dict(row)
    data["id"] = str(data["id"])
    if hasattr(data.get("membership_decided_at"), "isoformat"):
        data["membership_decided_at"] = data["membership_decided_at"].isoformat()
    if data.get("email"):
        background_tasks.add_task(
            send_review_decision_email,
            data["email"],
            data["trade_name"],
            data["slug"],
            payload.decision,
            data.get("membership_review_note"),
            _base_url(request),
        )
    return {"ok": True, "profile": data}
