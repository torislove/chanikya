"""Search, detail, X-Ray, and export routes."""

from __future__ import annotations

import inspect
import re
import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import StreamingResponse

from .blocking import host_of
from .export import cards_to_csv, cards_to_vcards, safe_filename
from .omni import parse_omni_query
from .routes_discovery import persist_live_business
from .schemas import BusinessDetailResponse, Card, SearchResponse, XRayResponse
from .sse import sse_event
from .suggest import correct_query

router = APIRouter(tags=["search"])

MAX_LIMIT = 400
_B2B_HINT_RE = re.compile(
    r"\b(wholesale|wholesaler|supplier|manufacturer|distributor|factory|industrial|trader|exporter|importer|dental\s*lab|laboratory|diagnostics|equipment|agency|agencies|logistics|cargo)\b",
    re.IGNORECASE,
)
_B2C_HINT_RE = re.compile(
    r"\b(clinic|hospital|dentist|dental|doctor|store|shop|retail|showroom|pharmacy|salon|bakery|restaurant|repair|service)\b",
    re.IGNORECASE,
)


def _lane_sort_score(row: dict[str, Any], mode: str) -> tuple[int, int]:
    hay = f"{row.get('name') or ''} {row.get('category_id') or ''} {row.get('description_owner') or ''}"
    is_b2b = bool(_B2B_HINT_RE.search(hay))
    is_b2c = bool(_B2C_HINT_RE.search(hay))
    has_contact = 1 if (row.get("primary_contact") or row.get("website")) else 0
    if mode == "b2b":
        return (1 if is_b2b else 0, has_contact)
    if mode == "b2c":
        return (1 if (is_b2c or not is_b2b) else 0, has_contact)
    return (0, has_contact)


def _card(row: dict[str, Any]) -> Card:
    return Card(
        id=str(row["id"]),
        name=row["name"],
        name_local=row.get("name_local"),
        kind=row["kind"],
        category_id=row.get("category_id"),
        country=row["country"],
        city=row.get("city"),
        suburb=row.get("suburb"),
        postcode=row.get("postcode"),
        lat=float(row["lat"]) if row.get("lat") is not None else None,
        lon=float(row["lon"]) if row.get("lon") is not None else None,
        verification_level=row["verification_level"],
        primary_contact_type=row.get("primary_contact_type"),
        primary_contact=row.get("primary_contact"),
        primary_contact_trust=row.get("primary_contact_trust"),
        website=row.get("website"),
        domain_root=row.get("domain_root"),
        description_owner=row.get("description_owner"),
        photo_url=row.get("photo_url"),
        rating=float(row["rating"]) if row.get("rating") is not None else None,
        reviews_count=int(row["reviews_count"]) if row.get("reviews_count") is not None else None,
        registry_authority=row.get("registry_authority"),
        registry_identifier=row.get("registry_identifier"),
        registry_status=row.get("registry_status"),
        registry_checked_at=row.get("registry_checked_at"),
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
    kind: str | None = Query(default=None, pattern="^(business|practitioner|branch)$"),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    radius_m: float | None = Query(default=None, gt=0, le=50_000),
    limit: int = Query(default=20, ge=1, le=MAX_LIMIT),
    offset: int = Query(default=0, ge=0, le=10_000),
    mode: str = Query(default="auto", pattern="^(auto|b2c|b2b)$"),
    exact: bool = Query(default=False),
) -> SearchResponse:
    await _enforce_rate_limit(request)
    country_norm = country.upper() if country else None
    corr = correct_query(q) if (q and not exact) else None
    effective_q = corr.corrected if (corr and corr.was_corrected) else q
    engine = "postgres"
    rows: list[dict[str, Any]] = []
    total = 0

    search_index = getattr(request.app.state, "search_index", None)
    if search_index is not None and effective_q:
        meili = await search_index.query(
            effective_q,
            country=country_norm,
            city=city,
            category=category,
            kind=kind,
            lat=lat,
            lon=lon,
            radius_m=radius_m,
            limit=limit,
            offset=offset,
        )
        if meili is not None and meili[1] > 0:
            rows, total = meili
            engine = "meilisearch"

    if not rows:
        rows, total = await request.app.state.repository.search(
            q=effective_q,
            country=country_norm,
            city=city,
            category=category,
            kind=kind,
            lat=lat,
            lon=lon,
            radius_m=radius_m,
            limit=limit,
            offset=offset,
        )

    if mode in ("b2b", "b2c") and len(rows) > 1:
        rows = sorted(rows, key=lambda r: _lane_sort_score(r, mode), reverse=True)
    cards = [_card(row) for row in rows]
    return SearchResponse(
        query=q,
        corrected_query=corr.corrected if (corr and corr.was_corrected) else None,
        was_corrected=bool(corr and corr.was_corrected),
        mode=mode,
        engine=engine,
        total=total,
        count=len(cards),
        cards=cards,
    )


