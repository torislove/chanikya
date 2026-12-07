"""Canonical category taxonomy and resolution across all 15 commercial & study pillars.

One tree, per-market aliases. Resolution is worldwide: any country uses the
`common` aliases, and launch markets add their own spellings on top.
"""

from __future__ import annotations

import re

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
