"""Unified Business Search & Google-class Autocomplete/Typo Suggest (100% Zero-AI Deterministic Engine)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query, Request

from .jobs import is_expired, lane_for_job, summary_line
from .omni import run_omni_fanout
from .routes_search import _card
from .suggest import build_suggestions

router = APIRouter(tags=["omni"])


def _clean_job(row: dict[str, Any]) -> dict[str, Any]:
    data = dict(row)
    data.pop("location", None)
    data.pop("distance_m", None)
    data["expires_at"] = data["expires_at"].isoformat() if data.get("expires_at") else None
    data["created_at"] = data["created_at"].isoformat() if data.get("created_at") else None
    data["summary"] = summary_line(data)
    data["expired"] = is_expired(data)
    data["lane"] = lane_for_job(data)
    return data


@router.get("/api/v1/suggest")
@router.get("/suggest", include_in_schema=False)
async def suggest(
    request: Request,
    q: str = Query(default="", max_length=160),
    country: str | None = Query(default=None, max_length=3),
    limit: int = Query(default=8, ge=1, le=12),
) -> dict[str, Any]:
    return await build_suggestions(
        q=q,
        country=country,
        repository=request.app.state.repository,
        pool=getattr(request.app.state, "pool", None),
        limit=limit,
    )


@router.get("/omni")
@router.get("/api/v1/omni", include_in_schema=False)
async def omni_search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    country: str | None = Query(default=None, max_length=3),
    scope: str = Query(default="auto", pattern="^(auto|all|business|sites|feed|groups|jobs|showcase)$"),
    exact: bool = Query(default=False),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    radius_m: float | None = Query(default=None, gt=0, le=50_000),
) -> dict[str, Any]:
    data = await run_omni_fanout(
        q=q,
        country=country,
        scope=scope,
        repository=request.app.state.repository,
        search_index=getattr(request.app.state, "search_index", None),
        pool=getattr(request.app.state, "pool", None),
        exact=exact,
        lat=lat,
        lon=lon,
        radius_m=radius_m,
    )
    cards = [_card(row).model_dump() for row in data["businesses"]["cards"]]
    jobs = [_clean_job(row) for row in data["jobs"]["items"]]
    xray = data["xray"]
    if xray and xray.get("business"):
        xray = {**xray, "business": _card(xray["business"]).model_dump()}

    return {
        "parsed": data["parsed"],
        "engine": data["engine"],
        "businesses": {"total": data["businesses"]["total"], "cards": cards},
        "jobs": {"total": data["jobs"]["total"], "items": jobs},
        "showcase": data["showcase"],
        "sites": data.get("sites", []),
        "store_items": data.get("store_items", []),
        "posts": data.get("posts", []),
        "groups": data.get("groups", []),
        "xray": xray,
    }
