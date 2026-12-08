"""Unified Live Discovery Bridge, All-Categories Tree & Server Auto-Persistence."""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from shared_schemas.categories import SEED_CATEGORIES, resolve_category
from shared_schemas.enums import normalize_country
from shared_schemas.geo import metros
from shared_schemas.phones import normalize_phone
from shared_schemas.refusals import assert_no_identity_numbers

from .routes_admin import _require_admin

router = APIRouter(tags=["discovery"])
logger = logging.getLogger(__name__)


def _discovery_url() -> str:
    return os.environ.get("SCRAPER_URL", "http://127.0.0.1:5002").rstrip("/")


def _safe_point_for_country(country: str, lat: float | None, lon: float | None) -> tuple[float, float]:
    if lat is not None and lon is not None and -90 <= lat <= 90 and -180 <= lon <= 180:
        return float(lat), float(lon)
    for m in metros().get(country, ()):
        return float(m.centroid[1]), float(m.centroid[0])
    return 16.3067, 80.4365


def _collect_contacts(card: dict[str, Any], country: str) -> tuple[str | None, list[tuple[str, str]]]:
    """Normalize primary + extra phone, WhatsApp, email & website contacts for server storage."""
    extra = card.get("contacts_extra") if isinstance(card.get("contacts_extra"), dict) else {}
    contacts: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    phone_e164: str | None = None

    def add(ctype: str, val: str | None) -> None:
        if not val:
            return
        v = str(val).strip()[:320]
        if len(v) < 3:
            return
        assert_no_identity_numbers(v)
        key = (ctype, v)
        if key not in seen:
            seen.add(key)
            contacts.append(key)

    raw_primary = str(card.get("primary_contact") or "").strip()
    primary_type = str(card.get("primary_contact_type") or "phone")
    phone_candidates: list[str] = []
    if raw_primary and primary_type in ("phone", "whatsapp"):
        phone_candidates.append(raw_primary)
    elif raw_primary and primary_type == "email" and "@" in raw_primary:
        add("email", raw_primary.lower())

    for p in extra.get("phones") or ():
        if p:
            phone_candidates.append(str(p).strip())

    for raw_p in phone_candidates:
        norm_p = normalize_phone(raw_p, country)
        if norm_p and re.match(r"^\+[1-9][0-9]{6,14}$", norm_p):
            if phone_e164 is None:
                phone_e164 = norm_p
            if raw_p == raw_primary and primary_type == "whatsapp":
                add("whatsapp", norm_p)
            add("phone", norm_p)

    wa_raw = str(extra.get("whatsapp") or "").strip()
    if wa_raw:
        norm_wa = normalize_phone(wa_raw, country)
        if norm_wa and re.match(r"^\+[1-9][0-9]{6,14}$", norm_wa):
            add("whatsapp", norm_wa)

    email_raw = str(extra.get("email") or "").strip().lower()
    if email_raw and "@" in email_raw and len(email_raw) <= 320:
        add("email", email_raw)

    website = str(card.get("website") or "").strip()[:320]
    if website.startswith(("http://", "https://")):
        add("website", website)

    return phone_e164, contacts


async def _upsert_contacts(pool: Any, biz_id: Any, contacts: list[tuple[str, str]], allow_primary: bool) -> None:
    for idx, (ctype, val) in enumerate(contacts):
        await pool.execute(
            """
            INSERT INTO business_contacts (business_id, type, value, trust, source, is_primary)
            VALUES ($1, $2::contact_type, $3, 'unverified', 'live_index', $4)
            ON CONFLICT (business_id, type, value) DO NOTHING
            """,
            biz_id,
            ctype,
            val,
            bool(allow_primary and idx == 0),
        )


