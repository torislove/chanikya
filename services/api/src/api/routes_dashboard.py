"""Market, news and pulse routes (Phase 3)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query, Request

from .markets import cached_snapshot
from .schemas import MarketsSnapshot, NewsItem, PulseResponse

router = APIRouter(tags=["dashboard"])


@router.get("/markets", response_model=MarketsSnapshot)
async def markets(request: Request) -> MarketsSnapshot:
    snapshot = await cached_snapshot(getattr(request.app.state, "redis", None))
    return MarketsSnapshot(**snapshot.as_dict())


@router.get("/news", response_model=list[NewsItem])
async def news(
    request: Request,
    country: str | None = Query(default=None, min_length=2, max_length=2),
    sector: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=25, ge=1, le=100),
) -> list[NewsItem]:
    rows = await request.app.state.repository.news(
        country.upper() if country else None, sector, limit
    )
    return [NewsItem(**row) for row in rows]


@router.get("/pulse", response_model=PulseResponse)
async def pulse(request: Request) -> PulseResponse:
    data: dict[str, Any] = await request.app.state.repository.pulse()
    return PulseResponse(**data)
