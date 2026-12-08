"""Business-only Omni-Search intelligent query parser, typo auto-correction & parallel fanout.

Turns any human query (including typos like "dentst in bengalru" or "cnc machinng pne",
areas like "koramangala", or domains like "koramangala.example") into parsed location,
category, website domain, and business/jobs intent signals.
"""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from typing import Any

from shared_schemas.categories import get_category, resolve_category
from shared_schemas.geo import find_suburb, metros

from .blocking import host_of
from .suggest import correct_query

# Common city -> ISO country index derived from our metro seed plus major world hubs.
CITY_COUNTRY: dict[str, tuple[str, str]] = {
    "bengaluru": ("Bengaluru", "IN"),
    "bangalore": ("Bengaluru", "IN"),
    "mumbai": ("Mumbai", "IN"),
    "bombay": ("Mumbai", "IN"),
    "delhi": ("Delhi", "IN"),
    "new delhi": ("Delhi", "IN"),
    "pune": ("Pune", "IN"),
    "hyderabad": ("Hyderabad", "IN"),
    "chennai": ("Chennai", "IN"),
    "kolkata": ("Kolkata", "IN"),
    "ahmedabad": ("Ahmedabad", "IN"),
    "surat": ("Surat", "IN"),
    "jaipur": ("Jaipur", "IN"),
    "indore": ("Indore", "IN"),
    "kochi": ("Kochi", "IN"),
    "coimbatore": ("Coimbatore", "IN"),
    "guntur": ("Guntur", "IN"),
    "chilakaluripet": ("Chilakaluripet", "IN"),
    "tenali": ("Tenali", "IN"),
    "narasaraopet": ("Narasaraopet", "IN"),
    "palnadu": ("Palnadu", "IN"),
    "bapatla": ("Bapatla", "IN"),
    "sattenapalle": ("Sattenapalle", "IN"),
    "vijayawada": ("Vijayawada", "IN"),
    "khammam": ("Khammam", "IN"),
    "karimnagar": ("Karimnagar", "IN"),
    "nizamabad": ("Nizamabad", "IN"),
    "salem": ("Salem", "IN"),
    "hubballi": ("Hubballi", "IN"),
    "visakhapatnam": ("Visakhapatnam", "IN"),
    "vizag": ("Visakhapatnam", "IN"),
    "tirupati": ("Tirupati", "IN"),
    "nellore": ("Nellore", "IN"),
    "warangal": ("Warangal", "IN"),
    "kakinada": ("Kakinada", "IN"),
    "rajahmundry": ("Rajahmundry", "IN"),
    "madurai": ("Madurai", "IN"),
    "tirupur": ("Tirupur", "IN"),
    "mysuru": ("Mysuru", "IN"),
    "mysore": ("Mysuru", "IN"),
    "mangaluru": ("Mangaluru", "IN"),
    "nashik": ("Nashik", "IN"),
    "nagpur": ("Nagpur", "IN"),
    "vadodara": ("Vadodara", "IN"),
    "rajkot": ("Rajkot", "IN"),
    "bhopal": ("Bhopal", "IN"),
    "lucknow": ("Lucknow", "IN"),
    "noida": ("Noida", "IN"),
    "gurugram": ("Gurugram", "IN"),
    "gurgaon": ("Gurugram", "IN"),
    "chandigarh": ("Chandigarh", "IN"),
    "patna": ("Patna", "IN"),
    "bhubaneswar": ("Bhubaneswar", "IN"),
    "guwahati": ("Guwahati", "IN"),
    "thiruvananthapuram": ("Thiruvananthapuram", "IN"),
    "dubai": ("Dubai", "AE"),
    "abu dhabi": ("Abu Dhabi", "AE"),
    "sharjah": ("Sharjah", "AE"),
    "ajman": ("Ajman", "AE"),
    "deira": ("Dubai", "AE"),
    "london": ("London", "GB"),
    "manchester": ("Manchester", "GB"),
    "birmingham": ("Birmingham", "GB"),
    "leeds": ("Leeds", "GB"),
    "edinburgh": ("Edinburgh", "GB"),
    "bristol": ("Bristol", "GB"),
    "shoreditch": ("London", "GB"),
    "sydney": ("Sydney", "AU"),
    "melbourne": ("Melbourne", "AU"),
    "brisbane": ("Brisbane", "AU"),
    "perth": ("Perth", "AU"),
    "adelaide": ("Adelaide", "AU"),
    "bondi": ("Sydney", "AU"),
    "new york": ("New York", "US"),
    "brooklyn": ("New York", "US"),
    "san francisco": ("San Francisco", "US"),
    "los angeles": ("Los Angeles", "US"),
    "houston": ("Houston", "US"),
    "dallas": ("Dallas", "US"),
    "seattle": ("Seattle", "US"),
    "miami": ("Miami", "US"),
    "boston": ("Boston", "US"),
    "atlanta": ("Atlanta", "US"),
    "austin": ("Austin", "US"),
    "chicago": ("Chicago", "US"),
    "berlin": ("Berlin", "DE"),
    "tokyo": ("Tokyo", "JP"),
    "nairobi": ("Nairobi", "KE"),
    "sao paulo": ("São Paulo", "BR"),
    "singapore": ("Singapore", "SG"),
    "toronto": ("Toronto", "CA"),
}

