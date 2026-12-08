"""Onboarding Directory Sync, Auto-Category Creation & Practitioner Work-Proof Enforcement."""

from __future__ import annotations

import re
from typing import Any

from fastapi import HTTPException
from shared_schemas.categories import resolve_category
from shared_schemas.geo import metros


def safe_point_for_country(country: str, lat: float | None, lon: float | None) -> tuple[float, float]:
    if lat is not None and lon is not None and -90 <= lat <= 90 and -180 <= lon <= 180:
        return float(lat), float(lon)
    for m in metros().get(country, ()):
        return float(m.centroid[1]), float(m.centroid[0])
    return 16.3067, 80.4365


def _infer_sector(cat_name: str, business_type: str) -> str:
    low = f"{cat_name} {business_type}".lower()
    if any(k in low for k in ("dent", "doctor", "clinic", "hospital", "pharma", "health", "diagnost", "ayur")):
        return "health"
    if any(k in low for k in ("manufactur", "cnc", "steel", "packag", "factory", "industrial")):
        return "manufacturing"
    if any(k in low for k in ("wholesale", "trader", "exporter", "importer", "mandi", "distributor")):
        return "trade"
    if any(k in low for k in ("retail", "shop", "store", "showroom", "bakery", "jewel", "paint")):
        return "retail"
    if any(k in low for k in ("lawyer", "accountant", "architect", "consultant", "freelancer", "agency")):
        return "professional"
    return "services"


async def ensure_category_id(
    pool: Any,
    raw_category: str,
    country: str,
    business_type: str = "service_provider",
) -> str | None:
    """Resolve canonical category or auto-create a valid new taxonomy row from searched terms."""
    clean_name = re.sub(r"\s+", " ", (raw_category or "").strip())[:100]
    if len(clean_name) < 2:
        return None
    existing = resolve_category(clean_name, country)
    if existing:
        return existing

    slug_id = re.sub(r"[^a-z0-9]+", "-", clean_name.lower()).strip("-")[:56]
    slug_id = re.sub(r"-{2,}", "-", slug_id).strip("-")
    if not slug_id or not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", slug_id):
        return None

    sector = _infer_sector(clean_name, business_type)
    row = await pool.fetchrow("SELECT id FROM categories WHERE id = $1", slug_id)
    if row is None:
        await pool.execute(
            """
            INSERT INTO categories (id, name, sector, aliases)
            VALUES ($1, $2, $3, $4::jsonb)
            ON CONFLICT (id) DO NOTHING
            """,
            slug_id,
            clean_name,
            sector,
            '{"common": []}',
        )
    return slug_id


def validate_individual_work_proof(
    entity_archetype: str,
    extended_details: dict[str, Any],
    country_verification: dict[str, Any],
    work_proofs: list[dict[str, Any]],
    has_pending_work_proofs: bool,
) -> None:
    if entity_archetype != "freelancer_pro":
        return
    has_council = bool(str(extended_details.get("council_license_id") or "").strip())
    has_portfolio = any(
        isinstance(item, dict) and (str(item.get("title") or "").strip() or str(item.get("url") or "").strip())
        for item in (extended_details.get("portfolio") or [])
    )
    has_country_reg = any(
        k not in ("languages", "gst_registered") and v and str(v).strip()
        for k, v in (country_verification or {}).items()
    )
    has_inline_proofs = len(work_proofs or []) > 0
    if not (has_council or has_portfolio or has_country_reg or has_inline_proofs or has_pending_work_proofs):
        raise HTTPException(
            status_code=422,
            detail="Individual practitioners & freelancers must provide at least one proof of work (portfolio link, practice/council license ID, or uploaded work proof).",
        )


async def persist_inline_proofs(
    pool: Any,
    profile_id: Any,
    entity_archetype: str,
    extended_details: dict[str, Any],
    work_proofs: list[dict[str, Any]],
) -> None:
    for item in work_proofs or []:
        title = str(item.get("title") or "").strip()[:160]
        if len(title) < 2:
            continue
        ptype = str(item.get("proof_type") or "other_commercial_proof")
        ext_url = str(item.get("external_url") or "").strip()[:500] or None
        ref = str(item.get("reference_number") or "").strip()[:120] or None
        auth = str(item.get("issuing_authority") or "").strip()[:120] or None
        await pool.execute(
            """
            INSERT INTO business_proofs (
                profile_id, proof_type, title, issuing_authority, reference_number,
                file_url, mime_type, is_public_on_site, verification_status, notes
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, true, 'submitted', $8)
            """,
            profile_id,
            ptype,
            title,
            auth,
            ref,
            ext_url,
            "text/uri-list" if ext_url else None,
            str(item.get("notes") or "")[:400] or None,
        )

    if entity_archetype != "freelancer_pro":
        return

    council = str(extended_details.get("council_license_id") or "").strip()
    if council:
        await pool.execute(
            """
            INSERT INTO business_proofs (
                profile_id, proof_type, title, issuing_authority, reference_number,
                is_public_on_site, verification_status, notes
            )
            VALUES ($1, 'professional_council_id', 'Practitioner Council / Registration ID',
                    'Licensing Council', $2, true, 'submitted', 'Submitted during individual onboarding.')
            """,
            profile_id,
            council[:120],
        )

    for port in (extended_details.get("portfolio") or [])[:5]:
        if not isinstance(port, dict):
            continue
        ptitle = str(port.get("title") or "").strip()[:160]
        purl = str(port.get("url") or "").strip()[:500]
        if len(ptitle) >= 2:
            await pool.execute(
                """
                INSERT INTO business_proofs (
                    profile_id, proof_type, title, file_url, mime_type,
                    is_public_on_site, verification_status, notes
                )
                VALUES ($1, 'other_commercial_proof', $2, $3, $4, true, 'submitted', $5)
                """,
                profile_id,
                f"Work Proof: {ptitle}",
                purl if purl.startswith(("http://", "https://")) else None,
                "text/uri-list" if purl.startswith(("http://", "https://")) else None,
                str(port.get("outcome") or "Portfolio work sample")[:300],
            )


