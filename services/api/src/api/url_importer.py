"""SSRF-safe Product & Post Importer for External Business Websites."""

from __future__ import annotations

import html
import json
import re
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx
from fastapi import HTTPException
from shared_schemas.refusals import assert_no_identity_numbers

from .admin_verifier import _is_public_host
from .r2_storage import persist_media_bytes
from .routes_business_media import _sanitize_image

_OG_META_RE = re.compile(
    r'<meta[^>]+(?:property|name)=["\']([^"\']+)["\'][^>]+content=["\']([^"\']*)["\']',
    re.IGNORECASE,
)
_IMG_SRC_RE = re.compile(r'<img[^>]+src=["\']([^"\']+)["\']', re.IGNORECASE)
_JSONLD_RE = re.compile(
    r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>',
    re.IGNORECASE,
)


def _extract_product_jsonld(raw_html: str) -> tuple[str | None, str | None, str | None, list[str]]:
    title: str | None = None
    desc: str | None = None
    price: str | None = None
    imgs: list[str] = []

    def walk(node: Any) -> None:
        nonlocal title, desc, price
        if isinstance(node, list):
            for item in node:
                walk(item)
            return
        if not isinstance(node, dict):
            return
        t = str(node.get("@type") or "").lower()
        if "product" in t or "offer" in t or "medicalclinic" in t or "localbusiness" in t:
            if not title and isinstance(node.get("name"), str):
                title = node["name"].strip()
            if not desc and isinstance(node.get("description"), str):
                desc = node["description"].strip()
            im = node.get("image")
            if isinstance(im, str):
                imgs.append(im)
            elif isinstance(im, list):
                imgs.extend(str(x) for x in im if isinstance(x, str))
            offers = node.get("offers")
            if isinstance(offers, list) and offers:
                offers = offers[0]
            if isinstance(offers, dict) and offers.get("price") is not None and not price:
                cur = str(offers.get("priceCurrency") or "INR").strip()
                price = f"{cur} {offers['price']}"
        for v in node.values():
            if isinstance(v, (dict, list)):
                walk(v)

    for block in _JSONLD_RE.findall(raw_html):
        try:
            walk(json.loads(block.strip()))
        except (json.JSONDecodeError, TypeError):
            continue
    return title, desc, price, imgs


async def import_external_page_for_sabha(url: str, media_root: Path) -> dict[str, Any]:
    clean_url = (url or "").strip()
    if not clean_url.startswith(("http://", "https://")):
        clean_url = f"https://{clean_url}"
    parsed = urlparse(clean_url)
    if not parsed.hostname or not _is_public_host(parsed.hostname):
        raise HTTPException(status_code=422, detail="Please enter a valid public https:// website URL.")

    try:
        async with httpx.AsyncClient(timeout=7.0, follow_redirects=True) as client:
            res = await client.get(
                clean_url,
                headers={"User-Agent": "ChanikyaProductImporter/1.0 (+https://chanikya.in)"},
            )
            if not res.is_success:
                raise HTTPException(status_code=422, detail=f"Website returned HTTP {res.status_code}.")
            raw_html = res.text[:350_000]
            final_url = str(res.url)
    except HTTPException:
        raise
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=422, detail=f"Could not fetch website ({type(exc).__name__}).") from None

    metas = {k.lower(): html.unescape(v.strip()) for k, v in _OG_META_RE.findall(raw_html)}
    ld_title, ld_desc, ld_price, ld_imgs = _extract_product_jsonld(raw_html)
    title_tag = re.search(r"<title[^>]*>([\s\S]*?)</title>", raw_html, re.IGNORECASE)
    raw_title = (ld_title or metas.get("og:title") or metas.get("twitter:title") or (html.unescape(title_tag.group(1).strip()) if title_tag else parsed.hostname))[:180]
    raw_desc = (ld_desc or metas.get("og:description") or metas.get("description") or "")[:900]

    for val in (raw_title, raw_desc):
        if val:
            try:
                assert_no_identity_numbers(val)
            except ValueError:
                raise HTTPException(status_code=422, detail="Imported page contains restricted personal ID numbers.") from None

    price_hint = ld_price
    if not price_hint and metas.get("product:price:amount"):
        cur = metas.get("product:price:currency") or "INR"
        price_hint = f"{cur} {metas['product:price:amount']}"

    candidate_imgs: list[str] = []
    for key in ("og:image", "twitter:image", "og:image:url"):
        if metas.get(key):
            candidate_imgs.append(metas[key])
    candidate_imgs.extend(ld_imgs)
    for src in _IMG_SRC_RE.findall(raw_html)[:15]:
        if any(skip in src.lower() for skip in ("logo", "icon", "sprite", "avatar", ".svg")):
            continue
        candidate_imgs.append(src)

    abs_imgs: list[str] = []
    seen_imgs: set[str] = set()
    for raw_im in candidate_imgs:
        full_im = urljoin(final_url, raw_im.strip())
        im_parsed = urlparse(full_im)
        if im_parsed.scheme not in ("http", "https") or not im_parsed.hostname or full_im in seen_imgs:
            continue
        if not _is_public_host(im_parsed.hostname):
            continue
        seen_imgs.add(full_im)
        abs_imgs.append(full_im)
        if len(abs_imgs) >= 6:
            break

    saved_photos: list[str] = []
    folder = (media_root / "sabha").resolve()
    folder.mkdir(parents=True, exist_ok=True)
    async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
        for im_url in abs_imgs:
            if len(saved_photos) >= 3:
                break
            try:
                r = await client.get(im_url, headers={"User-Agent": "ChanikyaProductImporter/1.0"})
                if not r.is_success or len(r.content) < 1500:
                    continue
                clean_bytes, ext, mime_type = _sanitize_image(r.content)
                fname = f"{uuid.uuid4().hex}{ext}"
                saved_url = await persist_media_bytes(
                    f"sabha/{fname}",
                    folder / fname,
                    clean_bytes,
                    mime_type,
                )
                saved_photos.append(saved_url)
            except (httpx.HTTPError, HTTPException):
                continue

    return {
        "title": re.sub(r"\s+", " ", raw_title).strip(),
        "description": re.sub(r"\s+", " ", raw_desc).strip(),
        "price_hint": price_hint[:60] if price_hint else None,
        "external_url": final_url[:500],
        "photo_urls": saved_photos[:3],
    }