for _country_metros in metros().values():
    for _metro in _country_metros:
        CITY_COUNTRY.setdefault(_metro.city.lower(), (_metro.city, _metro.country))

JOB_CUES = frozenset({
    "job", "jobs", "hiring", "intern", "internship", "internships", "vacancy", "vacancies",
    "career", "careers", "salary", "opening", "openings", "remote", "freelance",
    "work", "role", "roles",
})

STOPWORDS = frozenset({
    "in", "at", "near", "around", "for", "with", "best", "top", "find",
    "the", "a", "an", "and", "or", "me", "nearby", "businesses", "business",
    "district", "dist", "zilla",
})


@dataclass(frozen=True)
class ParsedOmniQuery:
    raw: str
    effective_query: str
    corrected_query: str | None
    was_corrected: bool
    clean_query: str | None
    country: str | None
    city: str | None
    suburb: str | None
    category_id: str | None
    category_name: str | None
    host: str | None
    near_me: bool
    intents: tuple[str, ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "raw": self.raw,
            "effective_query": self.effective_query,
            "corrected_query": self.corrected_query,
            "was_corrected": self.was_corrected,
            "clean_query": self.clean_query,
            "country": self.country,
            "city": self.city,
            "suburb": self.suburb,
            "category_id": self.category_id,
            "category_name": self.category_name,
            "host": self.host,
            "near_me": self.near_me,
            "intents": list(self.intents),
        }


def parse_omni_query(q: str, explicit_country: str | None = None, *, exact: bool = False) -> ParsedOmniQuery:
    """Extract domain, typo correction, city/suburb, country, category, and business/jobs intents."""
    raw = (q or "").strip()
    corr = correct_query(raw) if not exact else None
    effective = corr.corrected if (corr and corr.was_corrected) else raw
    tokens = [tok for tok in re.split(r"\s+", effective) if tok]
    lowered = effective.lower()
    near_me = "near me" in lowered or "nearby" in lowered

    host: str | None = None
    if len(tokens) == 1 and "." in tokens[0] and not tokens[0].startswith("@"):
        host = host_of(tokens[0])

    detected_city: str | None = None
    detected_suburb: str | None = None
    detected_country: str | None = explicit_country.upper() if explicit_country and explicit_country != "ALL" else None
    consumed: set[str] = set()

    # Check multi-word city names first
    for phrase, (canonical_city, iso) in sorted(CITY_COUNTRY.items(), key=lambda x: len(x[0]), reverse=True):
        if re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", lowered):
            detected_city = canonical_city
            detected_country = detected_country or iso
            for part in phrase.split():
                consumed.add(part)
            break

    # Check suburb/area names (e.g. Koramangala -> Bengaluru)
    for token in tokens:
        clean_tok = re.sub(r"[^\w]", "", token)
        if not clean_tok:
            continue
        for market in ([detected_country] if detected_country else ["IN", "US", "GB", "AU", "AE"]):
            found = find_suburb(market, clean_tok)
            if found:
                metro_obj, canonical_sub = found
                detected_suburb = canonical_sub
                detected_city = detected_city or metro_obj.city
                detected_country = detected_country or market
                consumed.add(token.lower())
                break
        if detected_suburb:
            break

    # Dynamic Any-City fallback: captures "<category/query> in <any town/city>" even if not in static seed!
    if detected_city is None and not near_me:
        dyn_loc = re.search(r"\b(?:in|near|at|around)\s+([a-zA-Z][a-zA-Z\s]{1,28})$", effective.strip())
        if dyn_loc:
            candidate = dyn_loc.group(1).strip()
            cand_words = [w for w in candidate.split() if w.lower() not in STOPWORDS and w.lower() not in JOB_CUES]
            if 1 <= len(cand_words) <= 3:
                detected_city = " ".join(w.capitalize() for w in cand_words)
                for w in cand_words:
                    consumed.add(w.lower())

    remaining_tokens = [
        tok for tok in tokens
        if tok.lower() not in consumed and tok.lower() not in STOPWORDS
    ]
    clean_text = " ".join(remaining_tokens).strip()

    category_id: str | None = None
    if clean_text:
        category_id = resolve_category(clean_text, detected_country)
        if category_id is None and len(remaining_tokens) > 1:
            for size in (3, 2, 1):
                for i in range(len(remaining_tokens) - size + 1):
                    window = " ".join(remaining_tokens[i : i + size])
                    match = resolve_category(window, detected_country)
                    if match:
                        category_id = match
                        break
                if category_id:
                    break

    cat_obj = get_category(category_id) if category_id else None
    intents: list[str] = []
    lower_set = {re.sub(r"[^\w]", "", t.lower()) for t in tokens}
    if host:
        intents.append("xray")
    if lower_set & JOB_CUES:
        intents.append("jobs")
    if category_id or detected_city or detected_suburb or near_me or not intents:
        intents.append("business")

    clean_query = clean_text or None
    if category_id and clean_query and resolve_category(clean_query, detected_country) == category_id:
        clean_query = None

    return ParsedOmniQuery(
        raw=raw,
        effective_query=effective,
        corrected_query=corr.corrected if (corr and corr.was_corrected) else None,
        was_corrected=bool(corr and corr.was_corrected),
        clean_query=clean_query,
        country=detected_country,
        city=detected_city,
        suburb=detected_suburb,
        category_id=category_id,
        category_name=cat_obj.name if cat_obj else None,
        host=host,
        near_me=near_me,
        intents=tuple(dict.fromkeys(intents)),
    )


