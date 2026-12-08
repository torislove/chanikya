"""Programmatic SEO (/country/city/category), SSR Business Storefronts, E-E-A-T Pages, Robots & Sitemap Index."""

from __future__ import annotations

import html
import json
import logging
import os
import re
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, PlainTextResponse
from shared_schemas.enums import normalize_country

router = APIRouter(tags=["programmatic_and_technical_seo"])
logger = logging.getLogger(__name__)

_ISO_CC_RE = re.compile(r"^[a-z]{2}$")
_SAFE_SEGMENT_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")

_DARK_SSR_CSS = (
    ":root{color-scheme:dark;}"
    "body{font-family:system-ui,-apple-system,sans-serif;background:#0b0f17;color:#f1f5f9;"
    "max-width:960px;margin:0 auto;padding:28px 20px 64px;line-height:1.65;}"
    "a{color:#f5c542;text-decoration:none}a:hover{text-decoration:underline}"
    ".card{background:#111827;border:1px solid #263145;border-radius:16px;padding:18px;margin:14px 0}"
    ".pill{display:inline-block;background:rgba(212,175,55,0.14);border:1px solid rgba(212,175,55,0.35);"
    "color:#f5c542;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}"
    ".cta{display:inline-block;background:#d4af37;color:#0b0f17;padding:9px 18px;border-radius:999px;"
    "font-weight:700;font-size:13px;margin-top:8px}"
    ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}"
    "nav{display:flex;flex-wrap:wrap;gap:14px;padding-bottom:14px;border-bottom:1px solid #263145;margin-bottom:22px;font-size:13px}"
    "footer{margin-top:42px;padding-top:18px;border-top:1px solid #263145;font-size:12px;color:#94a3b8}"
)


def _base_url(request: Request) -> str:
    return (os.environ.get("CHANIKYA_PUBLIC_URL") or str(request.base_url)).rstrip("/")


def _slugify(val: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", val.lower()).strip("-") or "general"


def _unslug(val: str) -> str:
    return val.replace("-", " ").strip().title()


def _ssr_page(
    *,
    title: str,
    description: str,
    canonical: str,
    body_html: str,
    json_ld: dict[str, Any] | list[dict[str, Any]] | None = None,
) -> HTMLResponse:
    ld_script = (
        f'<script type="application/ld+json">{json.dumps(json_ld, ensure_ascii=False)}</script>'
        if json_ld
        else ""
    )
    doc = f"""<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0B0F17">
<meta name="robots" content="index,follow,max-image-preview:large">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description[:160])}">
<link rel="canonical" href="{html.escape(canonical)}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(description[:160])}">
<meta property="og:type" content="website">
<style>{_DARK_SSR_CSS}</style>
{ld_script}
</head>
<body>
<nav>
  <a href="/"><strong>Chanikya</strong></a>
  <a href="/#/varta">Vārtā News</a>
  <a href="/#/sabha">Sabha</a>
  <a href="/#/showcase">Startups &amp; Investors</a>
  <a href="/about">About</a>
  <a href="/editorial-policy">Editorial Policy</a>
  <a href="/contact">Contact</a>
  <a href="/privacy">Privacy</a>
</nav>
{body_html}
<footer>
  Chanikya Business Browser · Direct Trade, Verified Storefronts &amp; Zero Brokerage ·
  <a href="/sitemap-index.xml">Sitemap Index</a> · <a href="/varta/rss.xml">Vārtā RSS</a> · <a href="/privacy">Privacy</a>
</footer>
</body>
</html>"""
    return HTMLResponse(content=doc, headers={"Cache-Control": "public, s-maxage=3600"})


async def ping_indexnow_urls(urls: list[str], base_url: str) -> None:
    """Ping IndexNow (Bing, Yandex, Naver, Seznam) instantly on new approval/pitch/publish."""
    key = os.environ.get("CHANIKYA_INDEXNOW_KEY", "").strip()
    if not key or not urls:
        return
    clean_base = base_url.rstrip("/")
    host = clean_base.replace("https://", "").replace("http://", "").split("/")[0]
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                "https://api.indexnow.org/indexnow",
                json={
                    "host": host,
                    "key": key,
                    "keyLocation": f"{clean_base}/{key}.txt",
                    "urlList": urls[:50],
                },
            )
    except Exception as exc:  # noqa: BLE001
        logger.debug("indexnow ping skipped: %s", exc)


