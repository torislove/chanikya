"""Google Search, Discover, Bing IndexNow, RSS 2.0 & SSR Product/Offer Permalinks for Free Chanikya Sabha Posts."""

from __future__ import annotations

import html
import json
import logging
import os
import re
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, Response

from .routes_varta_seo import _iso_dt, _public_base, _rfc822_dt, _xml_esc

logger = logging.getLogger(__name__)

router = APIRouter(tags=["sabha_seo"])


def _decode_json_list(val: Any) -> list[str]:
    if isinstance(val, list):
        return [str(x) for x in val]
    if isinstance(val, str):
        try:
            parsed = json.loads(val)
            return [str(x) for x in parsed] if isinstance(parsed, list) else []
        except Exception:  # noqa: BLE001
            return []
    return []


def _serialize_sabha_seo(row: Any) -> dict[str, Any]:
    d = dict(row)
    d["id"] = str(d["id"])
    photos = _decode_json_list(d.get("media_urls"))[:3]
    if not photos and d.get("photo_url"):
        photos = [str(d["photo_url"])]
    d["media_urls"] = photos
    d["tags"] = list(d.get("tags") or [])
    d["seo_keywords"] = list(d.get("seo_keywords") or d["tags"])
    d["article_slug"] = d.get("article_slug") or d["id"]
    d["seo_title"] = d.get("seo_title") or d.get("title")
    d["seo_description"] = d.get("seo_description") or str(d.get("body") or "")[:155]
    return d


async def ping_sabha_post_and_syndication(post: dict[str, Any], base_url: str) -> None:
    """Async IndexNow ping & optional webhook syndication whenever a free Sabha post is published."""
    slug = str(post.get("article_slug") or post.get("id"))
    post_url = f"{base_url.rstrip('/')}/sabha/{slug}"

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
                        "urlList": [post_url],
                    },
                )
        except Exception as exc:  # noqa: BLE001
            logger.debug("sabha indexnow ping skipped: %s", exc)

    webhook = os.environ.get("SABHA_SYNDICATION_WEBHOOK_URL", "").strip()
    if webhook.startswith(("http://", "https://")):
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    webhook,
                    json={
                        "event": "sabha.post.published",
                        "title": post.get("title"),
                        "price_hint": post.get("price_hint"),
                        "moq_hint": post.get("moq_hint"),
                        "url": post_url,
                        "photo_url": post.get("photo_url"),
                        "city": post.get("city"),
                        "country": post.get("country"),
                        "category": post.get("category_name"),
                    },
                )
        except Exception as exc:  # noqa: BLE001
            logger.debug("sabha syndication webhook skipped: %s", exc)


async def _fetch_sabha_seo_rows(pool: Any, *, city: str | None = None, category: str | None = None, limit: int = 200) -> list[dict[str, Any]]:
    if pool is None:
        return []
    rows = await pool.fetch(
        """
        SELECT post.id, post.post_type, post.title, post.body, post.city, post.country,
               post.tags, post.price_hint, post.moq_hint, post.photo_url, post.media_urls,
               post.external_url, post.article_slug, post.seo_title, post.seo_description,
               post.seo_keywords, post.created_at,
               COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type <> 'company_news'
          AND ($1::text IS NULL OR lower(COALESCE(post.city, bp.city)) = lower($1))
          AND ($2::text IS NULL OR lower(COALESCE(post.category_name, bp.category)) ILIKE '%' || lower($2) || '%')
        ORDER BY post.created_at DESC
        LIMIT $3
        """,
        city,
        category,
        limit,
    )
    return [_serialize_sabha_seo(r) for r in rows]


