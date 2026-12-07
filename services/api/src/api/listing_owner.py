"""Browser-bound publishing authority for newly created listings."""

import hashlib
import hmac
import re
import secrets

from fastapi import HTTPException, Request, Response

OWNER_COOKIE = "chanikya_listing_owner"
COOKIE_MAX_AGE = 365 * 24 * 60 * 60
OWNER_TOKEN = re.compile(r"[A-Za-z0-9_-]{43}")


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


async def publishing_profile(request: Request, slug: str):
    token = read_owner_token(request)
    if token is None:
        raise HTTPException(status_code=401, detail="Use the browser where you created your business listing.")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    profile = await pool.fetchrow(
        """
        SELECT id, slug, trade_name, category, city, country
        FROM business_profiles
        WHERE slug = $1 AND publishing_owner_digest = $2
        """,
        slug.lower(),
        owner_digest(token),
    )
    if profile is None:
        raise HTTPException(status_code=403, detail="This browser cannot manage that business listing.")
    return pool, profile