async def persist_live_business(
    pool: Any,
    card: dict[str, Any],
    search_index: Any = None,
    fallback_category_id: str | None = None,
) -> str | None:
    """Safely upsert a verified, PII-screened live discovery card and all contacts into Postgres & search index."""
    if pool is None:
        return None
    name = str(card.get("name") or "").strip()[:200]
    if len(name) < 2:
        return None
    city = (str(card.get("city") or "").strip()[:80]) or None
    suburb = (str(card.get("suburb") or "").strip()[:80]) or None
    raw_country = str(card.get("country") or "IN").strip()
    country = normalize_country(raw_country) or "IN"
    raw_cat = card.get("category_id")
    cat_id = (resolve_category(str(raw_cat), country) if raw_cat else None) or fallback_category_id
    raw_kind = str(card.get("kind") or "business")
    kind = raw_kind if raw_kind in ("business", "practitioner", "branch") else "business"

    for val in (name, city, suburb, card.get("website"), card.get("primary_contact")):
        if val:
            try:
                assert_no_identity_numbers(str(val))
            except ValueError:
                return None

    try:
        phone_e164, contacts = _collect_contacts(card, country)
    except ValueError:
        return None

    extra = card.get("contacts_extra") if isinstance(card.get("contacts_extra"), dict) else {}
    website = str(card.get("website") or "").strip()[:320] or None
    domain_root = str(card.get("domain_root") or "").strip()[:120] or None
    photo_url = str(card.get("photo_url") or "").strip()[:500] or None
    meta_dict = {
        k: v
        for k, v in {
            "photo_url": photo_url,
            "rating": card.get("rating"),
            "reviews_count": card.get("reviews_count"),
            "instagram": extra.get("instagram"),
            "facebook": extra.get("facebook"),
            "linkedin": extra.get("linkedin"),
        }.items()
        if v is not None
    }
    meta_payload = json.dumps(meta_dict)
    lat, lon = _safe_point_for_country(country, card.get("lat"), card.get("lon"))
    source_ref = f"live:{country}:{re.sub(r'[^a-z0-9]+', '-', (city or '').lower())}:{re.sub(r'[^a-z0-9]+', '-', name.lower())[:80]}"

    try:
        existing_id = await pool.fetchval(
            """
            SELECT b.id FROM businesses b
            WHERE lower(b.name) = lower($1) AND b.country = $2
              AND ($3::text IS NULL OR lower(COALESCE(b.city, '')) = lower($3))
            LIMIT 1
            """,
            name,
            country,
            city,
        )
        if existing_id:
            await pool.execute(
                """
                UPDATE businesses
                SET phone_e164 = COALESCE(phone_e164, $2),
                    website = COALESCE(website, $3),
                    domain_root = COALESCE(domain_root, $4),
                    suburb = COALESCE(suburb, $5),
                    category_id = COALESCE(category_id, $6),
                    freshness_at = now(),
                    updated_at = now()
                WHERE id = $1
                """,
                existing_id,
                phone_e164,
                website,
                domain_root,
                suburb,
                cat_id,
            )
            if meta_dict:
                await pool.execute(
                    """
                    UPDATE seeded_records
                    SET payload = payload || $2::jsonb, fetched_at = now()
                    WHERE business_id = $1 AND source = 'scraper'
                    """,
                    existing_id,
                    meta_payload,
                )
            await _upsert_contacts(pool, existing_id, contacts, allow_primary=False)
            saved_id = str(existing_id)
        else:
            biz_id = await pool.fetchval(
                """
                INSERT INTO businesses
                    (kind, name, category_id, country, city, suburb, location, phone_e164, domain_root, website, verification_level, freshness_at)
                VALUES
                    ($1::entity_kind, $2, $3, $4, $5, $6, ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography, $9, $10, $11, 'indexed', now())
                RETURNING id
                """,
                kind,
                name,
                cat_id,
                country,
                city,
                suburb,
                lon,
                lat,
                phone_e164,
                domain_root,
                website,
            )
            await pool.execute(
                """
                INSERT INTO seeded_records (business_id, source, source_ref, source_license, payload)
                VALUES ($1, 'scraper', $2, 'public_web_index', $3::jsonb)
                ON CONFLICT (source, source_ref) DO UPDATE SET payload = seeded_records.payload || EXCLUDED.payload
                """,
                biz_id,
                source_ref[:140],
                meta_payload,
            )
            await _upsert_contacts(pool, biz_id, contacts, allow_primary=True)
            saved_id = str(biz_id)

        if search_index is not None:
            await search_index.index(
                [
                    {
                        "id": saved_id,
                        "name": name,
                        "kind": kind,
                        "category_id": cat_id,
                        "country": country,
                        "city": city,
                        "suburb": suburb,
                        "verification_level": "indexed",
                        "primary_contact_type": contacts[0][0] if contacts else None,
                        "primary_contact": contacts[0][1] if contacts else phone_e164,
                        "website": website,
                        "photo_url": photo_url,
                        "rating": card.get("rating"),
                        "reviews_count": card.get("reviews_count"),
                        "freshness_days": 0.1,
                        "verification_rank": 0,
                        "_geo": {"lat": lat, "lng": lon},
                    }
                ]
            )
        return saved_id
    except Exception as exc:  # noqa: BLE001
        logger.debug("persist_live_business skipped: %s", exc)
        return None


