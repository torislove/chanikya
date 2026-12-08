"""Seamless Mobile/Email OTP Sign-In, Session Management & Visual Interest Preferences."""

from __future__ import annotations

import json
import os
from typing import Any, Literal

import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from .listing_owner import (
    SESSION_COOKIE,
    owner_digest,
    read_account_id,
    read_owner_token,
    sign_account_id,
)
from .mailer import send_welcome_registration_email
from .routes_business_site import _check_no_pii, _pool_or_503
from .routes_programmatic_seo import _base_url
from .routes_verify import _normalize_target, verify_contact_token

router = APIRouter(tags=["auth"])


class OtpLoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Literal["phone", "email"]
    target: str = Field(min_length=5, max_length=200)
    country: str = Field(default="IN", min_length=2, max_length=2)
    verification_token: str = Field(min_length=12, max_length=80)
    display_name: str = Field(min_length=2, max_length=120)
    role_type: Literal["buyer", "business", "professional", "startup", "investor"] = "business"
    interests: list[str] = Field(default_factory=list, max_length=24)


class InterestsUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    interests: list[str] = Field(default_factory=list, max_length=24)
    subscriber_id: str | None = Field(default=None, max_length=80)


class GoogleLoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    credential: str = Field(min_length=20, max_length=4096)
    role_type: Literal["buyer", "business", "professional", "startup", "investor"] = "business"


def _configured_google_client_ids() -> list[str]:
    raw = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
    return [cid.strip() for cid in raw.split(",") if cid.strip()]


async def verify_google_id_token(id_token: str) -> dict[str, Any]:
    """Verify Google OAuth ID token against Google's tokeninfo endpoint."""
    client_ids = _configured_google_client_ids()
    if not client_ids:
        raise HTTPException(status_code=503, detail="Google Sign-In is not configured on this server.")
    async with httpx.AsyncClient(timeout=6.0) as client:
        res = await client.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
        )
    if not res.is_success:
        raise HTTPException(status_code=401, detail="Invalid or expired Google Sign-In token.")
    data = res.json()
    if str(data.get("aud") or "") not in client_ids:
        raise HTTPException(status_code=401, detail="Google Sign-In token audience mismatch.")
    if str(data.get("email_verified") or "").lower() != "true" or not data.get("email"):
        raise HTTPException(status_code=401, detail="Google account email must be verified.")
    return data


@router.get("/api/v1/auth/providers")
async def auth_providers() -> dict[str, Any]:
    client_ids = _configured_google_client_ids()
    return {
        "google_enabled": bool(client_ids),
        "google_client_id": client_ids[0] if client_ids else None,
        "otp_enabled": True,
    }


