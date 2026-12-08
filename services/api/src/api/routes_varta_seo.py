"""Google News, Google Discover, Bing IndexNow, RSS 2.0, SSR Permalinks & E-E-A-T Trust Pages for Chanikya Varta."""

from __future__ import annotations

import html
import json
import logging
import os
from datetime import UTC, datetime, timedelta
from email.utils import format_datetime
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, PlainTextResponse, Response

from .routes_varta import _serialize_article

logger = logging.getLogger(__name__)

router = APIRouter(tags=["varta_seo"])


def _public_base(request: Request | None = None) -> str:
    env_base = os.environ.get("CHANIKYA_PUBLIC_BASE_URL", "").strip().rstrip("/")
    if env_base:
        return env_base
    if request is not None:
        return str(request.base_url).rstrip("/")
    return "https://chanikya.co.in"


def _xml_esc(val: Any) -> str:
    return html.escape(str(val or ""), quote=True)


def _iso_dt(val: Any) -> str:
    if isinstance(val, datetime):
        dt = val if val.tzinfo else val.replace(tzinfo=UTC)
        return dt.isoformat()
    if isinstance(val, str) and val:
        return val
    return datetime.now(UTC).isoformat()


def _rfc822_dt(val: Any) -> str:
    if isinstance(val, datetime):
        dt = val if val.tzinfo else val.replace(tzinfo=UTC)
        return format_datetime(dt)
    if isinstance(val, str) and val:
        try:
            dt = datetime.fromisoformat(val)
            return format_datetime(dt if dt.tzinfo else dt.replace(tzinfo=UTC))
        except ValueError:
            pass
    return format_datetime(datetime.now(UTC))


async def ping_search_and_syndication(article: dict[str, Any], base_url: str) -> None:
    """Non-blocking background notify to IndexNow (Bing/Yahoo/DDG) & optional free syndication webhook."""
    slug = str((article.get("meta_tags") or {}).get("slug") or article.get("article_slug") or article.get("id"))
    article_url = f"{base_url.rstrip('/')}/varta/{slug}"

    indexnow_key = os.environ.get("INDEXNOW_KEY", "").strip()
    if indexnow_key:
        try:
            host = base_url.split("://", 1)[-1].split("/", 1)[0]
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    "https://api.indexnow.org/indexnow",
                    json={
                        "host": host,
                        "key": indexnow_key,
                        "keyLocation": f"{base_url.rstrip('/')}/{indexnow_key}.txt",
                        "urlList": [article_url],
                    },
                )
        except Exception as exc:  # noqa: BLE001
            logger.debug("indexnow ping skipped: %s", exc)

    webhook = os.environ.get("VARTA_SYNDICATION_WEBHOOK_URL", "").strip()
    if webhook.startswith(("http://", "https://")):
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    webhook,
                    json={
                        "event": "varta.article.published",
                        "title": article.get("title"),
                        "subtitle": article.get("subtitle"),
                        "url": article_url,
                        "cover_image_url": article.get("cover_image_url"),
                        "city": article.get("city"),
                        "country": article.get("country"),
                        "category": article.get("category_name"),
                        "tags": article.get("seo_keywords") or article.get("tags") or [],
                    },
                )
        except Exception as exc:  # noqa: BLE001
            logger.debug("varta syndication webhook skipped: %s", exc)


async def _fetch_varta_rows(pool: Any, *, hours_limit: int | None = None, city: str | None = None, category: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
    if pool is None:
        return []
    since_dt = datetime.now(UTC) - timedelta(hours=hours_limit) if hours_limit else None
    rows = await pool.fetch(
        """
        SELECT post.*, COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name, bp.verification_level, bp.logo_url
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type = 'company_news'
          AND ($1::timestamptz IS NULL OR (post.created_at >= $1 AND (post.expires_at IS NULL OR post.expires_at > now())))
          AND ($2::text IS NULL OR lower(COALESCE(post.city, bp.city)) = lower($2))
          AND ($3::text IS NULL OR lower(COALESCE(post.category_name, bp.category)) ILIKE '%' || lower($3) || '%')
        ORDER BY post.created_at DESC
        LIMIT $4
        """,
        since_dt,
        city,
        category,
        limit,
    )
    return [_serialize_article(r) for r in rows]


@router.get("/varta/news-sitemap.xml")
async def varta_news_sitemap(request: Request) -> Response:
    """Google News XML Sitemap strictly listing articles published in the last 48 hours."""
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    articles = await _fetch_varta_rows(pool, hours_limit=48, limit=200)
    urls = []
    for a in articles:
        slug = (a.get("meta_tags") or {}).get("slug") or a["id"]
        loc = f"{base}/varta/{slug}"
        pub_date = _iso_dt(a.get("created_at"))
        kw = ", ".join((a.get("seo_keywords") or a.get("tags") or [])[:8])
        urls.append(
            "<url>"
            f"<loc>{_xml_esc(loc)}</loc>"
            "<news:news>"
            "<news:publication><news:name>Chanikya Vārtā</news:name><news:language>en</news:language></news:publication>"
            f"<news:publication_date>{_xml_esc(pub_date)}</news:publication_date>"
            f"<news:title>{_xml_esc(a.get('title'))}</news:title>"
            + (f"<news:keywords>{_xml_esc(kw)}</news:keywords>" if kw else "")
            + "</news:news></url>"
        )
    xml_doc = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_doc, media_type="application/xml; charset=utf-8")


