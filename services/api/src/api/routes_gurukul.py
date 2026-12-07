"""Gurukul routes: one query, many free scholarly sources, Redis-cached."""

from __future__ import annotations

import json
import logging

from fastapi import APIRouter, HTTPException, Query, Request

from .gurukul import DEFAULT_SOURCES, SOURCES, cache_key, search

logger = logging.getLogger(__name__)
router = APIRouter(tags=["gurukul"])

CACHE_SECONDS = 900


@router.get("/gurukul/sources")
async def sources() -> dict:
    return {
        "sources": [
            {
                "id": source.id,
                "label": source.label,
                "licence": source.licence,
                "detail": source.detail,
                "default": source.id in DEFAULT_SOURCES,
            }
            for source in SOURCES.values()
        ],
        "detail": "All sources are free to read. Each result names its source and licence.",
    }


@router.get("/gurukul/search")
async def gurukul_search(
    request: Request,
    q: str = Query(min_length=2, max_length=200),
    sources: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=8, ge=1, le=25),
) -> dict:
    requested = (
        tuple(part.strip() for part in sources.split(",") if part.strip())
        if sources
        else DEFAULT_SOURCES
    )
    unknown = [source for source in requested if source not in SOURCES]
    if unknown:
        raise HTTPException(status_code=422, detail=f"unknown source(s): {', '.join(unknown)}")

    key = cache_key(q, requested, limit)
    cached = None
    try:
        cached = await request.app.state.redis.get(key)
    except Exception as error:  # noqa: BLE001 - cache must never break a search
        logger.info("gurukul cache read failed: %s", error)
    if cached:
        return {**json.loads(cached), "cached": True}

    try:
        payload = await search(q, requested, limit)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    try:
        await request.app.state.redis.set(key, json.dumps(payload), ex=CACHE_SECONDS)
    except Exception as error:  # noqa: BLE001
        logger.info("gurukul cache write failed: %s", error)

    return {**payload, "cached": False}
