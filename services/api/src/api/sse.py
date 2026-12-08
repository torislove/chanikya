"""Live Refresh: Server-Sent Events from the scraper bridge.

Two providers:
  * HttpScraperBridge  - POSTs to SCRAPER_URL and forwards its SSE lines.
  * DemoBridge         - no scraper configured: streams clearly labelled sample
                         cards from the local index so the UI can be exercised.

Nothing here invents a business. Demo rows carry `source="demo"` and `live=true`,
and the stream says so in its first event.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any, Protocol

import httpx

from .repository import Repository


class Bridge(Protocol):
    async def stream(
        self, query: str, country: str | None, *, deep: bool = False
    ) -> AsyncIterator[dict[str, Any]]: ...


class HttpScraperBridge:
    def __init__(self, base_url: str, timeout: float = 110.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout

    async def stream(
        self, query: str, country: str | None, *, deep: bool = False
    ) -> AsyncIterator[dict[str, Any]]:
        url = f"{self._base_url}/api/v1/search"
        async with (
            httpx.AsyncClient(timeout=self._timeout) as client,
            client.stream("POST", url, json={"query": query, "country": country, "deep": deep}) as response,
        ):
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line or not line.startswith("data:"):
                    continue
                raw = line[5:].strip()
                if not raw:
                    continue
                try:
                    yield {"live": True, **json.loads(raw)}
                except json.JSONDecodeError:
                    continue


class DemoBridge:
    """Serves labelled sample cards so SSE can be tested without a scraper."""

    def __init__(self, repository: Repository, sample_limit: int = 5) -> None:
        self._repository = repository
        self._limit = sample_limit

    async def stream(
        self, query: str, country: str | None, *, deep: bool = False
    ) -> AsyncIterator[dict[str, Any]]:
        del deep
        cards, _ = await self._repository.search(
            q=None,
            country=country,
            city=None,
            category=None,
            lat=None,
            lon=None,
            radius_m=None,
            limit=self._limit,
            offset=0,
        )
        yield {
            "event": "notice",
            "source": "demo",
            "detail": "No SCRAPER_URL configured: streaming labelled sample cards, not live data.",
        }
        for card in cards:
            yield {"source": "demo", "live": True, **card}


def sse_event(event: str, payload: dict[str, Any]) -> str:
    """Format one SSE frame. Multi-line JSON is folded onto one data line."""
    body = json.dumps(payload, default=str, ensure_ascii=False)
    return f"event: {event}\ndata: {body}\n\n"