@router.get("/varta/sitemap.xml")
async def varta_sitemap(request: Request) -> Response:
    """Full Varta sitemap keeping active & archived articles indexed cleanly (no 404 drops)."""
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    articles = await _fetch_varta_rows(pool, hours_limit=None, limit=500)
    urls = [
        f"<url><loc>{_xml_esc(base)}/varta/about</loc><changefreq>monthly</changefreq></url>",
        f"<url><loc>{_xml_esc(base)}/varta/editorial-policy</loc><changefreq>monthly</changefreq></url>",
        f"<url><loc>{_xml_esc(base)}/varta/contact</loc><changefreq>monthly</changefreq></url>",
    ]
    for a in articles:
        slug = (a.get("meta_tags") or {}).get("slug") or a["id"]
        urls.append(
            f"<url><loc>{_xml_esc(base)}/varta/{_xml_esc(slug)}</loc>"
            f"<lastmod>{_xml_esc(_iso_dt(a.get('created_at')))}</lastmod>"
            "<changefreq>weekly</changefreq></url>"
        )
    xml_doc = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_doc, media_type="application/xml; charset=utf-8")


def _build_rss_xml(articles: list[dict[str, Any]], base: str, channel_title: str, feed_url: str) -> str:
    items_xml = []
    for a in articles:
        slug = (a.get("meta_tags") or {}).get("slug") or a["id"]
        link = f"{base}/varta/{slug}"
        desc = (a.get("meta_tags") or {}).get("description") or a.get("body", "")[:240]
        cover = a.get("cover_image_url") or a.get("photo_url") or ""
        if cover.startswith("/"):
            cover = f"{base}{cover}"
        enclosure = f'<enclosure url="{_xml_esc(cover)}" type="image/webp" length="0" />' if cover else ""
        items_xml.append(
            "<item>"
            f"<title>{_xml_esc(a.get('title'))}</title>"
            f"<link>{_xml_esc(link)}</link>"
            f"<guid isPermaLink=\"true\">{_xml_esc(link)}</guid>"
            f"<pubDate>{_xml_esc(_rfc822_dt(a.get('created_at')))}</pubDate>"
            f"<category>{_xml_esc(a.get('category_name') or 'Business News')}</category>"
            f"<description>{_xml_esc(desc)}</description>"
            f"{enclosure}"
            "</item>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>'
        f"<title>{_xml_esc(channel_title)}</title>"
        f"<link>{_xml_esc(base)}/#/varta</link>"
        f"<atom:link href=\"{_xml_esc(feed_url)}\" rel=\"self\" type=\"application/rss+xml\" />"
        "<description>Verified business announcements, branch openings, and trade events across Chanikya Vārtā.</description>"
        "<language>en-us</language>"
        + "\n".join(items_xml)
        + "</channel></rss>"
    )


