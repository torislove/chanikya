"""Categories: 15-pillar worldwide catalogue, searchable aliases, and free-text resolution."""

from __future__ import annotations

from fastapi import APIRouter, Query, Request
from shared_schemas.categories import (
    SEED_CATEGORIES,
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
) -> dict:
    db_rows = await request.app.state.repository.categories()
    counts = {row["id"]: int(row.get("businesses") or 0) for row in db_rows}

    if q or pillar:
        matched = search_categories(query=q, pillar=pillar, country=country, limit=200)
    else:
        matched = list(SEED_CATEGORIES)

    items = [
        {
            "id": cat.id,
            "name": cat.name,
            "sector": cat.sector,
            "aliases": cat.aliases.get(country.upper(), ()) if country else cat.aliases.get("common", ()),
            "businesses": counts.get(cat.id, 0),
            "naics": list(cat.naics),
        }
        for cat in matched
    ]
    return {
        "count": len(items),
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