async def run_omni_fanout(
    *,
    q: str,
    country: str | None,
    scope: str,
    repository: Any,
    search_index: Any,
    pool: Any = None,
    exact: bool = False,
    lat: float | None = None,
    lon: float | None = None,
    radius_m: float | None = None,
) -> dict[str, Any]:
    """Execute parallel business-only intelligence across businesses, showcase, jobs, and website X-Ray."""
    parsed = parse_omni_query(q, country, exact=exact)
    search_q = parsed.clean_query

    async def fetch_businesses() -> tuple[list[dict[str, Any]], int, str]:
        if search_index is not None and (search_q or parsed.category_id):
            meili_q = search_q or parsed.category_name or parsed.effective_query
            res = await search_index.query(
                meili_q,
                country=parsed.country,
                city=parsed.city,
                category=parsed.category_id,
                lat=lat,
                lon=lon,
                radius_m=radius_m,
                limit=200,
                offset=0,
            )
            if res is not None and res[1] > 0:
                return res[0], res[1], "meilisearch"
        rows, total = await repository.search(
            q=search_q,
            country=parsed.country,
            city=parsed.city,
            category=parsed.category_id,
            kind=None,
            lat=lat,
            lon=lon,
            radius_m=radius_m,
            limit=200,
            offset=0,
        )
        return rows, total, "postgres"

    async def fetch_jobs() -> tuple[list[dict[str, Any]], int]:
        job_q = search_q or (parsed.category_id.replace("-", " ") if parsed.category_id else None)
        return await repository.list_jobs(
            q=job_q,
            country=parsed.country,
            city=parsed.city,
            category=None,
            job_type=None,
            remote=None,
            limit=6,
            offset=0,
        )

    async def fetch_showcase() -> list[dict[str, Any]]:
        if pool is None:
            return []
        term = (search_q or parsed.category_name or parsed.effective_query).lstrip("@").strip()
        rows = await pool.fetch(
            """
            SELECT handle, profile_type::text, display_name, headline, country, city,
                   verification_level::text, skills, availability, whatsapp_enabled
            FROM showcase_profiles
            WHERE is_published
              AND ($2::text IS NULL OR country = $2)
              AND ($3::text IS NULL OR COALESCE(city, '') ILIKE '%' || $3 || '%')
              AND ($1 = '' OR handle ILIKE '%' || $1 || '%'
                   OR display_name ILIKE '%' || $1 || '%'
                   OR COALESCE(headline, '') ILIKE '%' || $1 || '%'
                   OR array_to_string(skills, ' ') ILIKE '%' || $1 || '%')
            LIMIT 24
            """,
            term,
            parsed.country,
            parsed.city,
        )
        return [dict(r) for r in rows]

    async def fetch_sites_posts_groups() -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
        if pool is None:
            return [], [], [], []
        site_term = (search_q or parsed.category_name or "").lstrip("@").strip() or None
        fallback_term = site_term or parsed.city or parsed.effective_query.lstrip("@")
        try:
            sites = await pool.fetch(
                """
                SELECT slug, trade_name, bilingual_name, business_type, entity_archetype, category, tagline,
                       city, suburb, state_region, country, landmark, lat, lon,
                       whatsapp, phone, phone_verified, email_verified, logo_url, verification_level,
                       (SELECT image_url FROM business_photos ph WHERE ph.profile_id = business_profiles.id ORDER BY ph.is_cover DESC, ph.created_at DESC LIMIT 1) AS cover_photo_url,
                       (SELECT count(*) FROM business_photos ph WHERE ph.profile_id = business_profiles.id) AS photo_count,
                       (SELECT count(*) FROM business_proofs pr WHERE pr.profile_id = business_profiles.id) AS proof_count,
                       (SELECT count(*) FROM store_items si WHERE si.profile_id = business_profiles.id) AS item_count
                FROM business_profiles
                WHERE ($1::text IS NULL OR trade_name ILIKE '%' || $1 || '%'
                       OR category ILIKE '%' || $1 || '%'
                       OR COALESCE(tagline, '') ILIKE '%' || $1 || '%'
                       OR COALESCE(about, '') ILIKE '%' || $1 || '%')
                  AND ($2::text IS NULL OR country = $2)
                  AND ($3::text IS NULL OR city ILIKE '%' || $3 || '%' OR COALESCE(suburb, '') ILIKE '%' || $3 || '%')
                ORDER BY (verification_level <> 'self_listed') DESC, phone_verified DESC, created_at DESC
                LIMIT 6
                """,
                site_term,
                parsed.country,
                parsed.city,
            )
            items = await pool.fetch(
                """
                SELECT si.id, si.title, si.description, si.price_amount, si.currency, si.unit, si.moq,
                       si.trade_mode, si.image_url, si.delivery_time, si.warranty_note,
                       bp.slug AS profile_slug, bp.trade_name, bp.city, bp.country, bp.whatsapp
                FROM store_items si
                JOIN business_profiles bp ON bp.id = si.profile_id
                WHERE ($1::text IS NULL OR si.title ILIKE '%' || $1 || '%'
                       OR COALESCE(si.description, '') ILIKE '%' || $1 || '%'
                       OR COALESCE(si.category, '') ILIKE '%' || $1 || '%'
                       OR bp.trade_name ILIKE '%' || $1 || '%'
                       OR bp.category ILIKE '%' || $1 || '%')
                  AND ($2::text IS NULL OR bp.city ILIKE '%' || $2 || '%')
                ORDER BY si.created_at DESC
                LIMIT 6
                """,
                site_term,
                parsed.city,
            )
            posts = await pool.fetch(
                """
                SELECT post.id, post.post_type, post.title, post.body, post.city, post.country,
                       post.price_hint, post.moq_hint, post.photo_url, post.created_at,
                       bp.slug AS profile_slug, bp.trade_name, bp.whatsapp, bp.verification_level,
                       bp.phone_verified, bp.email_verified
                FROM business_posts post
                JOIN business_profiles bp ON bp.id = post.profile_id
                WHERE ($1::text IS NULL OR post.title ILIKE '%' || $1 || '%'
                       OR post.body ILIKE '%' || $1 || '%'
                       OR bp.trade_name ILIKE '%' || $1 || '%'
                       OR bp.category ILIKE '%' || $1 || '%')
                  AND ($2::text IS NULL OR COALESCE(post.city, bp.city) ILIKE '%' || $2 || '%')
                ORDER BY post.created_at DESC
                LIMIT 6
                """,
                site_term,
                parsed.city,
            )
            groups = await pool.fetch(
                """
                SELECT bg.slug, bg.name, bg.industry, bg.city, bg.country, bg.description,
                       (SELECT count(*) FROM group_members gm WHERE gm.group_id = bg.id) AS member_count
                FROM business_groups bg
                WHERE bg.name ILIKE '%' || $1 || '%'
                   OR bg.industry ILIKE '%' || $1 || '%'
                   OR bg.city ILIKE '%' || $1 || '%'
                LIMIT 4
                """,
                fallback_term,
            )
            return (
                [dict(r) for r in sites],
                [
                    {
                        **dict(r),
                        "id": str(r["id"]),
                        "price_amount": float(r["price_amount"]) if r["price_amount"] is not None else None,
                    }
                    for r in items
                ],
                [{**dict(r), "id": str(r["id"]), "created_at": r["created_at"].isoformat()} for r in posts],
                [dict(r) for r in groups],
            )
        except Exception:  # noqa: BLE001
            return [], [], [], []

    async def fetch_xray() -> dict[str, Any] | None:
        if not parsed.host:
            return None
        return await repository.xray_by_host(parsed.host)

    biz_res, job_res, showcase_res, xray_res, network_res = await asyncio.gather(
        fetch_businesses(),
        fetch_jobs(),
        fetch_showcase(),
        fetch_xray(),
        fetch_sites_posts_groups(),
    )

    biz_rows, biz_total, engine = biz_res
    job_rows, job_total = job_res
    sites_res, store_items_res, posts_res, groups_res = network_res

    return {
        "parsed": parsed.as_dict(),
        "engine": engine,
        "businesses": {"total": biz_total, "cards": biz_rows},
        "jobs": {"total": job_total, "items": job_rows},
        "showcase": showcase_res,
        "sites": sites_res,
        "store_items": store_items_res,
        "posts": posts_res,
        "groups": groups_res,
        "xray": xray_res,
    }