def _build_sabha_rss(posts: list[dict[str, Any]], base: str, channel_title: str, feed_url: str) -> str:
    items = []
    for p in posts:
        link = f"{base}/sabha/{p['article_slug']}"
        desc_parts = [p["seo_description"]]
        if p.get("price_hint"):
            desc_parts.append(f"Price: {p['price_hint']}")
        if p.get("moq_hint"):
            desc_parts.append(f"MOQ: {p['moq_hint']}")
        photo = p.get("photo_url") or (p["media_urls"][0] if p["media_urls"] else "")
        if photo.startswith("/"):
            photo = f"{base}{photo}"
        enc = f'<enclosure url="{_xml_esc(photo)}" type="image/webp" length="0" />' if photo else ""
        items.append(
            "<item>"
            f"<title>{_xml_esc(p['title'])} — {_xml_esc(p['trade_name'])}</title>"
            f"<link>{_xml_esc(link)}</link>"
            f"<guid isPermaLink=\"true\">{_xml_esc(link)}</guid>"
            f"<pubDate>{_xml_esc(_rfc822_dt(p.get('created_at')))}</pubDate>"
            f"<category>{_xml_esc(p.get('category_name') or 'Business Offers')}</category>"
            f"<description>{_xml_esc(' · '.join(desc_parts))}</description>"
            f"{enc}"
            "</item>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>'
        f"<title>{_xml_esc(channel_title)}</title>"
        f"<link>{_xml_esc(base)}/#/feed</link>"
        f"<atom:link href=\"{_xml_esc(feed_url)}\" rel=\"self\" type=\"application/rss+xml\" />"
        "<description>Direct verified business offers, wholesale quotes &amp; products on Chanikya Sabha (0% Commission).</description>"
        "<language>en-us</language>"
        + "\n".join(items)
        + "</channel></rss>"
    )


@router.get("/sabha/sitemap.xml")
async def sabha_sitemap(request: Request) -> Response:
    """Permanent XML sitemap for all free Chanikya Sabha offers & B2B trade posts."""
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    posts = await _fetch_sabha_seo_rows(pool, limit=500)
    urls = [
        f"<url><loc>{_xml_esc(base)}/sabha/{_xml_esc(p['article_slug'])}</loc>"
        f"<lastmod>{_xml_esc(_iso_dt(p.get('created_at')))}</lastmod>"
        "<changefreq>weekly</changefreq></url>"
        for p in posts
    ]
    xml_doc = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_doc, media_type="application/xml; charset=utf-8")


