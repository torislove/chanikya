"""Omni-Search intelligent query parser & parallel fanout engine.

Turns a single human query (e.g. "cnc job work pune", "organic chemistry textbook",
"koramangala.example") into parsed location, category, domain, and intent signals
without forcing the user through 10 dropdown filters.
"""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from typing import Any

from shared_schemas.categories import get_category, resolve_category
from shared_schemas.geo import find_suburb, metros

from .blocking import host_of
from .gurukul import DEFAULT_SOURCES as GURUKUL_DEFAULT_SOURCES
from .gurukul import search as gurukul_search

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
    "kochi": ("Kochi", "IN"),
    "coimbatore": ("Coimbatore", "IN"),
    "dubai": ("Dubai", "AE"),
    "abu dhabi": ("Abu Dhabi", "AE"),
    "sharjah": ("Sharjah", "AE"),
    "deira": ("Dubai", "AE"),
    "london": ("London", "GB"),
    "manchester": ("Manchester", "GB"),
    "birmingham": ("Birmingham", "GB"),
    "shoreditch": ("London", "GB"),
    "sydney": ("Sydney", "AU"),
    "melbourne": ("Melbourne", "AU"),
    "bondi": ("Sydney", "AU"),
    "new york": ("New York", "US"),
    "brooklyn": ("New York", "US"),
    "san francisco": ("San Francisco", "US"),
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

STUDY_CUES = frozenset({
    "paper", "papers", "research", "textbook", "book", "books", "study", "course",
    "arxiv", "pubmed", "theorem", "algorithm", "algorithms", "physics", "chemistry", "biology",
    "math", "mathematics", "calculus", "algebra", "notes", "openstax", "gutenberg",
    "neural", "quantum", "machine", "learning", "deep", "rag", "explain", "what",
    "how", "why", "transformer", "transformers", "economics", "history", "tutorial",
    "python", "javascript", "rust", "exam", "syllabus", "university",
})

JOB_CUES = frozenset({
    "job", "jobs", "hiring", "intern", "internship", "vacancy", "vacancies",
    "career", "careers", "salary", "opening", "openings", "remote", "freelance",
    "work", "role", "roles",
})

STOPWORDS = frozenset({"in", "at", "near", "around", "for", "with", "best", "top", "find", "the", "a", "an", "and", "or"})


@dataclass(frozen=True)
class ParsedOmniQuery:
    raw: str
    clean_query: str | None
    country: str | None
    city: str | None
    category_id: str | None
    category_name: str | None
    host: str | None
    intents: tuple[str, ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "raw": self.raw,
            "clean_query": self.clean_query,
            "country": self.country,
            "city": self.city,
            "category_id": self.category_id,
            "category_name": self.category_name,
            "host": self.host,
            "intents": list(self.intents),
        }


def parse_omni_query(q: str, explicit_country: str | None = None) -> ParsedOmniQuery:
    """Extract domain, city, country, category, and intents from natural text."""
    raw = (q or "").strip()
    tokens = [tok for tok in re.split(r"\s+", raw) if tok]
    lowered = raw.lower()

    host: str | None = None
    if len(tokens) == 1 and "." in tokens[0] and not tokens[0].startswith("@"):
        host = host_of(tokens[0])

    detected_city: str | None = None
    detected_country: str | None = explicit_country.upper() if explicit_country and explicit_country != "ALL" else None
    consumed: set[str] = set()

    # Check multi-word city/area names first, then single tokens
    for phrase, (canonical_city, iso) in sorted(CITY_COUNTRY.items(), key=lambda x: len(x[0]), reverse=True):
        if re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", lowered):
            detected_city = canonical_city
            detected_country = detected_country or iso
            for part in phrase.split():
                consumed.add(part)
            break

    # Check area-to-city swaps for launch markets (e.g. Koramangala -> Bengaluru)
    if detected_city is None:
        for token in tokens:
            clean_tok = re.sub(r"[^\w]", "", token)
            for market in ([detected_country] if detected_country else ["IN", "US", "GB", "AU", "AE"]):
                found = find_suburb(market, clean_tok)
                if found:
                    detected_city = found[0].city
                    detected_country = detected_country or market
                    consumed.add(token.lower())
                    break
            if detected_city:
                break

    # Strip location & stopwords to resolve category and clean query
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
    if lower_set & STUDY_CUES:
        intents.append("study")
    if lower_set & JOB_CUES:
        intents.append("jobs")
    if category_id or detected_city or not intents:
        intents.append("business")

    # If the remaining text resolves cleanly as the category itself, do not over-filter business names
    clean_query = clean_text or None
    if category_id and clean_query and resolve_category(clean_query, detected_country) == category_id:
        clean_query = None

    return ParsedOmniQuery(
        raw=raw,
        clean_query=clean_query,
        country=detected_country,
        city=detected_city,
        category_id=category_id,
        category_name=cat_obj.name if cat_obj else None,
        host=host,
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
    include_study: bool = True,
) -> dict[str, Any]:
    """Execute parallel backend intelligence across businesses, showcase, jobs, xray, news, and study."""
    parsed = parse_omni_query(q, country)
    search_q = parsed.clean_query

    async def fetch_businesses() -> tuple[list[dict[str, Any]], int, str]:
        if search_index is not None and (search_q or parsed.category_id):
            meili_q = search_q or parsed.category_name or parsed.raw
            res = await search_index.query(
                meili_q,
                country=parsed.country,
                city=parsed.city,
                category=parsed.category_id,
                limit=16,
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
            lat=None,
            lon=None,
            radius_m=None,
            limit=16,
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
        term = (search_q or parsed.raw).lstrip("@")
        rows = await pool.fetch(
            """
            SELECT handle, profile_type::text, display_name, headline, country, city,
                   verification_level::text, skills, availability, whatsapp_enabled
            FROM showcase_profiles
            WHERE is_published
              AND (handle ILIKE '%' || $1 || '%'
                   OR display_name ILIKE '%' || $1 || '%'
                   OR COALESCE(headline, '') ILIKE '%' || $1 || '%'
                   OR array_to_string(skills, ' ') ILIKE '%' || $1 || '%')
            LIMIT 6
            """,
            term,
        )
        return [dict(r) for r in rows]

    async def fetch_xray() -> dict[str, Any] | None:
        if not parsed.host:
            return None
        return await repository.xray_by_host(parsed.host)

    async def fetch_news() -> list[dict[str, Any]]:
        return await repository.news(parsed.country, None, 5)

    async def fetch_study() -> dict[str, Any] | None:
        if not include_study or (scope != "gurukul" and "study" not in parsed.intents):
            return None
        try:
            return await asyncio.wait_for(
                gurukul_search(parsed.raw, GURUKUL_DEFAULT_SOURCES[:3], limit=5),
                timeout=4.5,
            )
        except Exception:  # noqa: BLE001
            return None

    biz_res, job_res, showcase_res, xray_res, news_res, study_res = await asyncio.gather(
        fetch_businesses(),
        fetch_jobs(),
        fetch_showcase(),
        fetch_xray(),
        fetch_news(),
        fetch_study(),
    )

    biz_rows, biz_total, engine = biz_res
    job_rows, job_total = job_res

    return {
        "parsed": parsed.as_dict(),
        "engine": engine,
        "businesses": {"total": biz_total, "cards": biz_rows},
        "jobs": {"total": job_total, "items": job_rows},
        "showcase": showcase_res,
        "xray": xray_res,
        "news": news_res,
        "study": study_res,
    }
