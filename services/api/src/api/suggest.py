"""Google-class business & professional search intelligence: 1-char autocomplete & typo correction.

Uses Damerau-Levenshtein edit distance over 86+ business categories, 200+ aliases,
cities/suburbs, live indexed businesses, hosted websites/storefronts, catalog items,
business groups, and fee-free jobs.
"""

from __future__ import annotations

import asyncio
import re
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

from shared_schemas.categories import SEED_CATEGORIES
from shared_schemas.geo import metros

STOPWORDS = frozenset({
    "in", "at", "near", "around", "for", "with", "best", "top", "find",
    "the", "a", "an", "and", "or", "of", "to", "by", "me", "my", "on", "from",
})

COMMON_BUSINESS_WORDS = (
    "business", "businesses", "company", "companies", "shop", "store", "clinic",
    "hospital", "dentist", "dentists", "dental", "doctor", "pharmacy", "diagnostics",
    "plumber", "plumbing", "electrician", "electrical", "carpenter", "ac", "repair",
    "mechanic", "garage", "bakery", "restaurant", "cafe", "catering", "hotel",
    "salon", "gym", "fitness", "yoga", "hardware", "solar", "packaging", "logistics",
    "transport", "courier", "accounting", "accountant", "chartered", "lawyer", "legal",
    "consultant", "architect", "designer", "marketing", "software", "website", "printing",
    "furniture", "textile", "garment", "jewellery", "grocery", "supermarket", "kirana",
    "wholesale", "manufacturer", "supplier", "exporter", "contractor", "builder", "interior",
    "machining", "lathe", "welding", "fabrication", "steel", "plastics", "chemicals",
    "paints", "paint", "photography", "photographer", "studio", "moments", "hardware",
    "job", "jobs", "hiring", "apprentice", "remote", "freelance", "freelancer",
    "professional", "professionals", "technician", "operator", "engineer", "manager",
    "whatsapp", "phone", "verified", "contact", "directory", "showcase", "group", "groups",
)

_CANONICAL_CITIES: dict[str, str] = {
    "bengaluru": "Bengaluru",
    "bangalore": "Bengaluru",
    "mumbai": "Mumbai",
    "delhi": "Delhi",
    "pune": "Pune",
    "hyderabad": "Hyderabad",
    "chennai": "Chennai",
    "kolkata": "Kolkata",
    "ahmedabad": "Ahmedabad",
    "surat": "Surat",
    "jaipur": "Jaipur",
    "indore": "Indore",
    "kochi": "Kochi",
    "coimbatore": "Coimbatore",
    "guntur": "Guntur",
    "chilakaluripet": "Chilakaluripet",
    "chilakluripet": "Chilakaluripet",
    "tenali": "Tenali",
    "narasaraopet": "Narasaraopet",
    "palnadu": "Palnadu",
    "bapatla": "Bapatla",
    "sattenapalle": "Sattenapalle",
    "khammam": "Khammam",
    "karimnagar": "Karimnagar",
    "nizamabad": "Nizamabad",
    "salem": "Salem",
    "vijayawada": "Vijayawada",
    "visakhapatnam": "Visakhapatnam",
    "vizag": "Visakhapatnam",
    "tirupati": "Tirupati",
    "nellore": "Nellore",
    "warangal": "Warangal",
    "kakinada": "Kakinada",
    "rajahmundry": "Rajahmundry",
    "madurai": "Madurai",
    "tirupur": "Tirupur",
    "trichy": "Tiruchirappalli",
    "mysuru": "Mysuru",
    "mysore": "Mysuru",
    "mangaluru": "Mangaluru",
    "hubli": "Hubballi",
    "nashik": "Nashik",
    "nagpur": "Nagpur",
    "vadodara": "Vadodara",
    "rajkot": "Rajkot",
    "bhopal": "Bhopal",
    "lucknow": "Lucknow",
    "kanpur": "Kanpur",
    "noida": "Noida",
    "gurugram": "Gurugram",
    "gurgaon": "Gurugram",
    "chandigarh": "Chandigarh",
    "patna": "Patna",
    "bhubaneswar": "Bhubaneswar",
    "guwahati": "Guwahati",
    "thiruvananthapuram": "Thiruvananthapuram",
    "dubai": "Dubai",
    "abu dhabi": "Abu Dhabi",
    "sharjah": "Sharjah",
    "ajman": "Ajman",
    "london": "London",
    "manchester": "Manchester",
    "birmingham": "Birmingham",
    "leeds": "Leeds",
    "edinburgh": "Edinburgh",
    "bristol": "Bristol",
    "sydney": "Sydney",
    "melbourne": "Melbourne",
    "brisbane": "Brisbane",
    "perth": "Perth",
    "adelaide": "Adelaide",
    "austin": "Austin",
    "chicago": "Chicago",
    "brooklyn": "New York",
    "new york": "New York",
    "san francisco": "San Francisco",
    "los angeles": "Los Angeles",
    "houston": "Houston",
    "dallas": "Dallas",
    "seattle": "Seattle",
    "miami": "Miami",
    "boston": "Boston",
    "atlanta": "Atlanta",
    "singapore": "Singapore",
    "toronto": "Toronto",
    "berlin": "Berlin",
    "tokyo": "Tokyo",
    "nairobi": "Nairobi",
}

