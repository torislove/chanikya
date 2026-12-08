"""Mobile Phone & Business Email OTP Verification API.

Provides real 6-digit OTP verification for business phones and public business emails,
issuing signed verification proofs that unlock Verified Mobile / Verified Email badges
on Hosted Websites, Search Cards, and Chanikya Sabha posts.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import re
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.phones import normalize_phone

from .mailer import mail_delivery_configured, send_otp_email

router = APIRouter(tags=["verification"])
logger = logging.getLogger(__name__)
_MEM_OTP_FALLBACK: dict[str, dict[str, Any]] = {}

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
OTP_TTL_SECONDS = 600
MAX_OTP_ATTEMPTS = 5
_OTP_SECRET = os.environ.get("CHANIKYA_OTP_SECRET", "chanikya-local-otp-signing-key").encode("utf-8")


def _hash_otp(channel: str, target: str, code: str) -> str:
    return hmac.new(_OTP_SECRET, f"{channel}:{target}:{code}".encode(), hashlib.sha256).hexdigest()


def make_verification_token(channel: str, target: str) -> str:
    """Create a deterministic HMAC verification proof for (channel, target)."""
    return hmac.new(_OTP_SECRET, f"verified:{channel}:{target}".encode(), hashlib.sha256).hexdigest()[:40]


def verify_contact_token(channel: str, target: str | None, token: str | None, country: str = "IN") -> bool:
    if not target or not token:
        return False
    norm = _normalize_target(channel, target, country)
    if norm is None:
        return False
    expected = make_verification_token(channel, norm)
    return hmac.compare_digest(expected, token.strip())


def _normalize_target(channel: str, raw: str, country: str = "IN") -> str | None:
    cleaned = raw.strip()
    if channel == "email":
        low = cleaned.lower()
        return low if EMAIL_RE.match(low) else None
    phone = normalize_phone(cleaned, country.upper())
    if phone:
        return phone
    digits = re.sub(r"[^0-9+]", "", cleaned)
    if digits.startswith("+") and 8 <= len(digits) <= 16:
        return digits
    return None


class SendOtpIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Literal["phone", "email"]
    target: str = Field(min_length=5, max_length=200)
    country: str = Field(default="IN", min_length=2, max_length=2)
    site_slug: str | None = Field(default=None, max_length=60)


class ConfirmOtpIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Literal["phone", "email"]
    target: str = Field(min_length=5, max_length=200)
    country: str = Field(default="IN", min_length=2, max_length=2)
    code: str = Field(min_length=6, max_length=6, pattern=r"^[0-9]{6}$")
    site_slug: str | None = Field(default=None, max_length=60)


@router.post("/api/v1/verify/send-otp")
async def send_otp(payload: SendOtpIn, request: Request, background_tasks: BackgroundTasks) -> dict[str, Any]:
    norm = _normalize_target(payload.channel, payload.target, payload.country)
    if norm is None:
        detail = (
            "Enter a valid E.164 mobile number (e.g. +91 98800 11223 or +1 415 555 0192)."
            if payload.channel == "phone"
            else "Enter a valid business email address (e.g. hello@company.com)."
        )
        raise HTTPException(status_code=422, detail=detail)

    code = f"{secrets.randbelow(900000) + 100000:06d}"
    code_hash = _hash_otp(payload.channel, norm, code)
    expires_at = datetime.now(UTC) + timedelta(seconds=OTP_TTL_SECONDS)

    stored = False
    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        key = f"otp:{payload.channel}:{norm}"
        record = json.dumps({"hash": code_hash, "attempts": 0, "exp": expires_at.isoformat()})
        try:
            await redis_client.setex(key, OTP_TTL_SECONDS, record)
            stored = True
        except Exception as exc:  # noqa: BLE001
            logger.debug("redis otp store skipped: %s", exc)

    pool = getattr(request.app.state, "pool", None)
    if pool is not None:
        try:
            await pool.execute(
                """
                INSERT INTO contact_verifications (channel, target, code_hash, expires_at)
                VALUES ($1, $2, $3, $4)
                """,
                payload.channel,
                norm,
                code_hash,
                expires_at,
            )
        except Exception as exc:  # noqa: BLE001
            logger.debug("db otp insert skipped: %s", exc)

    if not stored:
        _MEM_OTP_FALLBACK[f"{payload.channel}:{norm}"] = {
            "hash": code_hash,
            "attempts": 0,
            "expires_at": expires_at,
        }

    # Production Zoho/Resend email or SMS delivery when configured; block insecure preview in production
    email_live = payload.channel == "email" and mail_delivery_configured()
    sms_live = payload.channel == "phone" and bool(os.environ.get("CHANIKYA_SMS_WEBHOOK_URL"))
    has_external_delivery = email_live or sms_live
    is_prod = os.environ.get("CHANIKYA_ENV", "").strip().lower() == "production"
    if is_prod and not has_external_delivery:
        raise HTTPException(
            status_code=422,
            detail=(
                "SMS OTP delivery is not configured yet. Please select Gmail / Email OTP "
                "or Continue with Google for instant verification."
            ),
        )
    if email_live:
        background_tasks.add_task(send_otp_email, norm, code)
    resp: dict[str, Any] = {
        "sent": True,
        "channel": payload.channel,
        "target": norm,
        "expires_in_seconds": OTP_TTL_SECONDS,
        "delivery_mode": "external" if has_external_delivery else "local_preview",
        "detail": f"6-digit verification code sent to {norm}.",
    }
    if not has_external_delivery and not is_prod:
        resp["dev_preview_code"] = code
    return resp


@router.post("/api/v1/verify/confirm-otp")
async def confirm_otp(payload: ConfirmOtpIn, request: Request) -> dict[str, Any]:
    norm = _normalize_target(payload.channel, payload.target, payload.country)
    if norm is None:
        raise HTTPException(status_code=422, detail="Invalid phone or email target.")

    expected_hash = _hash_otp(payload.channel, norm, payload.code)
    matched = False

    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        key = f"otp:{payload.channel}:{norm}"
        try:
            raw = await redis_client.get(key)
            if raw:
                data = json.loads(raw)
                attempts = int(data.get("attempts", 0))
                if attempts >= MAX_OTP_ATTEMPTS:
                    raise HTTPException(status_code=429, detail="Too many failed OTP attempts. Request a new code.")
                if hmac.compare_digest(str(data.get("hash", "")), expected_hash):
                    matched = True
                    await redis_client.delete(key)
                else:
                    data["attempts"] = attempts + 1
                    await redis_client.setex(key, OTP_TTL_SECONDS, json.dumps(data))
                    raise HTTPException(status_code=422, detail="Incorrect 6-digit verification code.")
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            logger.debug("redis otp read skipped: %s", exc)

    mem_key = f"{payload.channel}:{norm}"
    if not matched and mem_key in _MEM_OTP_FALLBACK:
        entry = _MEM_OTP_FALLBACK[mem_key]
        if entry["attempts"] >= MAX_OTP_ATTEMPTS:
            raise HTTPException(status_code=429, detail="Too many failed OTP attempts. Request a new code.")
        if entry["expires_at"] < datetime.now(UTC):
            _MEM_OTP_FALLBACK.pop(mem_key, None)
            raise HTTPException(status_code=422, detail="Verification code expired. Please request a new code.")
        if hmac.compare_digest(entry["hash"], expected_hash):
            matched = True
            _MEM_OTP_FALLBACK.pop(mem_key, None)
        else:
            entry["attempts"] += 1
            raise HTTPException(status_code=422, detail="Incorrect 6-digit verification code.")

    pool = getattr(request.app.state, "pool", None)
    if not matched and pool is not None:
        row = await pool.fetchrow(
            """
            SELECT id, code_hash, attempts, expires_at
            FROM contact_verifications
            WHERE channel = $1 AND target = $2 AND verified = false
            ORDER BY created_at DESC
            LIMIT 1
            """,
            payload.channel,
            norm,
        )
        if row is None:
            raise HTTPException(status_code=422, detail="No active OTP found. Please request a new code.")
        if row["attempts"] >= MAX_OTP_ATTEMPTS:
            raise HTTPException(status_code=429, detail="Too many failed OTP attempts. Request a new code.")
        if row["expires_at"] < datetime.now(UTC):
            raise HTTPException(status_code=422, detail="Verification code expired. Please request a new code.")
        if not hmac.compare_digest(row["code_hash"], expected_hash):
            await pool.execute("UPDATE contact_verifications SET attempts = attempts + 1 WHERE id = $1", row["id"])
            raise HTTPException(status_code=422, detail="Incorrect 6-digit verification code.")
        matched = True

    if not matched:
        raise HTTPException(status_code=422, detail="Invalid or expired verification code.")

    token = make_verification_token(payload.channel, norm)
    if pool is not None:
        try:
            await pool.execute(
                """
                UPDATE contact_verifications
                SET verified = true, verified_at = now(), verification_token = $3
                WHERE channel = $1 AND target = $2 AND verified = false
                """,
                payload.channel,
                norm,
                token,
            )
            if payload.site_slug:
                col = "phone_verified" if payload.channel == "phone" else "email_verified"
                ts_col = "phone_verified_at" if payload.channel == "phone" else "email_verified_at"
                await pool.execute(
                    f"""
                    UPDATE business_profiles
                    SET {col} = true,
                        {ts_col} = now(),
                        verification_level = CASE WHEN verification_level = 'self_listed' THEN 'contact_verified' ELSE verification_level END
                    WHERE slug = $1
                    """,
                    payload.site_slug.lower(),
                )
        except Exception as exc:  # noqa: BLE001
            logger.debug("db otp confirm update skipped: %s", exc)

    return {
        "verified": True,
        "channel": payload.channel,
        "target": norm,
        "verification_token": token,
        "detail": f"{'Mobile number' if payload.channel == 'phone' else 'Business email'} verified!",
    }
