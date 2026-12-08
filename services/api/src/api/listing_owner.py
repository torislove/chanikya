"""Browser-bound publishing authority + verified OTP account authority."""

from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
from typing import Any

from fastapi import HTTPException, Request, Response

OWNER_COOKIE = "chanikya_listing_owner"
SESSION_COOKIE = "chanikya_account_session"
COOKIE_MAX_AGE = 365 * 24 * 60 * 60
OWNER_TOKEN = re.compile(r"[A-Za-z0-9_-]{43}")
_SESSION_SECRET = os.environ.get("CHANIKYA_SESSION_SECRET", "chanikya-local-session-signing-key").encode("utf-8")


def sign_account_id(account_id: str) -> str:
    sig = hmac.new(_SESSION_SECRET, account_id.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
    return f"{account_id}.{sig}"


def read_account_id(request: Request) -> str | None:
    raw = request.cookies.get(SESSION_COOKIE, "")
    if not raw:
        auth = request.headers.get("authorization", "").strip()
        if auth.lower().startswith("bearer "):
            raw = auth[7:].strip()
    if "." not in raw:
        return None
    account_id, sig = raw.split(".", 1)
    expected = hmac.new(_SESSION_SECRET, account_id.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
    if hmac.compare_digest(sig, expected):
        return account_id
    return None


def read_owner_token(request: Request) -> str | None:
    token = request.cookies.get(OWNER_COOKIE, "")
    return token if OWNER_TOKEN.fullmatch(token) else None


def new_owner_token() -> str:
    return secrets.token_urlsafe(32)


def owner_digest(token: str) -> str:
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def remember_owner(request: Request, response: Response, token: str) -> None:
    response.set_cookie(
        OWNER_COOKIE,
        token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="strict",
    )


def owns_listing(request: Request, digest: str | None) -> bool:
    token = read_owner_token(request)
    return bool(token and digest and hmac.compare_digest(owner_digest(token), digest))


async def signed_in_account(pool: Any, request: Request) -> dict[str, Any] | None:
    account_id = read_account_id(request)
    if not account_id or pool is None:
        return None
    row = await pool.fetchrow(
        "SELECT id, channel, contact_target, email FROM chanikya_accounts WHERE id = $1::uuid",
        account_id,
    )
    return dict(row) if row else None


async def can_manage_site(pool: Any, request: Request, row: Any) -> bool:
    if owns_listing(request, row.get("publishing_owner_digest")):
        return True
    acc = await signed_in_account(pool, request)
    if not acc:
        return False
    ch = acc.get("channel")
    target = str(acc.get("contact_target") or "")
    if ch == "phone" and row.get("phone_verified") and row.get("phone") == target:
        return True
    if ch == "google" and row.get("email") and str(row["email"]).lower() == str(acc.get("email") or target).lower():
        return True
    return bool(ch == "email" and row.get("email_verified") and row.get("email") and str(row["email"]).lower() == target.lower())


async def publishing_profile(request: Request, slug: str):
    token = read_owner_token(request)
    account_id = read_account_id(request)
    if token is None and account_id is None:
        raise HTTPException(status_code=401, detail="Use the browser where you created your business listing, or sign in with your verified mobile/email.")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")

    if token is not None:
        profile = await pool.fetchrow(
            """
            SELECT id, slug, trade_name, category, city, country,
                   sabha_membership_status, membership_applied_at, membership_review_note
            FROM business_profiles
            WHERE slug = $1 AND publishing_owner_digest = $2
            """,
            slug.lower(),
            owner_digest(token),
        )
        if profile is not None:
            return pool, profile

    acc = await signed_in_account(pool, request)
    if acc:
        profile = await pool.fetchrow(
            """
            SELECT id, slug, trade_name, category, city, country,
                   sabha_membership_status, membership_applied_at, membership_review_note
            FROM business_profiles
            WHERE slug = $1
              AND (
                ($2 = 'phone' AND phone_verified = true AND phone = $3)
                OR ($2 = 'email' AND email_verified = true AND lower(email) = lower($3))
                OR ($2 = 'google' AND lower(email) = lower($3))
              )
            """,
            slug.lower(),
            acc["channel"],
            acc.get("email") or acc["contact_target"],
        )
        if profile is not None:
            return pool, profile

    raise HTTPException(status_code=403, detail="This account or browser cannot manage that business listing.")
