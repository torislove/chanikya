"""Canonical category taxonomy and resolution across all 15 commercial & study pillars.

One tree, per-market aliases. Resolution is worldwide: any country uses the
`common` aliases, and launch markets add their own spellings on top.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from .categories_b2b import B2B_CATEGORIES
from .categories_core import CORE_CATEGORIES
from .category_types import PILLARS, Category, Pillar
from .enums import normalize_country

SEED_CATEGORIES: tuple[Category, ...] = CORE_CATEGORIES + B2B_CATEGORIES


def _key(text: str) -> str:
    return re.sub(r"[^\w]+", " ", text.lower()).strip()


def _aliases(category: Category, market: str | None) -> list[str]:
    names = [category.name, category.id.replace("-", " ")]
    names.extend(category.aliases.get("common", ()))
    if market is not None:
        names.extend(category.aliases.get(market, ()))
    return [_key(name) for name in names]


def resolve_category(text: str | None, country: str | None = None) -> str | None:
    """Resolve a category name or alias to a canonical id, or None if unknown."""
    key = _key(text or "")
    if not key:
        return None
    market = normalize_country(country)
    query_tokens = set(key.split())

    for category in SEED_CATEGORIES:
        if key in _aliases(category, market):
            return category.id

    partial: list[str] = []
    for category in SEED_CATEGORIES:
        for alias in _aliases(category, market):
            alias_tokens = set(alias.split())
            if alias_tokens and (alias_tokens <= query_tokens or query_tokens <= alias_tokens):
                partial.append(category.id)
                break
    return partial[0] if len(partial) == 1 else None


def get_category(category_id: str) -> Category | None:
    for category in SEED_CATEGORIES:
        if category.id == category_id:
            return category
    return None


def list_pillars() -> tuple[Pillar, ...]:
    return PILLARS


def search_categories(
    query: str | None = None,
    pillar: str | None = None,
    country: str | None = None,
    limit: int = 100,
) -> list[Category]:
    """Filter categories by pillar and/or alias match for fast UI typeahead."""
    needle = _key(query or "")
    market = normalize_country(country)
    matches: list[Category] = []
    for category in SEED_CATEGORIES:
        if pillar and category.sector != pillar:
            continue
        if needle:
            haystack = " ".join(_aliases(category, market))
            codes = " ".join(category.naics + category.sic_uk + category.anzsic + category.nic_in + category.uae_activity)
            if needle not in haystack and needle not in codes.lower():
                continue
        matches.append(category)
        if len(matches) >= limit:
            break
    return matches


def industries_for(category_id: str) -> dict[str, tuple[str, ...]]:
    """Code arrays for one category, empty where the mapping is not yet verified."""
    category = get_category(category_id)
    if category is None:
        return {}
    return {
        "naics": category.naics,
        "sic_uk": category.sic_uk,
        "anzsic": category.anzsic,
        "nic_in": category.nic_in,
        "uae_activity": category.uae_activity,
    }


@lru_cache(maxsize=1)
def load_full_taxonomy() -> dict[str, Any]:
    """Load the complete exported scraper taxonomy JSON (umbrellas, sub-umbrellas, subcategories)."""
    path = Path(__file__).resolve().with_name("taxonomy_full.json")
    if not path.exists():
        return {"umbrellas": [], "items": []}
    return json.loads(path.read_text(encoding="utf-8"))


def list_full_taxonomy_for_country(
    country: str = "IN",
    q: str | None = None,
    umbrella_id: str | None = None,
    lane: str | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Return localized (umbrellas, categories) merging SEED_CATEGORIES + full scraper taxonomy."""
    cc = (country or "IN").strip().upper()
    raw = load_full_taxonomy()

    by_id: dict[str, dict[str, Any]] = {}
    for cat in SEED_CATEGORIES:
        merged_aliases = list(dict.fromkeys([*cat.aliases.get("common", ()), *cat.aliases.get(cc, ())]))
        inferred_lane = "b2b" if cat.sector in ("industry", "trade", "logistics", "software") else "b2c"
        by_id[cat.id] = {
            "id": cat.id,
            "name": cat.name,
            "sector": cat.sector,
            "query": cat.name,
            "lane": inferred_lane,
            "is_umbrella": False,
            "parent_umbrella_id": None,
            "parent_umbrella_name": None,
            "sub_umbrella_name": None,
            "aliases": merged_aliases,
            "subcategories": merged_aliases,
        }

    for entry in raw.get("items") or []:
        eid = str(entry.get("id") or "").strip()
        if not eid:
            continue
        sub_map = entry.get("subcategories_by_country") or {}
        subs = list(
            dict.fromkeys(
                sub_map.get(cc) or sub_map.get("default") or entry.get("subcategories") or []
            )
        )
        aliases = list(dict.fromkeys([*(entry.get("aliases") or []), *subs]))
        if eid in by_id:
            existing = by_id[eid]
            existing["subcategories"] = list(dict.fromkeys([*existing["subcategories"], *subs]))
            existing["aliases"] = list(dict.fromkeys([*existing["aliases"], *aliases]))
            for field in ("is_umbrella", "parent_umbrella_id", "parent_umbrella_name", "sub_umbrella_name", "lane"):
                if entry.get(field) not in (None, ""):
                    existing[field] = entry[field]
            if not existing.get("query") and entry.get("query"):
                existing["query"] = entry["query"]
        else:
            by_id[eid] = {
                "id": eid,
                "name": entry.get("name") or eid,
                "sector": entry.get("sector") or "Services & Trades",
                "query": entry.get("query") or entry.get("name") or eid,
                "lane": entry.get("lane") or "b2c",
                "is_umbrella": bool(entry.get("is_umbrella")),
                "parent_umbrella_id": entry.get("parent_umbrella_id"),
                "parent_umbrella_name": entry.get("parent_umbrella_name"),
                "sub_umbrella_name": entry.get("sub_umbrella_name"),
                "country_code": entry.get("country_code"),
                "aliases": aliases,
                "subcategories": subs,
            }

    umbrellas: list[dict[str, Any]] = []
    for u in raw.get("umbrellas") or []:
        sub_map = u.get("subcategories_by_country") or {}
        u_subs = list(dict.fromkeys(sub_map.get(cc) or sub_map.get("default") or []))
        umbrellas.append(
            {
                "id": u["id"],
                "key": u.get("key") or u["id"],
                "name": u["name"],
                "sector": u.get("sector") or "Services & Trades",
                "lane": u.get("lane") or "b2c",
                "query": u.get("query") or u["name"],
                "subcategories": u_subs,
            }
        )

    items = list(by_id.values())
    if umbrella_id and umbrella_id.strip():
        uid = umbrella_id.strip().lower()
        items = [it for it in items if it.get("id") == uid or (it.get("parent_umbrella_id") or "").lower() == uid]
    if lane and lane.strip():
        ln = lane.strip().lower()
        items = [it for it in items if (it.get("lane") or "b2c").lower() == ln]
    if q and q.strip():
        needle = q.strip().lower()
        items = [
            it
            for it in items
            if needle in it["name"].lower()
            or needle in (it.get("sector") or "").lower()
            or needle in (it.get("parent_umbrella_name") or "").lower()
            or needle in (it.get("sub_umbrella_name") or "").lower()
            or any(needle in a.lower() for a in it.get("aliases") or [])
            or any(needle in s.lower() for s in it.get("subcategories") or [])
        ]

    return umbrellas, items
