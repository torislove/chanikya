"""Privacy-Safe OpenStreetMap (Nominatim) Geocoding & Automatic Address Lookup Proxy.

Allows users & business owners to drop a MapLibre pin, click 'Use My Exact GPS',
or type a locality/address to auto-populate Street Address, Suburb, City, State/Emirate,
PIN/ZIP Code, and Country without sending browser fingerprints to third-party trackers.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, Request

router = APIRouter(tags=["geo"])
logger = logging.getLogger(__name__)

NOMINATIM_HEADERS = {
    "User-Agent": "ChanikyaBusinessBrowser/1.0 (+https://chanikya.in)",
    "Accept-Language": "en",
}


def _extract_address(payload: dict[str, Any], lat: float, lon: float) -> dict[str, Any]:
    addr = payload.get("address") or {}
    house = addr.get("house_number") or ""
    road = addr.get("road") or addr.get("pedestrian") or addr.get("footway") or ""
    building = addr.get("building") or addr.get("shop") or addr.get("office") or ""
    street = ", ".join(part for part in [building, f"{house} {road}".strip()] if part)

    suburb = (
        addr.get("suburb")
        or addr.get("neighbourhood")
        or addr.get("quarter")
        or addr.get("city_district")
        or addr.get("borough")
        or ""
    )
    city = (
        addr.get("city")
        or addr.get("town")
        or addr.get("municipality")
        or addr.get("county")
        or addr.get("village")
        or ""
    )
    state = addr.get("state") or addr.get("region") or ""
    postcode = addr.get("postcode") or ""
    country = str(addr.get("country_code") or "").upper()
    landmark = addr.get("amenity") or addr.get("commercial") or addr.get("industrial") or ""

    return {
        "lat": round(lat, 6),
        "lon": round(lon, 6),
        "address_line": street,
        "suburb": suburb,
        "city": city,
        "state_region": state,
        "postcode": postcode,
        "country": country,
        "landmark": landmark,
        "display_name": str(payload.get("display_name") or ""),
        "source": "openstreetmap_nominatim",
    }


@router.get("/api/v1/geo/reverse")
async def reverse_geocode(
    request: Request,
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
) -> dict[str, Any]:
    cache_key = f"geo:rev:{lat:.4f}:{lon:.4f}"
    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        try:
            cached = await redis_client.get(cache_key)
            if cached:
                return json.loads(cached)
        except Exception as exc:  # noqa: BLE001
            logger.debug("geo cache read skipped: %s", exc)

    try:
        async with httpx.AsyncClient(timeout=6.0, headers=NOMINATIM_HEADERS) as client:
            res = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"format": "jsonv2", "lat": lat, "lon": lon, "addressdetails": 1, "zoom": 18},
            )
            res.raise_for_status()
            parsed = _extract_address(res.json(), lat, lon)
    except Exception:  # noqa: BLE001
        raise HTTPException(
            status_code=503,
            detail="OpenStreetMap address lookup temporarily unreachable. You can still type your address manually.",
        ) from None

    if redis_client is not None:
        try:
            await redis_client.setex(cache_key, 86400, json.dumps(parsed))
        except Exception as exc:  # noqa: BLE001
            logger.debug("geo cache read skipped: %s", exc)
    return parsed


@router.get("/api/v1/geo/search")
async def forward_geocode(
    request: Request,
    q: str = Query(min_length=2, max_length=180),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    limit: int = Query(default=5, ge=1, le=8),
) -> dict[str, Any]:
    cc = country.lower() if country else ""
    cache_key = f"geo:fwd:{cc}:{q.strip().lower()[:80]}:{limit}"
    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        try:
            cached = await redis_client.get(cache_key)
            if cached:
                return json.loads(cached)
        except Exception as exc:  # noqa: BLE001
            logger.debug("geo cache read skipped: %s", exc)

    params: dict[str, Any] = {
        "format": "jsonv2",
        "q": q.strip(),
        "addressdetails": 1,
        "limit": limit,
    }
    if cc:
        params["countrycodes"] = cc

    try:
        async with httpx.AsyncClient(timeout=6.0, headers=NOMINATIM_HEADERS) as client:
            res = await client.get("https://nominatim.openstreetmap.org/search", params=params)
            res.raise_for_status()
            rows = res.json()
            results = [
                _extract_address(item, float(item["lat"]), float(item["lon"]))
                for item in rows
                if "lat" in item and "lon" in item
            ]
    except Exception:  # noqa: BLE001
        raise HTTPException(
            status_code=503,
            detail="OpenStreetMap address search temporarily unreachable.",
        ) from None

    payload = {"query": q, "results": results}
    if redis_client is not None:
        try:
            await redis_client.setex(cache_key, 43200, json.dumps(payload))
        except Exception as exc:  # noqa: BLE001
            logger.debug("geo cache read skipped: %s", exc)
    return payload
