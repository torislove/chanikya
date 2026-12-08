"""Categories: 15-pillar worldwide catalogue, searchable aliases, and free-text resolution."""

from __future__ import annotations

from fastapi import APIRouter, Query, Request
from shared_schemas.categories import (
    SEED_CATEGORIES,
    list_full_taxonomy_for_country,
    list_pillars,
    resolve_category,
    search_categories,
)

router = APIRouter(tags=["catalog"])


@router.get("/categories")
async def categories(
    request: Request,
    q: str | None = Query(default=None, max_length=80),
    pillar: str | None = Query(default=None, max_length=40),
    country: str | None = Query(default=None, max_length=2),
    umbrella: str | None = Query(default=None, max_length=80),
) -> dict:
    db_rows = await request.app.state.repository.categories()
    counts = {row["id"]: int(row.get("businesses") or 0) for row in db_rows}

    if q or pillar:
        matched_seed = search_categories(query=q, pillar=pillar, country=country, limit=200)
    else:
        matched_seed = list(SEED_CATEGORIES)

    seed_by_id = {cat.id: cat for cat in SEED_CATEGORIES}
    umbrellas, full_items = list_full_taxonomy_for_country(
        country=country or "IN",
        q=q,
        umbrella_id=umbrella,
    )
    items_by_id: dict[str, dict] = {}
    for cat in matched_seed:
        items_by_id[cat.id] = {
            "id": cat.id,
            "name": cat.name,
            "sector": cat.sector,
            "aliases": list(cat.aliases.get(country.upper(), ()) if country else cat.aliases.get("common", ())),
            "businesses": counts.get(cat.id, 0),
            "naics": list(cat.naics),
        }
    for ext in full_items:
        eid = ext["id"]
        if pillar and ext.get("sector") != pillar and eid not in items_by_id:
            continue
        if eid in items_by_id:
            items_by_id[eid].update(
                {
                    "lane": ext.get("lane"),
                    "is_umbrella": ext.get("is_umbrella"),
                    "parent_umbrella_id": ext.get("parent_umbrella_id"),
                    "parent_umbrella_name": ext.get("parent_umbrella_name"),
                    "sub_umbrella_name": ext.get("sub_umbrella_name"),
                    "subcategories": ext.get("subcategories", []),
                }
            )
        else:
            sc = seed_by_id.get(eid)
            items_by_id[eid] = {
                "id": eid,
                "name": ext["name"],
                "sector": ext["sector"],
                "aliases": ext.get("aliases", []),
                "subcategories": ext.get("subcategories", []),
                "lane": ext.get("lane", "b2c"),
                "is_umbrella": bool(ext.get("is_umbrella")),
                "parent_umbrella_id": ext.get("parent_umbrella_id"),
                "parent_umbrella_name": ext.get("parent_umbrella_name"),
                "sub_umbrella_name": ext.get("sub_umbrella_name"),
                "businesses": counts.get(eid, 0),
                "naics": list(sc.naics) if sc else [],
            }
    items = list(items_by_id.values())
    return {
        "count": len(items),
        "umbrella_count": len(umbrellas),
        "umbrellas": umbrellas,
        "pillars": [
            {"id": p.id, "name": p.name, "description": p.description}
            for p in list_pillars()
        ],
        "categories": items,
    }


@router.get("/categories/resolve")
async def resolve(q: str = Query(min_length=2, max_length=120), country: str | None = None) -> dict:
    resolved = resolve_category(q, country)
    return {
        "query": q,
        "category_id": resolved,
        "detail": (
            "Matched an existing category."
            if resolved
            else "No match. The raw text is kept as a custom category and reviewed."
        ),
    }
