"""Zero-Bloat Cloudflare R2 (S3-Compatible) Object Storage & Lead Backup Adapter.

When R2_ENDPOINT_URL, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY
are configured, uploaded media (storefront WebP photos, proof PDFs, Varta covers,
installers) and compressed lead/DB archives persist on Cloudflare R2 ($0 / 10 GB,
zero egress fees) cleanly via AWS SigV4 + httpx. Falls back to local MEDIA_ROOT in dev.
"""

from __future__ import annotations

import gzip
import hashlib
import hmac
import json
import logging
import os
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlparse

import httpx

logger = logging.getLogger(__name__)


def r2_is_configured() -> bool:
    return all(
        bool(os.environ.get(k, "").strip())
        for k in ("R2_ENDPOINT_URL", "R2_BUCKET_NAME", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY")
    )


def r2_status_summary() -> dict[str, Any]:
    return {
        "configured": r2_is_configured(),
        "bucket": os.environ.get("R2_BUCKET_NAME", "").strip() or None,
        "public_base_url": os.environ.get("R2_PUBLIC_BASE_URL", "").strip() or None,
        "free_tier_gb": 10,
        "egress_fee": "$0 (Zero Egress)",
    }


def _sign_v4_headers(
    method: str,
    endpoint_url: str,
    bucket: str,
    object_key: str,
    payload: bytes,
    content_type: str,
) -> tuple[str, dict[str, str]]:
    access_key = os.environ["R2_ACCESS_KEY_ID"].strip()
    secret_key = os.environ["R2_SECRET_ACCESS_KEY"].strip()
    region = os.environ.get("R2_REGION", "auto").strip() or "auto"
    service = "s3"

    parsed = urlparse(endpoint_url.rstrip("/"))
    host = parsed.netloc
    clean_key = object_key.lstrip("/")
    canonical_uri = f"/{quote(bucket, safe='')}/{quote(clean_key, safe='/')}"
    target_url = f"{parsed.scheme}://{host}{canonical_uri}"

    now = datetime.now(UTC)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(payload).hexdigest()

    canonical_headers = (
        f"content-type:{content_type}\n"
        f"host:{host}\n"
        f"x-amz-content-sha256:{payload_hash}\n"
        f"x-amz-date:{amz_date}\n"
    )
    signed_headers = "content-type;host;x-amz-content-sha256;x-amz-date"
    canonical_request = (
        f"{method.upper()}\n{canonical_uri}\n\n{canonical_headers}\n{signed_headers}\n{payload_hash}"
    )
    credential_scope = f"{date_stamp}/{region}/{service}/aws4_request"
    sts_hash = hashlib.sha256(canonical_request.encode("utf-8")).hexdigest()
    string_to_sign = f"AWS4-HMAC-SHA256\n{amz_date}\n{credential_scope}\n{sts_hash}"

    def _hmac(key: bytes, msg: str) -> bytes:
        return hmac.new(key, msg.encode(), hashlib.sha256).digest()

    signing_key = _hmac(
        _hmac(_hmac(_hmac(f"AWS4{secret_key}".encode(), date_stamp), region), service),
        "aws4_request",
    )
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    auth = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    headers = {
        "Content-Type": content_type,
        "Host": host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
        "Authorization": auth,
    }
    return target_url, headers


async def upload_bytes_to_r2(object_key: str, data: bytes, content_type: str = "application/octet-stream") -> str | None:
    if not r2_is_configured():
        return None
    endpoint = os.environ["R2_ENDPOINT_URL"].strip()
    bucket = os.environ["R2_BUCKET_NAME"].strip()
    url, headers = _sign_v4_headers("PUT", endpoint, bucket, object_key, data, content_type)
    async with httpx.AsyncClient(timeout=25.0) as client:
        res = await client.put(url, content=data, headers=headers)
        res.raise_for_status()

    public_base = os.environ.get("R2_PUBLIC_BASE_URL", "").strip().rstrip("/")
    clean_key = object_key.lstrip("/")
    if public_base:
        return f"{public_base}/{clean_key}"
    return f"{endpoint.rstrip('/')}/{bucket}/{clean_key}"


async def persist_media_bytes(
    rel_key: str,
    local_path: Path,
    data: bytes,
    content_type: str = "application/octet-stream",
) -> str:
    """Persist bytes to Cloudflare R2 when active (zero ephemeral data loss), else write local disk."""
    clean_rel = rel_key.lstrip("/")
    if r2_is_configured():
        try:
            r2_url = await upload_bytes_to_r2(clean_rel, data, content_type)
            if r2_url:
                return r2_url
        except Exception as exc:  # noqa: BLE001
            logger.warning("R2 upload failed (%s); falling back to local disk", exc)

    local_path.parent.mkdir(parents=True, exist_ok=True)
    local_path.write_bytes(data)
    return f"/media/{clean_rel}"


async def backup_leads_and_orders_to_r2(pool: Any) -> dict[str, Any]:
    """Export commercial storefront inquiries, contact tickets & Rs 200 pitch orders as gzipped JSON."""
    if pool is None:
        return {"ok": False, "detail": "database unavailable"}

    inquiries = await pool.fetch(
        """
        SELECT id::text, profile_id::text, buyer_name, buyer_contact, quantity,
               inquiry_type, status, created_at
        FROM store_inquiries
        ORDER BY created_at DESC
        LIMIT 5000
        """
    )
    contacts = await pool.fetch(
        """
        SELECT id::text, ticket_code, sender_name, subject_category, city, country, status, created_at
        FROM contact_inquiries
        ORDER BY created_at DESC
        LIMIT 5000
        """
    )
    pitch_orders = await pool.fetch(
        """
        SELECT id::text, handle, startup_name, amount_paise, payment_channel, payment_status, created_at
        FROM startup_pitch_orders
        ORDER BY created_at DESC
        LIMIT 2000
        """
    )

    def _ser(rows: list[Any]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for r in rows:
            item = dict(r)
            for k, v in list(item.items()):
                if hasattr(v, "isoformat"):
                    item[k] = v.isoformat()
            out.append(item)
        return out

    snapshot = {
        "exported_at": datetime.now(UTC).isoformat(),
        "store_inquiries_count": len(inquiries),
        "contact_inquiries_count": len(contacts),
        "startup_pitch_orders_count": len(pitch_orders),
        "store_inquiries": _ser(inquiries),
        "contact_inquiries": _ser(contacts),
        "startup_pitch_orders": _ser(pitch_orders),
    }
    gz_bytes = gzip.compress(json.dumps(snapshot, ensure_ascii=False).encode("utf-8"))
    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    rel_key = f"backups/leads-snapshot-{stamp}.json.gz"

    if r2_is_configured():
        url = await upload_bytes_to_r2(rel_key, gz_bytes, "application/gzip")
        return {
            "ok": True,
            "destination": "cloudflare_r2",
            "object_key": rel_key,
            "url": url,
            "bytes_compressed": len(gz_bytes),
            "counts": {
                "store_inquiries": len(inquiries),
                "contact_inquiries": len(contacts),
                "startup_pitch_orders": len(pitch_orders),
            },
        }

    return {
        "ok": True,
        "destination": "preview_only_no_r2_env",
        "object_key": rel_key,
        "bytes_compressed": len(gz_bytes),
        "counts": {
            "store_inquiries": len(inquiries),
            "contact_inquiries": len(contacts),
            "startup_pitch_orders": len(pitch_orders),
        },
        "detail": "Snapshot prepared cleanly. Set R2_ENDPOINT_URL, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY to upload to Cloudflare R2.",
    }
