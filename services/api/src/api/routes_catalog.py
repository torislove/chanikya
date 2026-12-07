"""Categories: the catalogue an owner picks from, plus free-text resolution.

Owners are never blocked because their trade is not in our tree: `resolve` maps
what they typed onto a known category when it can, and the submission endpoint
accepts the raw text either way.
"""

from __future__ import annotations

from fastapi import APIRouter, Query, Request
from shared_schemas.categories import resolve_category

router = APIRouter(tags=["catalog"])


@router.get("/categories")
async def categories(request: Request) -> dict:
    rows = await request.app.state.repository.categories()
    return {"count": len(rows), "categories": rows}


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
