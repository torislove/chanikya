"""Market, news, feed health and pulse routes."""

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


@router.get("/news/feeds")
async def news_feeds(request: Request) -> dict[str, Any]:
    feeds = await request.app.state.repository.news_feeds()
    return {"count": len(feeds), "feeds": feeds}


@router.get("/pulse", response_model=PulseResponse)
async def pulse(request: Request) -> PulseResponse:
    data: dict[str, Any] = await request.app.state.repository.pulse()
    return PulseResponse(**data)


@router.get("/system/status")
async def system_status(request: Request) -> dict[str, Any]:
    search_index = getattr(request.app.state, "search_index", None)
    meili_ok = await search_index.health() if search_index is not None else False
    redis_ok = False
    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        try:
            await redis_client.get("health:ping")
            redis_ok = True
        except Exception:  # noqa: BLE001
            redis_ok = False
    return {
        "api": "ok",
        "meilisearch": "ok" if meili_ok else "unavailable",
        "redis": "ok" if redis_ok else "unavailable",
    }
