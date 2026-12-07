"""Search, detail and export routes (Phase 2)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import StreamingResponse

from .export import cards_to_csv, cards_to_vcards, safe_filename
from .schemas import Card, SearchResponse
from .sse import sse_event

router = APIRouter(tags=["search"])

MAX_LIMIT = 50


def _card(row: dict[str, Any]) -> Card:
    return Card(
        id=str(row["id"]),
        name=row["name"],
        kind=row["kind"],
        category_id=row.get("category_id"),
        country=row["country"],
        city=row.get("city"),
        suburb=row.get("suburb"),
        postcode=row.get("postcode"),
        verification_level=row["verification_level"],
        primary_contact_type=row.get("primary_contact_type"),
        primary_contact=row.get("primary_contact"),
        primary_contact_trust=row.get("primary_contact_trust"),
        registry_status=row.get("registry_status"),
        freshness_days=(
            float(row["freshness_days"]) if row.get("freshness_days") is not None else None
        ),
        distance_m=float(row["distance_m"]) if row.get("distance_m") is not None else None,
        source=row.get("source", "index"),
    )


def _client_key(request: Request) -> str:
    return request.client.host if request.client else "anonymous"


async def _enforce_rate_limit(request: Request) -> None:
    limiter = getattr(request.app.state, "ratelimiter", None)
    if limiter is None:
        return
    if not await limiter.allow(_client_key(request)):
        raise HTTPException(status_code=429, detail="rate limit exceeded; slow down")


@router.get("/search", response_model=SearchResponse)
async def search(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    category: str | None = Query(default=None, max_length=60),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    radius_m: float | None = Query(default=None, gt=0, le=50_000),
    limit: int = Query(default=20, ge=1, le=MAX_LIMIT),
    offset: int = Query(default=0, ge=0, le=10_000),
    mode: str = Query(default="auto", pattern="^(auto|b2c|b2b)$"),
) -> SearchResponse:
    await _enforce_rate_limit(request)
    rows, total = await request.app.state.repository.search(
        q=q,
        country=country.upper() if country else None,
        city=city,
        category=category,
        lat=lat,
        lon=lon,
        radius_m=radius_m,
        limit=limit,
        offset=offset,
    )
    cards = [_card(row) for row in rows]
    return SearchResponse(query=q, mode=mode, total=total, count=len(cards), cards=cards)


@router.get("/businesses/{business_id}", response_model=Card)
async def business(business_id: str, request: Request) -> Card:
    row = await request.app.state.repository.card(business_id)
    if row is None:
        raise HTTPException(status_code=404, detail="business not found")
    return _card(row)


async def _export_cards(request: Request, q: str | None, country: str | None) -> list[Card]:
    rows, _ = await request.app.state.repository.search(
        q=q,
        country=country.upper() if country else None,
        city=None,
        category=None,
        lat=None,
        lon=None,
        radius_m=None,
        limit=request.app.state.settings.export_max_rows,
        offset=0,
    )
    return [_card(row) for row in rows]


@router.get("/export/csv")
async def export_csv(request: Request, q: str | None = None, country: str | None = None) -> Response:
    cards = await _export_cards(request, q, country)
    return Response(
        content=cards_to_csv(cards),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename(q, "csv")}"'},
    )


@router.get("/export/vcf")
async def export_vcf(request: Request, q: str | None = None, country: str | None = None) -> Response:
    cards = await _export_cards(request, q, country)
    return Response(
        content=cards_to_vcards(cards),
        media_type="text/vcard; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename(q, "vcf")}"'},
    )


@router.get("/stream")
async def stream(
    request: Request,
    q: str = Query(min_length=2, max_length=120),
    country: str | None = Query(default=None, min_length=2, max_length=2),
) -> StreamingResponse:
    """Live Refresh over SSE. Always ends with a `done` event carrying the count."""
    bridge = request.app.state.bridge

    async def generate() -> Any:
        sent = 0
        yield sse_event("start", {"query": q, "country": country})
        try:
            async for item in bridge.stream(q, country.upper() if country else None):
                sent += 1
                yield sse_event("card", item)
        except Exception as exc:  # noqa: BLE001 - report, never hang the client
            yield sse_event("error", {"detail": f"live refresh failed: {type(exc).__name__}"})
        yield sse_event("done", {"count": sent})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
