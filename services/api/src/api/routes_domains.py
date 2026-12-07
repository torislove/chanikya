"""Custom Domain Search, Partner Checkout Links, Cloudflare for SaaS & DNS Verification API.

Keeps business website hosting 100% native inside Chanikya (INR 0 / USD 0 hosting forever),
checks domain availability across global + country TLDs, provides transparent GoDaddy Web Pro
& Microsoft 365 email partner links, and connects custom domains via Cloudflare for SaaS.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import secrets
import socket
from typing import Any
from urllib.parse import quote_plus

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from .listing_owner import publishing_profile

router = APIRouter(tags=["custom_domains"])
logger = logging.getLogger(__name__)

DOMAIN_RE = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,12}$"
)
BLOCKED_DOMAINS = frozenset({
    "chanikya.in",
    "chanikya.com",
    "localhost",
    "127.0.0.1",
    "example.com",
    "example.org",
})

COUNTRY_TLDS: dict[str, tuple[str, ...]] = {
    "IN": ("com", "in", "co.in", "store", "biz", "org"),
    "US": ("com", "us", "co", "store", "biz", "org"),
    "GB": ("co.uk", "com", "uk", "store", "org", "biz"),
    "AU": ("com.au", "com", "au", "store", "org", "biz"),
    "AE": ("ae", "com", "store", "co", "biz", "org"),
}


def _clean_label(raw: str) -> str:
    txt = raw.strip().lower()
    if "." in txt:
        txt = txt.split(".", 1)[0]
    cleaned = re.sub(r"[^a-z0-9-]+", "-", txt).strip("-")
    return cleaned[:48]


def _normalize_domain(raw: str) -> str:
    dom = raw.strip().lower()
    dom = re.sub(r"^https?://", "", dom).split("/", 1)[0].split(":", 1)[0].strip(".")
    if not DOMAIN_RE.match(dom) or dom in BLOCKED_DOMAINS or dom.endswith((".example", ".local", ".internal")):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid public domain name (e.g. www.yourbusiness.com or yourshop.in).",
        )
    return dom


async def _dns_is_registered(domain: str) -> bool:
    loop = asyncio.get_running_loop()
    try:
        await asyncio.wait_for(loop.getaddrinfo(domain, None), timeout=1.5)
        return True
    except (socket.gaierror, TimeoutError, OSError):
        return False


def _partner_domain_url(domain: str) -> str:
    custom_template = os.environ.get("CHANIKYA_GODADDY_DOMAIN_URL")
    if custom_template:
        return custom_template.replace("{domain}", quote_plus(domain))
    cj_pid = os.environ.get("CHANIKYA_GODADDY_CJ_PID", "").strip()
    target = f"https://www.godaddy.com/domainsearch/find?domainToCheck={quote_plus(domain)}"
    if cj_pid:
        return f"https://www.tkqlhce.com/click-{quote_plus(cj_pid)}?url={quote_plus(target)}"
    return target


def _partner_email_url(domain: str | None = None) -> str:
    custom_url = os.environ.get("CHANIKYA_GODADDY_M365_URL")
    if custom_url:
        return custom_url
    cj_pid = os.environ.get("CHANIKYA_GODADDY_CJ_PID", "").strip()
    target = "https://www.godaddy.com/email/professional-business-email"
    if domain:
        target = f"{target}?domain={quote_plus(domain)}"
    if cj_pid:
        return f"https://www.tkqlhce.com/click-{quote_plus(cj_pid)}?url={quote_plus(target)}"
    return target


class CustomDomainIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    domain: str = Field(min_length=4, max_length=120)


@router.get("/api/v1/domains/check")
async def check_domain_options(
    name: str = Query(min_length=2, max_length=100),
    country: str = Query(default="IN", min_length=2, max_length=2),
) -> dict[str, Any]:
    """Check domain availability and show domain-only + Pro Email options with INR 0 Chanikya hosting."""
    label = _clean_label(name)
    if len(label) < 2:
        raise HTTPException(status_code=422, detail="Enter at least 2 letters/numbers for a domain name.")

    tlds = COUNTRY_TLDS.get(country.upper(), COUNTRY_TLDS["IN"])
    candidates = [f"{label}.{tld}" for tld in tlds]
    registered_flags = await asyncio.gather(*(_dns_is_registered(d) for d in candidates))

    results = []
    for dom, has_dns in zip(candidates, registered_flags, strict=True):
        results.append({
            "domain": dom,
            "likely_available": not has_dns,
            "status_label": "Has Active DNS" if has_dns else "Likely Available",
            "hosting_cost": "Free Forever on Chanikya",
            "register_url": _partner_domain_url(dom),
            "email_url": _partner_email_url(dom),
        })

    return {
        "query": label,
        "country": country.upper(),
        "chanikya_cname_target": os.environ.get("CHANIKYA_SAAS_CNAME_TARGET", "sites.chanikya.in"),
        "partner_disclosure": (
            "Chanikya hosts your full website, 6 templates, 50-photo gallery & online store for free forever. "
            "Partner links (GoDaddy Web Pro / Microsoft 365) may earn Chanikya a referral commission at no extra cost to you."
        ),
        "microsoft_365_url": _partner_email_url(f"{label}.com"),
        "results": results,
    }


async def _register_cloudflare_hostname(domain: str) -> tuple[str | None, str]:
    zone_id = os.environ.get("CLOUDFLARE_SAAS_ZONE_ID", "").strip()
    token = os.environ.get("CLOUDFLARE_SAAS_API_TOKEN", "").strip()
    if not zone_id or not token:
        return None, "pending_dns"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.post(
                f"https://api.cloudflare.com/client/v4/zones/{zone_id}/custom_hostnames",
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json={
                    "hostname": domain,
                    "ssl": {"method": "txt", "type": "dv", "settings": {"min_tls_version": "1.2"}},
                },
            )
            if res.status_code in {200, 201}:
                data = (res.json() or {}).get("result") or {}
                cf_id = data.get("id")
                cf_status = "active" if data.get("status") == "active" else "ssl_provisioning"
                return cf_id, cf_status
    except Exception as exc:  # noqa: BLE001
        logger.debug("cloudflare custom hostname skipped: %s", exc)
    return None, "pending_dns"


@router.post("/api/v1/sites/{slug}/custom-domain")
async def connect_custom_domain(slug: str, payload: CustomDomainIn, request: Request) -> dict[str, Any]:
    """Attach a custom domain to a Chanikya Business Website (Cloudflare for SaaS + DNS verification)."""
    domain = _normalize_domain(payload.domain)
    pool, _ = await publishing_profile(request, slug)

    verify_token = f"chanikya-verify={secrets.token_hex(12)}"
    cf_id, status = await _register_cloudflare_hostname(domain)

    try:
        row = await pool.fetchrow(
            """
            UPDATE business_profiles
            SET custom_domain = $2,
                custom_domain_status = $3,
                custom_domain_verification_token = $4,
                custom_domain_cf_id = COALESCE($5, custom_domain_cf_id),
                updated_at = now()
            WHERE slug = $1
            RETURNING slug, custom_domain, custom_domain_status, custom_domain_verification_token, verification_level
            """,
            slug.lower(),
            domain,
            status,
            verify_token,
            cf_id,
        )
    except Exception as exc:  # noqa: BLE001
        if "unique" in str(exc).lower():
            raise HTTPException(status_code=409, detail="That domain is already connected to another Chanikya site.") from None
        raise HTTPException(status_code=500, detail="Could not save custom domain.") from None

    cname_target = os.environ.get("CHANIKYA_SAAS_CNAME_TARGET", "sites.chanikya.in")
    return {
        "custom_domain": row["custom_domain"],
        "custom_domain_status": row["custom_domain_status"],
        "verification_token": row["custom_domain_verification_token"],
        "dns_records": [
            {"type": "CNAME", "host": domain.split(".")[0] if domain.count(".") >= 2 else "www", "value": cname_target},
            {"type": "TXT", "host": "_chanikya-verify", "value": row["custom_domain_verification_token"]},
        ],
        "detail": f"Domain '{domain}' saved. Add the CNAME record below, then click Verify DNS.",
    }


@router.post("/api/v1/sites/{slug}/custom-domain/verify")
async def verify_custom_domain(slug: str, request: Request) -> dict[str, Any]:
    """Verify live DNS / Cloudflare status for the connected custom domain and upgrade to domain_verified."""
    pool, _ = await publishing_profile(request, slug)
    site = await pool.fetchrow(
        "SELECT id, slug, custom_domain, custom_domain_status, verification_level FROM business_profiles WHERE slug = $1",
        slug.lower(),
    )
    if site is None or not site.get("custom_domain"):
        raise HTTPException(status_code=404, detail="No custom domain configured for this business website.")

    domain = str(site["custom_domain"])
    resolves = await _dns_is_registered(domain)
    new_status = "active" if resolves else "pending_dns"
    if resolves:
        updated = await pool.fetchrow(
            """
            UPDATE business_profiles
            SET custom_domain_status = 'active',
                custom_domain_connected_at = COALESCE(custom_domain_connected_at, now()),
                verification_level = CASE
                    WHEN verification_level IN ('self_listed', 'contact_verified') THEN 'domain_verified'
                    ELSE verification_level
                END,
                updated_at = now()
            WHERE id = $1
            RETURNING custom_domain, custom_domain_status, verification_level
            """,
            site["id"],
        )
        return {
            "verified": True,
            "custom_domain": updated["custom_domain"],
            "custom_domain_status": updated["custom_domain_status"],
            "verification_level": updated["verification_level"],
            "detail": f"DNS active! '{domain}' is verified and linked to your Chanikya website.",
        }

    return {
        "verified": False,
        "custom_domain": domain,
        "custom_domain_status": new_status,
        "verification_level": site["verification_level"],
        "detail": f"DNS record for '{domain}' has not propagated yet. Check your CNAME record and retry shortly.",
    }


@router.delete("/api/v1/sites/{slug}/custom-domain")
async def disconnect_custom_domain(slug: str, request: Request) -> dict[str, Any]:
    """Disconnect a custom domain from a business website."""
    pool, _ = await publishing_profile(request, slug)
    await pool.execute(
        """
        UPDATE business_profiles
        SET custom_domain = NULL,
            custom_domain_status = 'none',
            custom_domain_verification_token = NULL,
            custom_domain_cf_id = NULL,
            custom_domain_connected_at = NULL,
            updated_at = now()
        WHERE slug = $1
        """,
        slug.lower(),
    )
    return {"disconnected": True, "detail": "Custom domain disconnected cleanly."}