async def upsert_directory_listing(
    pool: Any,
    search_index: Any,
    payload: Any,
    slug: str,
    country: str,
    phone: str | None,
    whatsapp: str | None,
    phone_verified: bool,
    email_verified: bool,
    linked_business_id: str | None,
) -> str | None:
    """Create or claim the global directory row, contacts, and search index entry."""
    ekind = (
        "practitioner"
        if payload.entity_archetype == "freelancer_pro"
        else ("branch" if payload.entity_archetype == "branch" else "business")
    )
    cat_id = await ensure_category_id(pool, payload.category, country, payload.business_type)
    dir_level = "contact_verified" if (phone_verified or email_verified) else "self_listed"
    eff_lat, eff_lon = safe_point_for_country(country, payload.lat, payload.lon)
    site_url = f"/#/b/{slug}"
    desc = (payload.about or payload.tagline or "").strip()[:1000] or None

    if linked_business_id is not None:
        await pool.execute(
            """
            UPDATE businesses
            SET name = COALESCE($2, name),
                category_id = COALESCE($3, category_id),
                city = COALESCE($4, city),
                suburb = COALESCE($5, suburb),
                address_line = COALESCE($6, address_line),
                phone_e164 = COALESCE($7, phone_e164),
                website = COALESCE($8, website),
                description_owner = COALESCE($9, description_owner),
                verification_level = CASE WHEN verification_level = 'self_listed' THEN $10::verification_level ELSE verification_level END,
                updated_at = now()
            WHERE id = $1::uuid
            """,
            linked_business_id,
            payload.trade_name.strip(),
            cat_id,
            payload.city.strip(),
            payload.suburb.strip() if payload.suburb else None,
            payload.address_line.strip() if payload.address_line else None,
            phone,
            payload.external_website.strip() if payload.external_website else site_url,
            desc,
            dir_level,
        )
    else:
        biz_row = await pool.fetchrow(
            """
            INSERT INTO businesses (
                kind, name, name_local, description_owner, category_id, country, admin_area,
                city, suburb, postcode, address_line, landmark, location, phone_e164,
                website, verification_level
            )
            VALUES (
                $1::entity_kind, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                ST_SetSRID(ST_MakePoint($13, $14), 4326)::geography, $15, $16, $17::verification_level
            )
            RETURNING id
            """,
            ekind,
            payload.trade_name.strip(),
            payload.bilingual_name.strip() if payload.bilingual_name else None,
            desc,
            cat_id,
            country,
            payload.state_region.strip() if payload.state_region else None,
            payload.city.strip(),
            payload.suburb.strip() if payload.suburb else None,
            payload.postcode.strip() if payload.postcode else None,
            payload.address_line.strip() if payload.address_line else None,
            payload.landmark.strip() if payload.landmark else None,
            eff_lon,
            eff_lat,
            phone,
            payload.external_website.strip() if payload.external_website else site_url,
            dir_level,
        )
        if biz_row and biz_row.get("id"):
            linked_business_id = str(biz_row["id"])

    if linked_business_id:
        if phone:
            await pool.execute(
                """
                INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary, last_verified_at)
                VALUES ($1::uuid, 'phone', $2, $3, $4::contact_trust, 'owner_wizard', true, CASE WHEN $5 THEN now() ELSE NULL END)
                ON CONFLICT DO NOTHING
                """,
                linked_business_id,
                phone,
                payload.phone or phone,
                "direct_verified" if phone_verified else "unverified",
                phone_verified,
            )
        if whatsapp:
            await pool.execute(
                """
                INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary)
                VALUES ($1::uuid, 'whatsapp', $2, $2, 'unverified', 'owner_wizard', false)
                ON CONFLICT DO NOTHING
                """,
                linked_business_id,
                whatsapp,
            )
        if payload.email:
            await pool.execute(
                """
                INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary)
                VALUES ($1::uuid, 'email', $2, $2, 'unverified', 'owner_wizard', false)
                ON CONFLICT DO NOTHING
                """,
                linked_business_id,
                payload.email.strip().lower(),
            )
        if search_index is not None:
            await search_index.index([
                {
                    "id": linked_business_id,
                    "name": payload.trade_name.strip(),
                    "kind": ekind,
                    "category_id": cat_id,
                    "country": country,
                    "city": payload.city.strip(),
                    "suburb": payload.suburb.strip() if payload.suburb else None,
                    "verification_level": dir_level,
                    "primary_contact_type": "phone" if phone else ("email" if payload.email else None),
                    "primary_contact": phone or payload.email,
                    "website": payload.external_website.strip() if payload.external_website else site_url,
                    "description_owner": desc,
                    "freshness_days": 0.0,
                    "verification_rank": 1 if (phone_verified or email_verified) else 0,
                    "_geo": {"lat": eff_lat, "lng": eff_lon},
                }
            ])
    return linked_business_id
