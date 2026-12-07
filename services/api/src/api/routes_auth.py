"""Seamless Mobile/Email OTP Sign-In, Session Management & Visual Interest Preferences."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from .listing_owner import owner_digest, read_owner_token
from .routes_business_site import _check_no_pii, _pool_or_503
from .routes_verify import _normalize_target, verify_contact_token

router = APIRouter(tags=["auth"])

SESSION_COOKIE = "chanikya_account_session"
_SESSION_SECRET = os.environ.get("CHANIKYA_SESSION_SECRET", "chanikya-local-session-signing-key").encode("utf-8")


def _sign_account_id(account_id: str) -> str:
    sig = hmac.new(_SESSION_SECRET, account_id.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
    return f"{account_id}.{sig}"


def read_account_id(request: Request) -> str | None:
    raw = request.cookies.get(SESSION_COOKIE, "")
    if "." not in raw:
        return None
    account_id, sig = raw.split(".", 1)
    expected = hmac.new(_SESSION_SECRET, account_id.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
    if hmac.compare_digest(sig, expected):
        return account_id
    return None


class OtpLoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Literal["phone", "email"]
    target: str = Field(min_length=5, max_length=200)
    country: str = Field(default="IN", min_length=2, max_length=2)
    verification_token: str = Field(min_length=12, max_length=80)
    display_name: str = Field(min_length=2, max_length=120)
    role_type: Literal["buyer", "business", "professional"] = "business"
    interests: list[str] = Field(default_factory=list, max_length=24)


class InterestsUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    interests: list[str] = Field(default_factory=list, max_length=24)
    subscriber_id: str | None = Field(default=None, max_length=80)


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
async def otp_login(payload: OtpLoginIn, request: Request, response: Response) -> dict[str, Any]:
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

    signed = _sign_account_id(account["id"])
    response.set_cookie(
        SESSION_COOKIE,
        signed,
        max_age=180 * 24 * 60 * 60,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="lax",
    )

    linked_sites = await pool.fetch(
        """
        SELECT slug, trade_name, category, city, country, logo_url
        FROM business_profiles
        WHERE ($1 = 'phone' AND phone = $2 AND phone_verified = true)
           OR ($1 = 'email' AND lower(email) = lower($2) AND email_verified = true)
        ORDER BY created_at DESC
        LIMIT 12
        """,
        payload.channel,
        norm,
    )
    return {
        "signed_in": True,
        "account": account,
        "linked_businesses": [dict(s) for s in linked_sites],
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

    linked_rows: list[Any] = []
    if account:
        linked_rows = await pool.fetch(
            """
            SELECT slug, trade_name, category, city, country, logo_url
            FROM business_profiles
            WHERE ($1 = 'phone' AND phone = $2 AND phone_verified = true)
               OR ($1 = 'email' AND lower(email) = lower($2) AND email_verified = true)
               OR ($3::text IS NOT NULL AND publishing_owner_digest = $3)
            ORDER BY created_at DESC
            LIMIT 12
            """,
            account["channel"],
            account["contact_target"],
            digest,
        )
    elif digest:
        linked_rows = await pool.fetch(
            """
            SELECT slug, trade_name, category, city, country, logo_url
            FROM business_profiles
            WHERE publishing_owner_digest = $1
            ORDER BY created_at DESC
            LIMIT 12
            """,
            digest,
        )

    return {
        "signed_in": account is not None,
        "account": account,
        "linked_businesses": [dict(r) for r in linked_rows],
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