@router.post("/search/sync", tags=["search"])
async def sync_search_index(request: Request) -> dict[str, Any]:
    search_index = getattr(request.app.state, "search_index", None)
    if search_index is None:
        return {"synced": 0, "detail": "search index not configured"}
    await search_index.ensure_index()
    docs = await request.app.state.repository.index_documents(limit=2000)
    await search_index.index(docs)
    return {"synced": len(docs)}


@router.get("/businesses/{business_id}", response_model=Card)
async def business(business_id: str, request: Request) -> Card:
    try:
        uuid.UUID(business_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="business not found") from None
    row = await request.app.state.repository.card(business_id)
    if row is None:
        raise HTTPException(status_code=404, detail="business not found")
    return _card(row)


@router.get("/businesses/{business_id}/detail", response_model=BusinessDetailResponse)
async def business_detail(business_id: str, request: Request) -> BusinessDetailResponse:
    try:
        uuid.UUID(business_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="business not found") from None
    detail = await request.app.state.repository.business_detail(business_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="business not found")
    return BusinessDetailResponse(
        card=_card(detail["card"]),
        contacts=detail["contacts"],
        registries=detail["registries"],
        hours=detail["hours"],
        hours_verified_at=detail["hours_verified_at"],
    )


@router.get("/xray", response_model=XRayResponse)
@router.get("/api/v1/xray", response_model=XRayResponse, include_in_schema=False)
async def xray(
    request: Request,
    host: str = Query(min_length=3, max_length=253),
) -> XRayResponse:
    parsed = host_of(host)
    if parsed is None:
        raise HTTPException(status_code=422, detail="invalid or private host")
    data = await request.app.state.repository.xray_by_host(parsed)
    return XRayResponse(
        host=data["host"],
        found=data["found"],
        business=_card(data["business"]) if data.get("business") else None,
        contacts=data.get("contacts", []),
        registries=data.get("registries", []),
        showcase=data.get("showcase"),
        affiliated_profiles=data.get("affiliated_profiles", []),
        nearby_suppliers=[_card(r) for r in data.get("nearby_suppliers", [])],
    )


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
    deep: bool = Query(default=False),
) -> StreamingResponse:
    """Live Discovery over SSE — streams cards cleanly and persists valid entries to Postgres."""
    bridge = request.app.state.bridge
    pool = getattr(request.app.state, "pool", None)
    search_index = getattr(request.app.state, "search_index", None)
    fallback_cat = parse_omni_query(q, country).category_id

    async def generate() -> Any:
        sent = 0
        yield sse_event("start", {"query": q, "country": country, "deep": deep})
        try:
            cc_val = country.upper() if country else None
            sig = inspect.signature(bridge.stream)
            stream_iter = (
                bridge.stream(q, cc_val, deep=deep)
                if "deep" in sig.parameters
                else bridge.stream(q, cc_val)
            )
            async for item in stream_iter:
                if item.get("event") != "notice":
                    saved_id = await persist_live_business(
                        pool,
                        item,
                        search_index=search_index,
                        fallback_category_id=fallback_cat,
                    )
                    if saved_id:
                        item["id"] = saved_id
                sent += 1
                yield sse_event("card", item)
        except Exception as exc:  # noqa: BLE001 - report, never hang the client
            yield sse_event("error", {"detail": f"live discovery unavailable: {type(exc).__name__}"})
        yield sse_event("done", {"count": sent})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