@router.get("/sabha/rss.xml")
async def sabha_rss_global(request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    posts = await _fetch_sabha_seo_rows(pool, limit=100)
    return Response(
        content=_build_sabha_rss(posts, base, "Chanikya Sabha — Direct Offers & B2B Deals", f"{base}/sabha/rss.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


@router.get("/sabha/rss/city/{city}.xml")
async def sabha_rss_city(city: str, request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    posts = await _fetch_sabha_seo_rows(pool, city=city, limit=60)
    return Response(
        content=_build_sabha_rss(posts, base, f"Chanikya Sabha — {city} Local Offers", f"{base}/sabha/rss/city/{city}.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


@router.get("/sabha/rss/category/{category}.xml")
async def sabha_rss_category(category: str, request: Request) -> Response:
    pool = getattr(request.app.state, "pool", None)
    base = _public_base(request)
    posts = await _fetch_sabha_seo_rows(pool, category=category, limit=60)
    return Response(
        content=_build_sabha_rss(posts, base, f"Chanikya Sabha — {category} Deals", f"{base}/sabha/rss/category/{category}.xml"),
        media_type="application/rss+xml; charset=utf-8",
    )


@router.get("/sabha/{slug_or_id}", response_class=HTMLResponse)
async def sabha_ssr_post_page(slug_or_id: str, request: Request) -> HTMLResponse:
    """Clean permanent SSR permalink for every Chanikya Sabha offer & B2B post."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(status_code=503, detail="database unavailable")
    row = await pool.fetchrow(
        """
        SELECT post.*, COALESCE(post.category_name, bp.category) AS category_name,
               bp.slug AS profile_slug, bp.trade_name, bp.city AS biz_city, bp.country AS biz_country
        FROM business_posts post
        JOIN business_profiles bp ON bp.id = post.profile_id
        WHERE post.post_type <> 'company_news'
          AND (post.article_slug = $1 OR post.id::text = $1)
        LIMIT 1
        """,
        slug_or_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Sabha post not found.")

    p = _serialize_sabha_seo(row)
    base = _public_base(request)
    canonical = f"{base}/sabha/{p['article_slug']}"
    app_link = f"{base}/#/feed?post={p['id']}"

    imgs = [f"{base}{u}" if str(u).startswith("/") else str(u) for u in p["media_urls"]][:3]
    primary_img = imgs[0] if imgs else ""
    price_num = re.search(r"(\d+(?:\.\d+)?)", str(p.get("price_hint") or ""))
    has_offer = bool(p.get("price_hint") or p.get("linked_item_id"))

    ld_payload: dict[str, Any] = {
        "@context": "https://schema.org",
        "@type": "Product" if has_offer else "SocialMediaPosting",
        "name": p["title"],
        "headline": p["title"][:110],
        "description": p["seo_description"],
        "image": imgs,
        "url": canonical,
    }
    if has_offer:
        ld_payload["offers"] = {
            "@type": "Offer",
            "priceCurrency": "INR" if str(p.get("country") or "IN").upper() == "IN" else "USD",
            "price": price_num.group(1) if price_num else "0",
            "availability": "https://schema.org/InStock",
            "url": canonical,
            "seller": {"@type": "Organization", "name": p["trade_name"]},
        }
    else:
        ld_payload["author"] = {"@type": "Organization", "name": p["trade_name"]}
        ld_payload["datePublished"] = _iso_dt(p.get("created_at"))

    title_esc = html.escape(f"{p['seo_title']} — {p['trade_name']}")
    desc_esc = html.escape(p["seo_description"])
    kw_esc = html.escape(", ".join(p["seo_keywords"]))
    canon_esc = html.escape(canonical)
    photos_html = "".join(
        f"<img src='{html.escape(im)}' alt='{html.escape(p['title'])}' style='max-width:100%;border-radius:14px;margin:8px 0;' />"
        for im in imgs
    )
    doc = (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<meta name='robots' content='index,follow,max-image-preview:large'>"
        f"<title>{title_esc} | Chanikya Sabha</title>"
        f"<meta name='description' content='{desc_esc}'>"
        + (f"<meta name='keywords' content='{kw_esc}'>" if kw_esc else "")
        + f"<link rel='canonical' href='{canon_esc}'>"
        + f"<meta property='og:type' content='{'product' if has_offer else 'article'}'>"
        + f"<meta property='og:title' content='{title_esc}'>"
        + f"<meta property='og:description' content='{desc_esc}'>"
        + f"<meta property='og:url' content='{canon_esc}'>"
        + (f"<meta property='og:image' content='{html.escape(primary_img)}'>" if primary_img else "")
        + "<meta name='twitter:card' content='summary_large_image'>"
        + f"<script type='application/ld+json'>{json.dumps(ld_payload)}</script>"
        "<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:740px;margin:32px auto;padding:0 18px;line-height:1.6;color:#111827}a{color:#b45309;font-weight:600}</style>"
        f"</head><body>"
        f"<p><a href='{html.escape(base)}/#/feed'>Chanikya Sabha · 0% Commission Free Offers</a> · <a href='{html.escape(base)}/#/b/{html.escape(p['profile_slug'])}'>{html.escape(p['trade_name'])}</a></p>"
        f"<h1>{html.escape(p['title'])}</h1>"
        + (f"<p><strong>Price:</strong> {html.escape(str(p['price_hint']))}</p>" if p.get("price_hint") else "")
        + (f"<p><strong>MOQ / Availability:</strong> {html.escape(str(p['moq_hint']))}</p>" if p.get("moq_hint") else "")
        + f"<div style='white-space:pre-line;margin:14px 0'>{html.escape(p['body'])}</div>"
        + photos_html
        + f"<p style='margin-top:20px'><a href='{html.escape(app_link)}' style='display:inline-block;background:#f59e0b;color:#111827;padding:10px 18px;border-radius:99px;text-decoration:none;'>Open Live Offer &amp; Contact Direct →</a></p>"
        "</body></html>"
    )
    return HTMLResponse(content=doc)