_CANONICAL_SUBURBS: dict[str, tuple[str, str]] = {}
for _metro_list in metros().values():
    for _m in _metro_list:
        _CANONICAL_CITIES.setdefault(_m.city.lower(), _m.city)
        for _sname, _saliases in _m.suburbs:
            _CANONICAL_SUBURBS[_sname.lower()] = (_sname, _m.city)
            for _sa in _saliases:
                _CANONICAL_SUBURBS[_sa.lower()] = (_sname, _m.city)

_CATEGORY_TERMS: list[tuple[str, str, str]] = []
_VOCAB_DISPLAY: dict[str, str] = {}

for _w in COMMON_BUSINESS_WORDS:
    _VOCAB_DISPLAY[_w.lower()] = _w.lower()

for _k, _disp in _CANONICAL_CITIES.items():
    _VOCAB_DISPLAY[_k] = _disp

for _k, (_sname, _city) in _CANONICAL_SUBURBS.items():
    _VOCAB_DISPLAY[_k] = _sname

for _cat in SEED_CATEGORIES:
    _CATEGORY_TERMS.append((_cat.name.lower(), _cat.name, _cat.sector))
    for _tok in re.findall(r"[a-zA-Z]{3,}", _cat.name.lower()):
        _VOCAB_DISPLAY.setdefault(_tok, _tok)
    for _aliases in _cat.aliases.values():
        for _alias in _aliases:
            _CATEGORY_TERMS.append((_alias.lower(), _cat.name, _cat.sector))
            for _tok in re.findall(r"[a-zA-Z]{3,}", _alias.lower()):
                _VOCAB_DISPLAY.setdefault(_tok, _tok)