@router.get("/varta/rss.xml")
async def varta_rss_global(request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    articles = await _fetch_varta_rows(pool, hours_limit=24 * 30, limit=80)
    return Response(
        content=_build_rss_xml(articles, base, "Chanikya Vārtā — Business News & Events", f"{base}/varta/rss.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


@router.get("/varta/rss/city/{city}.xml")
async def varta_rss_city(city: str, request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    articles = await _fetch_varta_rows(pool, hours_limit=24 * 30, city=city, limit=50)
    return Response(
        content=_build_rss_xml(articles, base, f"Chanikya Vārtā — {city} Business News", f"{base}/varta/rss/city/{city}.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


@router.get("/varta/rss/category/{category}.xml")
async def varta_rss_category(category: str, request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    articles = await _fetch_varta_rows(pool, hours_limit=24 * 30, category=category, limit=50)
    return Response(
        content=_build_rss_xml(articles, base, f"Chanikya Vārtā — {category} News", f"{base}/varta/rss/category/{category}.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


def _trust_page_html(title: str, heading: str, body_html: str, base: str) -> HTMLResponse:
    doc = (
        f"<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        f"<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<meta name='robots' content='index,follow,max-image-preview:large'>"
        f"<title>{html.escape(title)} — Chanikya Vārtā</title>"
        f"<style>body{{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.65;color:#111827}}"
        f"a{{color:#b45309;font-weight:600}}h1{{font-size:28px;margin-bottom:8px}}.tag{{display:inline-block;background:#fef3c7;color:#92400e;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700}}</style>"
        f"</head><body><span class='tag'>CHANIKYA VĀRTĀ · E-E-A-T PRESSROOM</span>"
        f"<h1>{html.escape(heading)}</h1>{body_html}"
        f"<p><a href='{html.escape(base)}/#/varta'>← Return to Chanikya Vārtā Newsroom</a></p></body></html>"
    )
    return HTMLResponse(content=doc)


@router.get("/varta/about", response_class=HTMLResponse)
async def varta_about_page(request: Request) -> HTMLResponse:
    base = _public_base(request)
    return _trust_page_html(
        "About Chanikya Vārtā",
        "About Chanikya Vārtā (चाणक्य वार्ता)",
        "<p>Chanikya Vārtā publishes verified business launches, official press releases, healthcare announcements, industrial summits, and trade events from registered enterprises &amp; professionals.</p>"
        "<p>Each active edition appears prominently for 30 days and remains permanently archived at its canonical URL so journalists, citizens, and search indexes maintain trustworthy citations.</p>",
        base,
    )


@router.get("/varta/editorial-policy", response_class=HTMLResponse)
async def varta_editorial_policy(request: Request) -> HTMLResponse:
    base = _public_base(request)
    return _trust_page_html(
        "Editorial & Disclosure Policy",
        "Chanikya Vārtā Editorial Standards & Transparency",
        "<p>Every dispatch published on Chanikya Vārtā is clearly labeled as a verified Press Release / Official Business Announcement submitted under our Genuineness Declaration.</p>"
        "<p>We strictly prohibit personal identity numbers (PAN, Aadhaar, SSN, bank accounts), misleading financial claims, and unverified impersonation. Active newsroom placement lasts 30 days, after which stories carry an explicit <strong>Archived Announcement</strong> label.</p>",
        base,
    )


@router.get("/varta/contact", response_class=HTMLResponse)
async def varta_contact_page(request: Request) -> HTMLResponse:
    base = _public_base(request)
    return _trust_page_html(
        "Newsroom Contact & Corrections",
        "Contact Chanikya Vārtā Newsroom",
        "<p>For press verification, article corrections, takedown requests, or syndicate feeds, contact the publisher desk via your verified Chanikya business profile or RSS channels (<a href='/varta/rss.xml'>RSS 2.0</a> · <a href='/varta/news-sitemap.xml'>News Sitemap</a>).</p>",
        base,
    )


@router.get("/{key_name}.txt")
async def indexnow_key_verification(key_name: str, request: Request) -> PlainTextResponse:
    if key_name == "robots":
        from .routes_programmatic_seo import robots_txt

        return await robots_txt(request)
    expected = (os.environ.get("INDEXNOW_KEY") or os.environ.get("CHANIKYA_INDEXNOW_KEY") or "").strip()
    if not expected or key_name != expected:
        raise HTTPException(status_code=404, detail="Not found")
    return PlainTextResponse(content=expected)


@router.get("/varta/{slug_or_id}", response_class=HTMLResponse)
async def varta_ssr_article_page(slug_or_id: str, request: Request) -> HTMLResponse:
    """Clean permanent SSR permalink for Google News, Google Discover, Bing, and social crawlers (HTTP 200 forever)."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        SELECT post.*, COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name, bp.verification_level, bp.logo_url
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type = 'company_news'
          AND (post.article_slug = $1 OR post.id::text = $1)
        LIMIT 1
        """,
        slug_or_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Chanikya Vārtā article not found.")

    art = _serialize_article(row)
    base = _public_base(request)
    meta = art["meta_tags"]
    canonical = meta.get("canonical_url") or f"{base}/varta/{meta['slug']}"
    cover = art.get("cover_image_url") or ""
    if cover.startswith("/"):
        cover = f"{base}{cover}"
    images_ld = [cover] if cover else []
    for u in art.get("media_urls") or []:
        full_u = f"{base}{u}" if str(u).startswith("/") else str(u)
        if full_u not in images_ld:
            images_ld.append(full_u)

    ld_payload = {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        "mainEntityOfPage": {"@type": "WebPage", "@id": canonical},
        "headline": art["title"][:110],
        "description": meta["description"],
        "image": images_ld,
        "datePublished": _iso_dt(art.get("created_at")),
        "dateModified": _iso_dt(art.get("created_at")),
        "author": {"@type": "Organization", "name": art.get("author_name") or art.get("trade_name") or "Chanikya Vārtā"},
        "publisher": {
            "@type": "Organization",
            "name": "Chanikya Vārtā",
            "logo": {"@type": "ImageObject", "url": f"{base}/brand/chanikya-emblem.svg"},
        },
    }

    title_esc = html.escape(str(meta["title"]))
    desc_esc = html.escape(str(meta["description"]))
    kw_esc = html.escape(", ".join(meta.get("keywords") or []))
    canon_esc = html.escape(canonical)
    app_article_url = html.escape(f"{base}/#/varta?article={meta['slug']}")
    archived_banner = (
        "<div style='background:#fef3c7;border:1px solid #f59e0b;padding:10px 14px;border-radius:12px;margin:12px 0;font-size:13px;font-weight:600;color:#92400e;'>"
        "Archived Announcement — Preserved permanently for press citations &amp; web discovery."
        "</div>"
        if art.get("expired")
        else ""
    )
    bullets_html = (
        "<ul>" + "".join(f"<li>{html.escape(b)}</li>" for b in (art.get("summary_bullets") or [])) + "</ul>"
        if art.get("summary_bullets")
        else ""
    )
    gallery_html = "".join(
        f"<img src='{html.escape(im)}' alt='' style='max-width:100%;border-radius:12px;margin:8px 0;' />"
        for im in images_ld[1:6]
    )

    doc = (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<meta name='robots' content='index,follow,max-image-preview:large'>"
        f"<title>{title_esc} — Chanikya Vārtā</title>"
        f"<meta name='description' content='{desc_esc}'>"
        + (f"<meta name='keywords' content='{kw_esc}'>" if kw_esc else "")
        + f"<link rel='canonical' href='{canon_esc}'>"
        + "<meta property='og:type' content='article'>"
        + f"<meta property='og:title' content='{title_esc}'>"
        + f"<meta property='og:description' content='{desc_esc}'>"
        + f"<meta property='og:url' content='{canon_esc}'>"
        + (f"<meta property='og:image' content='{html.escape(cover)}'>" if cover else "")
        + "<meta name='twitter:card' content='summary_large_image'>"
        + f"<meta name='twitter:title' content='{title_esc}'>"
        + f"<meta name='twitter:description' content='{desc_esc}'>"
        + (f"<meta name='twitter:image' content='{html.escape(cover)}'>" if cover else "")
        + f"<meta property='article:published_time' content='{html.escape(_iso_dt(art.get('created_at')))}'>"
        + (f"<meta property='article:expiration_time' content='{html.escape(str(art['expires_at']))}'>" if art.get("expires_at") else "")
        + f"<script type='application/ld+json'>{json.dumps(ld_payload)}</script>"
        "<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:780px;margin:32px auto;padding:0 18px;line-height:1.65;color:#111827}a{color:#b45309;font-weight:600}</style>"
        f"</head><body>"
        f"<p><a href='{html.escape(base)}/#/varta'>Chanikya Vārtā · Official Pressroom</a> · <a href='/varta/editorial-policy'>Editorial Policy</a></p>"
        f"{archived_banner}"
        f"<h1>{html.escape(art['title'])}</h1>"
        + (f"<p style='font-size:18px;color:#4b5563'>{html.escape(str(art['subtitle']))}</p>" if art.get("subtitle") else "")
        + f"<p style='font-size:13px;color:#6b7280'>By <strong>{html.escape(str(art.get('author_name') or art.get('trade_name')))}</strong> · {html.escape(str(art.get('city') or ''))}, {html.escape(str(art.get('country') or ''))}</p>"
        + (f"<img src='{html.escape(cover)}' alt='{html.escape(art['title'])}' style='width:100%;max-height:460px;object-fit:cover;border-radius:16px;' />" if cover else "")
        + bullets_html
        + f"<div style='white-space:pre-line;margin:16px 0'>{html.escape(art['body'])}</div>"
        + gallery_html
        + f"<p style='margin-top:24px'><a href='{app_article_url}' style='display:inline-block;background:#f59e0b;color:#111827;padding:10px 18px;border-radius:99px;text-decoration:none;'>Open in Interactive Chanikya Newsroom →</a></p>"
        "</body></html>"
    )
    return HTMLResponse(content=doc)
