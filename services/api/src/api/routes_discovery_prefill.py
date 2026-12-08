"""Post-Login Scraper Auto-Prefill, Dynamic Directory Sitemap XML & Public Privacy Policy."""

from __future__ import annotations

import html
import logging
import os
from typing import Any

import httpx
from fastapi import APIRouter, Query, Request, Response
from fastapi.responses import HTMLResponse
from shared_schemas.enums import normalize_country

router = APIRouter(tags=["prefill_seo_and_privacy"])
logger = logging.getLogger(__name__)


def _scraper_url() -> str:
    return os.environ.get("SCRAPER_URL", "http://127.0.0.1:5002").rstrip("/")


def _base_url(request: Request) -> str:
    return (os.environ.get("CHANIKYA_PUBLIC_URL") or str(request.base_url)).rstrip("/")


@router.get("/api/v1/discovery/prefill-match")
async def prefill_match(
    request: Request,
    name: str = Query(min_length=2, max_length=120),
    city: str | None = Query(default=None, max_length=80),
    country: str = Query(default="IN", min_length=2, max_length=2),
) -> dict[str, Any]:
    """Match an owner's trade name + city against DB or live Scraper to auto-fill onboarding."""
    cc = normalize_country(country) or "IN"
    clean_name = name.strip()
    clean_city = (city or "").strip()
    pool = getattr(request.app.state, "pool", None)
    matches: list[dict[str, Any]] = []

    if pool is not None:
        rows = await pool.fetch(
            """
            SELECT id, name, category_id, city, country, address_line AS address, phone_e164 AS primary_phone, website,
                   ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lon
            FROM businesses
            WHERE country = $1
              AND name ILIKE '%' || $2 || '%'
              AND ($3::text = '' OR COALESCE(city, '') ILIKE '%' || $3 || '%')
            ORDER BY updated_at DESC NULLS LAST
            LIMIT 5
            """,
            cc,
            clean_name,
            clean_city,
        )
        for r in rows:
            matches.append(
                {
                    "business_id": str(r["id"]),
                    "name": r["name"],
                    "category": (r["category_id"] or "").replace("-", " ").title(),
                    "city": r["city"] or clean_city,
                    "country": r["country"],
                    "address": r["address"],
                    "phone": r["primary_phone"],
                    "website": r["website"],
                    "lat": float(r["lat"]) if r["lat"] is not None else None,
                    "lon": float(r["lon"]) if r["lon"] is not None else None,
                    "source": "directory_index",
                }
            )

    if not matches:
        try:
            q = f"{clean_name} {clean_city}".strip()
            async with httpx.AsyncClient(timeout=3.5) as client:
                res = await client.post(
                    f"{_scraper_url()}/api/v1/search",
                    json={"query": q, "countryCode": cc, "limit": 5},
                )
                if res.status_code == 200:
                    for item in (res.json().get("results") or res.json().get("businesses") or [])[:5]:
                        matches.append(
                            {
                                "business_id": None,
                                "name": item.get("name") or clean_name,
                                "category": item.get("category") or "",
                                "city": item.get("city") or clean_city,
                                "country": cc,
                                "address": item.get("address"),
                                "phone": item.get("phone"),
                                "website": item.get("website"),
                                "lat": item.get("lat"),
                                "lon": item.get("lon") or item.get("lng"),
                                "source": "live_scraper",
                            }
                        )
        except Exception as exc:  # noqa: BLE001
            logger.debug("prefill scraper fallback skipped: %s", exc)

    return {"query": clean_name, "country": cc, "matches": matches}


@router.get("/directory-sitemap.xml")
async def directory_sitemap(request: Request) -> Response:
    """Scalable XML Sitemap indexing all verified Storefronts (/b/) & Startups (/u/)."""
    base = _base_url(request)
    pool = getattr(request.app.state, "pool", None)
    urls: list[str] = [
        f"<url><loc>{html.escape(base)}/#/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>",
        f"<url><loc>{html.escape(base)}/#/categories</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>",
        f"<url><loc>{html.escape(base)}/#/showcase</loc><changefreq>daily</changefreq><priority>0.9</priority></url>",
    ]
    if pool is not None:
        sites = await pool.fetch(
            "SELECT slug, updated_at FROM business_profiles WHERE COALESCE(is_active, true) = true ORDER BY updated_at DESC LIMIT 1000"
        )
        for s in sites:
            lm = s["updated_at"].strftime("%Y-%m-%d") if s["updated_at"] else "2026-12-08"
            urls.append(
                f"<url><loc>{html.escape(base)}/b/{html.escape(s['slug'])}</loc><lastmod>{lm}</lastmod><priority>0.8</priority></url>"
            )
        pitches = await pool.fetch(
            "SELECT handle, updated_at FROM showcase_profiles WHERE is_published = true ORDER BY updated_at DESC LIMIT 500"
        )
        for p in pitches:
            lm = p["updated_at"].strftime("%Y-%m-%d") if p["updated_at"] else "2026-12-08"
            urls.append(
                f"<url><loc>{html.escape(base)}/u/{html.escape(p['handle'])}</loc><lastmod>{lm}</lastmod><priority>0.7</priority></url>"
            )

    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>"
    return Response(content=xml, media_type="application/xml")


@router.get("/privacy", response_class=HTMLResponse)
async def public_privacy_policy() -> HTMLResponse:
    """App Store, Google Play & Enterprise Trust Privacy Policy Page."""
    html_doc = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Privacy Policy & Data Safety — Chanikya (chanikya.co.in)</title>
<style>:root{color-scheme:dark;}body{font-family:system-ui,-apple-system,sans-serif;max-width:780px;margin:40px auto;padding:0 20px;line-height:1.65;background:#0b0f17;color:#f1f5f9}a{color:#f5c542}h1{font-size:1.8rem}h2{margin-top:1.6rem;font-size:1.15rem}code{background:#111827;border:1px solid #263145;padding:2px 6px;border-radius:4px}</style>
</head>
<body>
<h1>Privacy Policy &amp; Data Safety — Chanikya</h1>
<p><strong>Effective Date:</strong> December 2026 · <strong>Operator:</strong> Chanikya Business Browser (<a href="mailto:manojkadiyala8@gmail.com">manojkadiyala8@gmail.com</a>)</p>
<h2>1. Strictly Commercial &amp; Public Registry Data Only</h2>
<p>Chanikya collects only commercial contact details voluntarily submitted by business owners, doctors, startups, and angel investors (such as business name, work phone/WhatsApp, business email, GSTIN, Udyam MSME, CLRA Labour Licence, Shop &amp; Establishment Act number, FSSAI, or Council Registration). We explicitly reject and block storage of personal PAN, Aadhaar, SSN, or personal bank details.</p>
<h2>2. Authentication &amp; Cookies / Tokens</h2>
<p>Accounts signed in via Google Sign-In or Email/Mobile OTP receive a signed HTTP-only session cookie (and signed Bearer token inside our Windows, Linux, Android &amp; iOS apps) used strictly for session continuity. We never sell user data or run third-party ad trackers.</p>
<h2>3. Deletion &amp; Contact</h2>
<p>Business owners and account holders may edit or request deletion anytime via <a href="/#/contact">chanikya.co.in/#/contact</a> or by emailing <code>manojkadiyala8@gmail.com</code>.</p>
</body>
</html>"""
    return HTMLResponse(content=html_doc)