@router.get("/api/v1/categories/all")
async def all_categories(
    country: str = Query(default="IN", min_length=2, max_length=2),
    q: str | None = Query(default=None, max_length=80),
) -> dict[str, Any]:
    """Unified searchable catalog merging core categories and town/trade taxonomy."""
    cc = country.upper()
    items: list[dict[str, Any]] = []
    for cat in SEED_CATEGORIES:
        merged_aliases = list(dict.fromkeys([*cat.aliases.get("common", ()), *cat.aliases.get(cc, ())]))
        items.append(
            {
                "id": cat.id,
                "name": cat.name,
                "sector": cat.sector,
                "query": cat.name,
                "lane": "b2b" if cat.sector in ("industry", "trade", "logistics", "software") else "b2c",
                "aliases": merged_aliases[:8],
                "subcategories": merged_aliases[:18],
            }
        )
    by_id = {i["id"]: i for i in items}
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            res = await client.get(f"{_discovery_url()}/api/v1/categories", params={"country": cc})
            if res.status_code == 200:
                for ext in res.json().get("categories", []):
                    eid = str(ext.get("id") or "")
                    if not eid:
                        continue
                    if eid in by_id:
                        existing = by_id[eid]
                        subs = list(
                            dict.fromkeys([*existing.get("subcategories", []), *(ext.get("subcategories") or ext.get("aliases") or [])])
                        )
                        existing["subcategories"] = subs[:18]
                        if ext.get("lane"):
                            existing["lane"] = ext["lane"]
                    else:
                        by_id[eid] = ext
                        items.append(ext)
    except Exception as exc:  # noqa: BLE001
        logger.debug("discovery categories fallback: %s", exc)

    if q and q.strip():
        needle = q.strip().lower()
        items = [
            it
            for it in items
            if needle in it["name"].lower()
            or needle in it["sector"].lower()
            or any(needle in a.lower() for a in it.get("aliases", []))
            or any(needle in s.lower() for s in it.get("subcategories", []))
        ]
    return {"country": cc, "count": len(items), "categories": items}


class WarmTownIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(min_length=2, max_length=120)
    country: str = Field(default="IN", min_length=2, max_length=2)


@router.post("/api/v1/admin/discovery/warm")
async def warm_discovery_town(payload: WarmTownIn, request: Request) -> dict[str, Any]:
    """Server-side city/category warmup storing verified live cards straight into Postgres."""
    _require_admin(request)
    try:
        assert_no_identity_numbers(payload.query)
    except ValueError:
        raise HTTPException(status_code=422, detail="query contains refused identity number") from None

    from .omni import parse_omni_query

    bridge = getattr(request.app.state, "bridge", None)
    pool = getattr(request.app.state, "pool", None)
    search_index = getattr(request.app.state, "search_index", None)
    fallback_cat = parse_omni_query(payload.query, payload.country).category_id
    saved = 0
    seen = 0
    if bridge is not None:
        async for card in bridge.stream(payload.query, payload.country.upper()):
            if card.get("event") == "notice":
                continue
            seen += 1
            if await persist_live_business(
                pool,
                card,
                search_index=search_index,
                fallback_category_id=fallback_cat,
            ):
                saved += 1
            if seen >= 400:
                break
    return {"query": payload.query, "country": payload.country.upper(), "fetched": seen, "saved": saved}