def damerau_distance(a: str, b: str, max_dist: int = 2) -> int:
    """Fast Damerau-Levenshtein distance with early-exit length bound."""
    la, lb = len(a), len(b)
    if abs(la - lb) > max_dist:
        return max_dist + 1
    if a == b:
        return 0
    dp = [[0] * (lb + 1) for _ in range(la + 1)]
    for i in range(la + 1):
        dp[i][0] = i
    for j in range(lb + 1):
        dp[0][j] = j
    for i in range(1, la + 1):
        row_min = max_dist + 1
        for j in range(1, lb + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            val = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                val = min(val, dp[i - 2][j - 2] + 1)
            dp[i][j] = val
            row_min = min(row_min, val)
        if row_min > max_dist:
            return max_dist + 1
    return dp[la][lb]


@dataclass(frozen=True)
class TypoCorrection:
    raw: str
    corrected: str
    was_corrected: bool
    corrections: tuple[dict[str, str], ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "raw": self.raw,
            "corrected": self.corrected,
            "was_corrected": self.was_corrected,
            "corrections": list(self.corrections),
        }


def correct_query(q: str, extra_terms: Iterable[str] = ()) -> TypoCorrection:
    """Correct misspellings in business queries while preserving domains, @handles, and valid terms."""
    raw = (q or "").strip()
    if not raw:
        return TypoCorrection(raw="", corrected="", was_corrected=False, corrections=())

    vocab = dict(_VOCAB_DISPLAY)
    for term in extra_terms:
        clean = term.strip()
        if len(clean) >= 3:
            vocab.setdefault(clean.lower(), clean)

    tokens = raw.split()
    out_tokens: list[str] = []
    changes: list[dict[str, str]] = []

    for tok in tokens:
        if "." in tok or tok.startswith("@") or any(ch.isdigit() for ch in tok):
            out_tokens.append(tok)
            continue

        stripped = re.sub(r"^[^\w]+|[^\w]+$", "", tok)
        low = stripped.lower()
        if len(low) < 4 or low in STOPWORDS or low in vocab:
            out_tokens.append(tok)
            continue

        max_d = 1 if len(low) <= 5 else 2
        best_word: str | None = None
        best_score = (max_d + 1, 999)

        for cand_low, cand_disp in vocab.items():
            if abs(len(cand_low) - len(low)) > max_d:
                continue
            if len(low) <= 5 and cand_low[0] != low[0]:
                continue
            dist = damerau_distance(low, cand_low, max_d)
            if dist <= max_d:
                prefix_penalty = 0 if cand_low[0] == low[0] else 1
                len_diff = abs(len(cand_low) - len(low))
                score = (dist, prefix_penalty * 10 + len_diff)
                if score < best_score:
                    best_score = score
                    best_word = cand_disp

        if best_word and best_word.lower() != low:
            replaced = tok.replace(stripped, best_word, 1)
            out_tokens.append(replaced)
            changes.append({"from": stripped, "to": best_word})
        else:
            out_tokens.append(tok)

    corrected = " ".join(out_tokens)
    return TypoCorrection(
        raw=raw,
        corrected=corrected,
        was_corrected=bool(changes) and corrected.lower() != raw.lower(),
        corrections=tuple(changes),
    )


async def build_suggestions(
    *,
    q: str,
    country: str | None,
    repository: Any,
    pool: Any = None,
    limit: int = 9,
) -> dict[str, Any]:
    """Return Google-like instant autocomplete across businesses, websites, products, categories, locations, groups & jobs."""
    raw = (q or "").strip()
    if not raw:
        popular = [
            {"text": "Dentists in Guntur", "kind": "category", "subtitle": "Verified clinics · Brodipet, Guntur"},
            {"text": "Dentists in Bengaluru", "kind": "category", "subtitle": "Verified local businesses"},
            {"text": "CNC machining in Pune", "kind": "category", "subtitle": "B2B manufacturing"},
            {"text": "Chartered Accountants", "kind": "category", "subtitle": "Verified professionals"},
        ]
        return {"query": "", "corrected_query": "", "was_corrected": False, "suggestions": popular[:limit]}

    corr = correct_query(raw)
    effective_q = corr.corrected if corr.was_corrected else raw
    lower_q = effective_q.lower()
    country_norm = country.upper() if country and country != "ALL" else None

    async def fetch_biz() -> list[dict[str, Any]]:
        try:
            rows, _ = await repository.search(
                q=effective_q, country=country_norm, city=None, category=None, kind=None,
                lat=None, lon=None, radius_m=None, limit=3, offset=0,
            )
            return rows
        except Exception:  # noqa: BLE001
            return []

    async def fetch_sites_and_items() -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
        if pool is None:
            return [], [], []
        try:
            sites = await pool.fetch(
                """
                SELECT slug, trade_name, category, city, country, business_type
                FROM business_profiles
                WHERE trade_name ILIKE '%' || $1 || '%'
                   OR category ILIKE '%' || $1 || '%'
                   OR city ILIKE '%' || $1 || '%'
                   OR slug ILIKE '%' || $1 || '%'
                LIMIT 3
                """,
                effective_q,
            )
            items = await pool.fetch(
                """
                SELECT si.title, si.price_amount, si.currency, bp.slug, bp.trade_name
                FROM store_items si
                JOIN business_profiles bp ON bp.id = si.profile_id
                WHERE si.title ILIKE '%' || $1 || '%' OR COALESCE(si.category, '') ILIKE '%' || $1 || '%'
                LIMIT 2
                """,
                effective_q,
            )
            groups = await pool.fetch(
                """
                SELECT slug, name, city, industry
                FROM business_groups
                WHERE name ILIKE '%' || $1 || '%' OR industry ILIKE '%' || $1 || '%' OR city ILIKE '%' || $1 || '%'
                LIMIT 2
                """,
                effective_q,
            )
            return [dict(r) for r in sites], [dict(r) for r in items], [dict(r) for r in groups]
        except Exception:  # noqa: BLE001
            return [], [], []

    async def fetch_jobs() -> list[dict[str, Any]]:
        try:
            rows, _ = await repository.list_jobs(
                q=effective_q, country=country_norm, city=None, category=None,
                job_type=None, remote=None, limit=2, offset=0,
            )
            return rows
        except Exception:  # noqa: BLE001
            return []

    biz_rows, (site_rows, item_rows, group_rows), job_rows = await asyncio.gather(
        fetch_biz(),
        fetch_sites_and_items(),
        fetch_jobs(),
    )

    suggestions: list[dict[str, Any]] = []
    seen: set[str] = set()

    def push(item: dict[str, Any]) -> None:
        key = f"{item['kind']}:{item['text'].lower()}"
        if key not in seen and len(suggestions) < limit:
            seen.add(key)
            suggestions.append(item)

    if corr.was_corrected:
        push({"text": corr.corrected, "kind": "correction", "subtitle": "Auto-corrected spelling"})

    # Instant Google-style Category + Location combo matching (e.g. "dent", "dentists in g", "dentists in guntur")
    loc_split = re.match(r"^(.+?)\s+(?:in|near|at)\s+([a-zA-Z\s]*)$", lower_q)
    cat_query_part = loc_split.group(1).strip() if loc_split else lower_q
    city_prefix_part = loc_split.group(2).strip() if loc_split else ""

    cat_matches: list[tuple[int, str, str]] = []
    seen_cats: set[str] = set()
    for phrase, label, sector in _CATEGORY_TERMS:
        if label in seen_cats:
            continue
        if phrase.startswith(cat_query_part):
            seen_cats.add(label)
            cat_matches.append((0, label, sector))
        elif len(cat_query_part) >= 2 and (
            cat_query_part in phrase
            or any(tok in phrase for tok in cat_query_part.split() if len(tok) >= 3 and tok not in STOPWORDS)
        ):
            seen_cats.add(label)
            cat_matches.append((1, label, sector))
    cat_matches.sort(key=lambda x: (x[0], len(x[1])))

    if loc_split and cat_matches:
        top_label, top_sector = cat_matches[0][1], cat_matches[0][2]
        matched_cities = [
            disp for k, disp in _CANONICAL_CITIES.items()
            if (not city_prefix_part or k.startswith(city_prefix_part) or disp.lower().startswith(city_prefix_part))
        ]
        unique_cities = list(dict.fromkeys(matched_cities))[:4]
        for city_name in unique_cities:
            push({
                "text": f"{top_label} in {city_name}",
                "kind": "category",
                "subtitle": f"Category + Location · {top_sector.replace('_', ' ').title()}",
            })
        if city_prefix_part and not unique_cities and len(city_prefix_part) >= 2:
            pretty_city = " ".join(w.capitalize() for w in city_prefix_part.split())
            push({
                "text": f"{top_label} in {pretty_city}",
                "kind": "category",
                "subtitle": f"Search {top_label} in {pretty_city}",
            })
    else:
        detected_city = next((disp for k, disp in _CANONICAL_CITIES.items() if re.search(rf"(?<!\w){re.escape(k)}(?!\w)", lower_q)), None)
        for idx, (_, label, sector) in enumerate(cat_matches[:3]):
            text = f"{label} in {detected_city}" if detected_city and detected_city.lower() not in label.lower() else label
            push({"text": text, "kind": "category", "subtitle": f"Category · {sector.replace('_', ' ').title()}"})
            if idx == 0 and not detected_city and len(lower_q) >= 3:
                push({"text": f"{label} in Guntur", "kind": "category", "subtitle": "Popular location search"})
                push({"text": f"{label} near me", "kind": "location", "subtitle": "Use my live GPS location"})

    # Hosted Business & Professional Websites
    for s in site_rows:
        push({
            "text": s["trade_name"],
            "kind": "site",
            "subtitle": f"Website & Store · {s['city']}, {s['country']} · {s['category']}",
            "route": f"/b/{s['slug']}",
        })

    # Online Storefront Products / Services
    for it in item_rows:
        price_str = f"{it['currency']} {float(it['price_amount']):,.0f}" if it.get("price_amount") is not None else "Quote"
        owner = it.get("trade_name") or "Storefront"
        item_slug = it.get("slug") or it.get("profile_slug")
        push({
            "text": it["title"],
            "kind": "product",
            "subtitle": f"Store item · {owner} · {price_str}",
            **({"route": f"/b/{item_slug}"} if item_slug else {}),
        })

    # Verified Directory Businesses
    for row in biz_rows:
        loc = ", ".join(filter(None, [row.get("city"), row.get("country")]))
        push({"text": row["name"], "kind": "business", "subtitle": f"Business · {loc}" if loc else "Business"})

    # Matching Cities & Suburbs
    for key, disp in _CANONICAL_CITIES.items():
        if key.startswith(lower_q):
            push({"text": f"Businesses in {disp}", "kind": "location", "subtitle": f"Location · {disp}"})
    for key, (sname, city) in _CANONICAL_SUBURBS.items():
        if key.startswith(lower_q):
            push({"text": f"Businesses near {sname}, {city}", "kind": "location", "subtitle": f"Area · {city}"})

    # Matching Business Community Groups
    for g in group_rows:
        push({
            "text": g["name"],
            "kind": "group",
            "subtitle": f"Community Group · {g['city']} · {g['industry']}",
            "route": f"/groups/{g['slug']}",
        })

    # Matching Jobs
    for j in job_rows:
        loc = "Remote" if j.get("is_remote") else (j.get("city") or j.get("country") or "")
        push({"text": j["title"], "kind": "job", "subtitle": f"Job · {j.get('employer_name', '')} · {loc}"})

    return {
        "query": raw,
        "corrected_query": corr.corrected,
        "was_corrected": corr.was_corrected,
        "suggestions": suggestions[:limit],
    }
