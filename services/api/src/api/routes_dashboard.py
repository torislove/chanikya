"""Directory health and pulse routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from .schemas import PulseResponse

router = APIRouter(tags=["dashboard"])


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
