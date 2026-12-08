"""Public oEmbed, OpenGraph & YouTube Atom XML Inspector for Admin Social Studio."""

from __future__ import annotations

import contextlib
import html
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import parse_qs, quote, urlparse

import httpx

ALLOWED_PLATFORMS = ("youtube", "linkedin", "facebook", "instagram", "x")

_YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")


def detect_social_platform(raw_url: str) -> dict[str, str | None]:
    """Identify LinkedIn, YouTube, Facebook, or Instagram URL and derive clean embed URL when supported."""
    url = raw_url.strip()
    if not url.startswith(("https://", "http://")):
        raise ValueError("URL must start with https:// or http://")

    parsed = urlparse(url)
    host = (parsed.netloc or "").lower().removeprefix("www.")

    if "youtube.com" in host or host == "youtu.be":
        vid: str | None = None
        if host == "youtu.be":
            seg = parsed.path.strip("/").split("/")[0]
            if _YT_ID_RE.match(seg):
                vid = seg
        else:
            qs = parse_qs(parsed.query)
            if "v" in qs and _YT_ID_RE.match(qs["v"][0]):
                vid = qs["v"][0]
            else:
                parts = [p for p in parsed.path.split("/") if p]
                if len(parts) >= 2 and parts[0] in ("shorts", "embed", "live") and _YT_ID_RE.match(parts[1]):
                    vid = parts[1]
        embed = f"https://www.youtube-nocookie.com/embed/{vid}" if vid else None
        thumb = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg" if vid else None
        return {"platform": "youtube", "embed_url": embed, "video_id": vid, "fallback_image": thumb}

    if "instagram.com" in host:
        clean_path = parsed.path.rstrip("/")
        embed = f"https://www.instagram.com{clean_path}/embed" if clean_path else None
        return {"platform": "instagram", "embed_url": embed, "video_id": None, "fallback_image": None}

    if "linkedin.com" in host or "lnkd.in" in host:
        return {"platform": "linkedin", "embed_url": None, "video_id": None, "fallback_image": None}

    if "facebook.com" in host or "fb.watch" in host or "fb.com" in host:
        return {"platform": "facebook", "embed_url": None, "video_id": None, "fallback_image": None}

    if "x.com" in host or "twitter.com" in host:
        return {"platform": "x", "embed_url": None, "video_id": None, "fallback_image": None}

    raise ValueError("Use a public YouTube, LinkedIn, Instagram, Facebook, or X post/video URL.")


def _meta_content(page_html: str, prop: str) -> str | None:
    pattern = re.compile(
        rf'<meta[^>]+(?:property|name)=["\']{re.escape(prop)}["\'][^>]+content=["\']([^"\']+)["\']',
        re.IGNORECASE,
    )
    m = pattern.search(page_html)
    if m:
        return html.unescape(m.group(1)).strip()
    alt = re.compile(
        rf'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']{re.escape(prop)}["\']',
        re.IGNORECASE,
    )
    m2 = alt.search(page_html)
    return html.unescape(m2.group(1)).strip() if m2 else None


async def inspect_social_url(raw_url: str) -> dict[str, Any]:
    """Fetch public YouTube oEmbed or OpenGraph title/description/image for editorial preview."""
    info = detect_social_platform(raw_url)
    title: str | None = None
    description: str | None = None
    thumbnail: str | None = info.get("fallback_image")
    author: str | None = None

    headers = {"User-Agent": "ChanikyaBot/1.0 (+https://chanikya.co.in/editorial-policy)"}
    async with httpx.AsyncClient(timeout=6.0, follow_redirects=True, headers=headers) as client:
        if info["platform"] == "youtube":
            with contextlib.suppress(Exception):
                oe = await client.get(f"https://www.youtube.com/oembed?url={quote(raw_url.strip(), safe='')}&format=json")
                if oe.is_success:
                    j = oe.json()
                    title = str(j.get("title") or "").strip()[:160] or None
                    author = str(j.get("author_name") or "").strip()[:100] or None
                    thumbnail = str(j.get("thumbnail_url") or thumbnail or "").strip() or thumbnail

        if not title:
            with contextlib.suppress(Exception):
                res = await client.get(raw_url.strip())
                if res.is_success and "text/html" in (res.headers.get("content-type") or ""):
                    snippet = res.text[:150000]
                    title = _meta_content(snippet, "og:title") or _meta_content(snippet, "twitter:title")
                    description = _meta_content(snippet, "og:description") or _meta_content(snippet, "description")
                    og_img = _meta_content(snippet, "og:image") or _meta_content(snippet, "twitter:image")
                    if og_img and og_img.startswith(("https://", "http://")):
                        thumbnail = og_img[:500]

    return {
        "platform": info["platform"],
        "external_post_url": raw_url.strip()[:500],
        "embed_url": info["embed_url"],
        "title": (title or "")[:160],
        "description": (description or "")[:800],
        "thumbnail_url": thumbnail,
        "author_name": author,
    }


def resolve_youtube_feed_url(handle_or_url: str, explicit_rss: str | None = None) -> str | None:
    if explicit_rss and explicit_rss.strip().startswith("https://www.youtube.com/feeds/videos.xml"):
        return explicit_rss.strip()
    raw = handle_or_url.strip()
    if raw.startswith("UC") and len(raw) >= 20:
        return f"https://www.youtube.com/feeds/videos.xml?channel_id={raw}"
    m = re.search(r"youtube\.com/channel/(UC[A-Za-z0-9_-]{18,})", raw)
    if m:
        return f"https://www.youtube.com/feeds/videos.xml?channel_id={m.group(1)}"
    return None


async def fetch_youtube_atom_entries(feed_url: str, limit: int = 5) -> list[dict[str, str]]:
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        res = await client.get(feed_url)
        res.raise_for_status()
    root = ET.fromstring(res.text)
    ns = {
        "atom": "http://www.w3.org/2005/Atom",
        "yt": "http://www.youtube.com/xml/schemas/2015",
        "media": "http://search.yahoo.com/mrss/",
    }
    out: list[dict[str, str]] = []
    for entry in root.findall("atom:entry", ns)[:limit]:
        vid_el = entry.find("yt:videoId", ns)
        title_el = entry.find("atom:title", ns)
        link_el = entry.find("atom:link", ns)
        author_el = entry.find("atom:author/atom:name", ns)
        media_desc = entry.find("media:group/media:description", ns)
        vid = vid_el.text.strip() if vid_el is not None and vid_el.text else ""
        if not vid:
            continue
        out.append(
            {
                "video_id": vid,
                "title": (title_el.text.strip() if title_el is not None and title_el.text else f"Video {vid}")[:160],
                "external_url": (
                    link_el.attrib.get("href", "") if link_el is not None else f"https://www.youtube.com/watch?v={vid}"
                ),
                "embed_url": f"https://www.youtube-nocookie.com/embed/{vid}",
                "thumbnail_url": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                "author_name": author_el.text.strip() if author_el is not None and author_el.text else "YouTube Creator",
                "summary": (media_desc.text.strip() if media_desc is not None and media_desc.text else "")[:600],
            }
        )
    return out