@router.post("/api/v1/auth/google")
async def google_login(
    payload: GoogleLoginIn,
    request: Request,
    response: Response,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Verify Google ID token and sign in or create persistent Chanikya account cleanly."""
    info = await verify_google_id_token(payload.credential)
    email = str(info["email"]).strip().lower()
    sub = str(info.get("sub") or email)[:160]
    name = str(info.get("name") or email.split("@", 1)[0]).strip()[:120] or "Chanikya Member"
    avatar_url = str(info.get("picture") or "")[:500] or None

    pool = _pool_or_503(request)
    row = await pool.fetchrow(
        """
        INSERT INTO chanikya_accounts (
            display_name, role_type, channel, contact_target, google_sub, email, avatar_url, last_seen_at
        )
        VALUES ($1, $2, 'google', $3, $4, $3, $5, now())
        ON CONFLICT (contact_target) DO UPDATE
        SET display_name = EXCLUDED.display_name,
            google_sub = COALESCE(EXCLUDED.google_sub, chanikya_accounts.google_sub),
            email = COALESCE(EXCLUDED.email, chanikya_accounts.email),
            avatar_url = COALESCE(EXCLUDED.avatar_url, chanikya_accounts.avatar_url),
            last_seen_at = now()
        RETURNING *
        """,
        name,
        payload.role_type,
        email,
        sub,
        avatar_url,
    )
    account = _serialize_account(row)
    signed = sign_account_id(account["id"])
    response.set_cookie(
        SESSION_COOKIE,
        signed,
        max_age=180 * 24 * 60 * 60,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="lax",
    )
    linked_sites = await _fetch_linked_sites(pool, "google", email, None)
    background_tasks.add_task(
        send_welcome_registration_email, email, account["display_name"], account["role_type"], _base_url(request)
    )
    return {
        "signed_in": True,
        "session_token": signed,
        "account": account,
        "linked_businesses": linked_sites,
        "detail": f"Signed in with Google as {account['display_name']}!",
    }


async def _fetch_linked_sites(pool: Any, channel: str | None, target: str | None, digest: str | None) -> list[dict[str, Any]]:
    rows = await pool.fetch(
        """
        SELECT slug, trade_name, category, city, country, logo_url, template_key,
               verification_level, sabha_membership_status, membership_applied_at, membership_review_note
        FROM business_profiles
        WHERE ($1 = 'phone' AND phone = $2 AND phone_verified = true)
           OR ($1 IN ('email', 'google') AND lower(email) = lower($2))
           OR ($3::text IS NOT NULL AND publishing_owner_digest = $3)
        ORDER BY created_at DESC
        LIMIT 12
        """,
        channel or "",
        target or "",
        digest,
    )
    out: list[dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        if d.get("membership_applied_at") and hasattr(d["membership_applied_at"], "isoformat"):
            d["membership_applied_at"] = d["membership_applied_at"].isoformat()
        out.append(d)
    return out


def _serialize_account(row: Any) -> dict[str, Any]:
    data = dict(row)
    data["id"] = str(data["id"])
    if isinstance(data.get("interests"), str):
        try:
            data["interests"] = json.loads(data["interests"])
        except Exception:  # noqa: BLE001
            data["interests"] = []
    for k in ("created_at", "last_seen_at"):
        if data.get(k) is not None and hasattr(data[k], "isoformat"):
            data[k] = data[k].isoformat()
    return data


@router.post("/api/v1/auth/otp-login")
async def otp_login(
    payload: OtpLoginIn,
    request: Request,
    response: Response,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Verify OTP proof token and create/resume persistent Chanikya Account across web & desktop."""
    _check_no_pii(payload.display_name, payload.interests)
    if not verify_contact_token(payload.channel, payload.target, payload.verification_token, payload.country):
        raise HTTPException(status_code=401, detail="Invalid or expired contact verification token.")

    norm = _normalize_target(payload.channel, payload.target, payload.country)
    if norm is None:
        raise HTTPException(status_code=422, detail="Invalid contact target.")

    pool = _pool_or_503(request)
    clean_interests = [str(i).strip()[:60] for i in payload.interests if str(i).strip()][:24]
    row = await pool.fetchrow(
        """
        INSERT INTO chanikya_accounts (display_name, role_type, channel, contact_target, interests, last_seen_at)
        VALUES ($1, $2, $3, $4, $5::jsonb, now())
        ON CONFLICT (contact_target) DO UPDATE
        SET display_name = EXCLUDED.display_name,
            role_type = EXCLUDED.role_type,
            last_seen_at = now(),
            interests = CASE
                WHEN jsonb_array_length(EXCLUDED.interests) > 0 THEN EXCLUDED.interests
                ELSE chanikya_accounts.interests
            END
        RETURNING *
        """,
        payload.display_name.strip(),
        payload.role_type,
        payload.channel,
        norm,
        json.dumps(clean_interests),
    )
    account = _serialize_account(row)

    signed = sign_account_id(account["id"])
    response.set_cookie(
        SESSION_COOKIE,
        signed,
        max_age=180 * 24 * 60 * 60,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="lax",
    )

    linked_sites = await _fetch_linked_sites(pool, payload.channel, norm, None)
    if payload.channel == "email":
        background_tasks.add_task(
            send_welcome_registration_email, norm, account["display_name"], account["role_type"], _base_url(request)
        )
    return {
        "signed_in": True,
        "session_token": signed,
        "account": account,
        "linked_businesses": linked_sites,
        "detail": f"Welcome back, {account['display_name']}!",
    }


@router.get("/api/v1/auth/me")
async def auth_me(request: Request) -> dict[str, Any]:
    """Return current signed-in Chanikya account plus any browser-owned or contact-linked businesses."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"signed_in": False, "account": None, "linked_businesses": []}

    account_id = read_account_id(request)
    owner_tok = read_owner_token(request)
    digest = owner_digest(owner_tok) if owner_tok else None

    account = None
    if account_id:
        row = await pool.fetchrow("SELECT * FROM chanikya_accounts WHERE id = $1::uuid", account_id)
        if row:
            account = _serialize_account(row)

    linked_rows: list[dict[str, Any]] = []
    if account or digest:
        linked_rows = await _fetch_linked_sites(
            pool,
            account["channel"] if account else None,
            account["contact_target"] if account else None,
            digest,
        )

    return {
        "signed_in": account is not None,
        "account": account,
        "linked_businesses": linked_rows,
    }


@router.put("/api/v1/auth/interests")
async def update_interests(payload: InterestsUpdateIn, request: Request) -> dict[str, Any]:
    """Save visual icon interests for the user & sync into Chanikya Sabha subscriptions."""
    _check_no_pii(payload.interests)
    clean_interests = list(dict.fromkeys(str(i).strip()[:60] for i in payload.interests if str(i).strip()))[:24]
    pool = _pool_or_503(request)
    account_id = read_account_id(request)
    if account_id:
        await pool.execute(
            "UPDATE chanikya_accounts SET interests = $2::jsonb, last_seen_at = now() WHERE id = $1::uuid",
            account_id,
            json.dumps(clean_interests),
        )
    if payload.subscriber_id:
        sub_id = payload.subscriber_id.strip()[:80]
        await pool.execute("DELETE FROM sabha_category_subscriptions WHERE subscriber_id = $1", sub_id)
        for cat_name in clean_interests:
            cat_id = cat_name.lower().replace(" ", "-")[:80]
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
    return {"interests": clean_interests, "saved": True}


@router.post("/api/v1/auth/logout")
async def auth_logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(SESSION_COOKIE)
    return {"signed_in": False}