@router.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt(request: Request) -> PlainTextResponse:
    base = _base_url(request)
    txt = "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "Disallow: /*?q=",
            "Disallow: /*?sort=",
            "Disallow: /*?page=",
            "Disallow: /api/",
            f"Sitemap: {base}/sitemap-index.xml",
        ]
    )
    return PlainTextResponse(content=txt, headers={"Cache-Control": "public, s-maxage=3600"})


@router.get("/sitemap-news.xml")
async def sitemap_news_alias(request: Request) -> Response:
    from .routes_varta_seo import varta_news_sitemap

    return await varta_news_sitemap(request)


@router.get("/sitemap-index.xml")
async def sitemap_index(request: Request) -> Response:
    base = _base_url(request)
    sitemaps = [
        f"{base}/directory-sitemap.xml",
        f"{base}/seo/directory-cities-sitemap.xml",
        f"{base}/varta/sitemap.xml",
        f"{base}/varta/news-sitemap.xml",
        f"{base}/sabha/sitemap.xml",
    ]
    body = "\n".join(f"  <sitemap><loc>{html.escape(u)}</loc></sitemap>" for u in sitemaps)
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</sitemapindex>'
    return Response(content=xml, media_type="application/xml", headers={"Cache-Control": "public, s-maxage=3600"})


@router.get("/seo/directory-cities-sitemap.xml")
async def directory_cities_sitemap(request: Request) -> Response:
    base = _base_url(request)
    pool = getattr(request.app.state, "pool", None)
    urls: list[str] = []
    if pool is not None:
        rows = await pool.fetch(
            """
            SELECT country, city, category_id, count(*) AS cnt
            FROM businesses
            WHERE city IS NOT NULL AND trim(city) <> '' AND category_id IS NOT NULL
            GROUP BY country, city, category_id
            ORDER BY cnt DESC
            LIMIT 800
            """
        )
        for r in rows:
            cc = str(r["country"] or "in").lower()
            city_s = _slugify(str(r["city"]))
            cat_s = _slugify(str(r["category_id"]))
            urls.append(f"  <url><loc>{html.escape(base)}/{cc}/{city_s}/{cat_s}</loc><priority>0.8</priority></url>")
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>"
    return Response(content=xml, media_type="application/xml", headers={"Cache-Control": "public, s-maxage=3600"})


@router.get("/about", response_class=HTMLResponse)
async def ssr_about(request: Request) -> HTMLResponse:
    base = _base_url(request)
    return _ssr_page(
        title="About Chanikya — Verified Global Business, Pro & Startup Directory",
        description="Chanikya connects verified shops, doctors, solo professionals, startups, and angel investors directly with zero middlemen.",
        canonical=f"{base}/about",
        body_html=(
            "<span class='pill'>E-E-A-T Publisher Profile</span>"
            "<h1>About Chanikya Business Browser</h1>"
            "<div class='card'><p>Chanikya indexes real businesses across 19 countries &amp; 434 categories with zero paid ad slots, zero lead brokerage, and strict statutory registry verification (GSTIN, Udyam MSME, India Labour Licence, Shop Act, EIN, CRN, ABN).</p>"
            "<a class='cta' href='/#/add'>Launch Free Storefront</a></div>"
        ),
    )


@router.get("/editorial-policy", response_class=HTMLResponse)
async def ssr_editorial_policy(request: Request) -> HTMLResponse:
    base = _base_url(request)
    return _ssr_page(
        title="Editorial & Verification Policy — Chanikya Vārtā & Sabha",
        description="Official editorial standards, government registry verification workflow, and correction policy for Chanikya Vārtā.",
        canonical=f"{base}/editorial-policy",
        body_html=(
            "<span class='pill'>Google News Standards</span>"
            "<h1>Chanikya Vārtā Editorial &amp; Verification Policy</h1>"
            "<div class='card'><p>All Vārtā news dispatches, startup launches, and social briefings carry clear author attribution, publication dates, verified commercial identity checks, and zero undisclosed sponsored slots. Corrections are processed within 2 hours via our contact desk.</p></div>"
        ),
    )


@router.get("/contact", response_class=HTMLResponse)
async def ssr_contact(request: Request) -> HTMLResponse:
    base = _base_url(request)
    return _ssr_page(
        title="Contact & Support Desk — Chanikya",
        description="Reach Chanikya publisher desk for business verification, takedowns, startup pitches, or investor onboarding.",
        canonical=f"{base}/contact",
        body_html=(
            "<span class='pill'>2-Hour Review &amp; Response Desk</span>"
            "<h1>Contact Chanikya</h1>"
            "<div class='card'><p><strong>Founder &amp; Newsroom Desk:</strong> <code>founder@chanikya.co.in</code> · <code>varta@chanikya.co.in</code> · <code>manojkadiyala8@gmail.com</code></p>"
            "<a class='cta' href='/#/contact'>Open Support Ticket Online</a></div>"
        ),
    )


async def render_business_ssr(pool: Any, slug: str, base_url: str) -> HTMLResponse:
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow("SELECT * FROM business_profiles WHERE slug = $1", slug.lower())
    if row is None:
        raise HTTPException(status_code=404, detail="storefront not found")

    bp = dict(row)
    cc_lower = str(bp.get("country") or "IN").lower()
    city_s = _slugify(str(bp.get("city") or "hyderabad"))
    cat_s = _slugify(str(bp.get("category") or "general"))
    canonical = f"{base_url}/b/{bp['slug']}"

    related = await pool.fetch(
        """
        SELECT slug, trade_name, category, city
        FROM business_profiles
        WHERE country = $1 AND lower(city) = lower($2) AND slug <> $3
        ORDER BY updated_at DESC
        LIMIT 6
        """,
        bp["country"],
        bp["city"],
        bp["slug"],
    )
    rel_html = "".join(
        f"<div class='card'><a href='/b/{html.escape(r['slug'])}'><strong>{html.escape(r['trade_name'])}</strong></a><div>{html.escape(r['category'])} · {html.escape(r['city'])}</div></div>"
        for r in related
    )
    json_ld = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "name": bp["trade_name"],
        "description": bp.get("tagline") or bp.get("about") or bp["category"],
        "url": canonical,
        "telephone": bp.get("phone") or bp.get("whatsapp") or "",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": bp.get("address_line") or "",
            "addressLocality": bp["city"],
            "addressCountry": bp["country"],
        },
    }
    body_html = (
        f"<span class='pill'>{html.escape(bp['verification_level'])} · {html.escape(bp['category'])}</span>"
        f"<h1>{html.escape(bp['trade_name'])} — {html.escape(bp['city'])}, {html.escape(bp['country'])}</h1>"
        f"<div class='card'><p>{html.escape(bp.get('tagline') or bp.get('about') or '')}</p>"
        f"<p><strong>Address:</strong> {html.escape(bp.get('address_line') or bp['city'])}</p>"
        + (f"<p><strong>Phone:</strong> {html.escape(bp['phone'])}</p>" if bp.get("phone") else "")
        + f"<a class='cta' href='/#/b/{html.escape(bp['slug'])}'>Open Full Interactive Storefront →</a></div>"
        f"<p>Browse all <a href='/{cc_lower}/{city_s}/{cat_s}'>{html.escape(bp['category'])} in {html.escape(bp['city'])}</a>.</p>"
        + (f"<h2>More Verified Businesses in {html.escape(bp['city'])}</h2><div class='grid'>{rel_html}</div>" if rel_html else "")
    )
    return _ssr_page(
        title=f"{bp['trade_name']} | {bp['category']} in {bp['city']} — Chanikya",
        description=bp.get("tagline") or f"Verified storefront for {bp['trade_name']} ({bp['category']}) in {bp['city']}.",
        canonical=canonical,
        body_html=body_html,
        json_ld=json_ld,
    )


@router.get("/b/{slug}", response_class=HTMLResponse)
async def ssr_business_storefront(slug: str, request: Request) -> HTMLResponse:
    pool = getattr(request.app.state, "pool", None)
    return await render_business_ssr(pool, slug, _base_url(request))


@router.get("/{country}/{city_slug}/{category_slug}", response_class=HTMLResponse)
async def ssr_programmatic_city_category(
    country: str,
    city_slug: str,
    category_slug: str,
    request: Request,
) -> HTMLResponse:
    cc_clean = country.strip().lower()
    if not _ISO_CC_RE.match(cc_clean) or not _SAFE_SEGMENT_RE.match(city_slug) or not _SAFE_SEGMENT_RE.match(category_slug):
        raise HTTPException(status_code=404, detail="Not found")
    cc_upper = normalize_country(cc_clean)
    if not cc_upper:
        raise HTTPException(status_code=404, detail="Country not supported")

    city_label = _unslug(city_slug)
    cat_label = _unslug(category_slug)
    base = _base_url(request)
    pool = getattr(request.app.state, "pool", None)

    biz_rows: list[Any] = []
    verified_rows: list[Any] = []
    total_cnt = 0
    if pool is not None:
        total_cnt = int(
            await pool.fetchval(
                """
                SELECT count(*) FROM businesses
                WHERE country = $1 AND city ILIKE $2
                  AND (category_id ILIKE '%' || $3 || '%')
                """,
                cc_upper,
                f"%{city_label}%",
                category_slug,
            )
            or 0
        )
        biz_rows = await pool.fetch(
            """
            SELECT name, city, phone_e164 AS primary_phone, website, address_line AS address
            FROM businesses
            WHERE country = $1 AND city ILIKE $2 AND category_id ILIKE '%' || $3 || '%'
            ORDER BY updated_at DESC NULLS LAST
            LIMIT 24
            """,
            cc_upper,
            f"%{city_label}%",
            category_slug,
        )
        verified_rows = await pool.fetch(
            """
            SELECT slug, trade_name, tagline, phone, city
            FROM business_profiles
            WHERE country = $1 AND city ILIKE $2 AND (category ILIKE $3 OR category ILIKE $4)
            ORDER BY updated_at DESC
            LIMIT 12
            """,
            cc_upper,
            f"%{city_label}%",
            f"%{cat_label}%",
            f"%{category_slug}%",
        )

    all_count = max(total_cnt + len(verified_rows), len(biz_rows) + len(verified_rows))
    cards_html = "".join(
        f"<div class='card'><a href='/b/{html.escape(v['slug'])}'><strong>{html.escape(v['trade_name'])}</strong></a> · Verified Storefront<div>{html.escape(v.get('tagline') or city_label)}</div></div>"
        for v in verified_rows
    ) + "".join(
        f"<div class='card'><strong>{html.escape(b['name'])}</strong><div>{html.escape(b.get('address') or b.get('city') or city_label)}</div>"
        + (f"<div>{html.escape(b['primary_phone'])}</div>" if b.get("primary_phone") else "")
        + "</div>"
        for b in biz_rows
    )

    intro = (
        f"Explore {all_count or 'verified'} {cat_label} listings in {city_label}, {cc_upper} "
        f"with direct phone/WhatsApp contacts and zero brokerage on Chanikya."
    )
    item_list_elements = [
        {"@type": "ListItem", "position": idx + 1, "name": r["trade_name"], "url": f"{base}/b/{r['slug']}"}
        for idx, r in enumerate(verified_rows)
    ] + [
        {"@type": "ListItem", "position": len(verified_rows) + idx + 1, "name": b["name"]}
        for idx, b in enumerate(biz_rows[:12])
    ]
    faq_ld = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": f"How do I contact verified {cat_label} in {city_label} directly?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": f"Chanikya lists direct phone, WhatsApp, and website links for {cat_label} in {city_label} with zero commission or middleman fees.",
                },
            },
            {
                "@type": "Question",
                "name": f"Can my {cat_label} business in {city_label} get a free storefront?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Yes. Sign in on chanikya.co.in/#/login and claim or publish a free business storefront and subdomain in under 2 minutes.",
                },
            },
        ],
    }
    item_ld = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": f"{cat_label} in {city_label}, {cc_upper}",
        "itemListElement": item_list_elements,
    }
    nearby_html = " · ".join(
        f"<a href='/{cc_clean}/{_slugify(c)}/{category_slug}'>{html.escape(c)}</a>"
        for c in ("Hyderabad", "Bengaluru", "Mumbai", "Delhi", "Chennai", "Pune")
        if c.lower() != city_label.lower()
    )
    empty_card = '<div class="card">Be the first verified business to list here via <a href="/#/add">Create Free Storefront</a>.</div>'
    grid_content = cards_html or empty_card
    body_html = (
        f"<span class='pill'>{cc_upper} · {html.escape(city_label)} · {html.escape(cat_label)}</span>"
        f"<h1>Verified {html.escape(cat_label)} in {html.escape(city_label)}, {cc_upper}</h1>"
        f"<div class='card'><p>{html.escape(intro)}</p>"
        f"<a class='cta' href='/#/search'>Search All {html.escape(cat_label)} Interactively →</a></div>"
        f"<div class='grid'>{grid_content}</div>"
        f"<div class='card'><strong>FAQ:</strong> How does Chanikya verify {html.escape(cat_label)} in {html.escape(city_label)}? Government registry checks (GSTIN, Labour Licence, Udyam) and direct contact verification with zero lead selling.</div>"
        f"<p><strong>Nearby Cities:</strong> {nearby_html}</p>"
    )
    return _ssr_page(
        title=f"{cat_label} in {city_label}, {cc_upper} — Direct Contacts | Chanikya",
        description=intro,
        canonical=f"{base}/{cc_clean}/{city_slug}/{category_slug}",
        body_html=body_html,
        json_ld=[item_ld, faq_ld],
    )
