"""SearchIndex adapter: Meilisearch Community Edition (MIT) with clean Protocol boundary.

Per ARCHITECTURE.md §3, the API depends only on `SearchIndex` (`index`, `delete`,
`query`, `health`), never on Meilisearch directly. When Meilisearch is absent or
cold (e.g., unit tests), `NullSearchIndex` keeps Postgres fallback seamless.
"""

from __future__ import annotations

import logging
from typing import Any, Protocol

import httpx

logger = logging.getLogger(__name__)


class SearchIndex(Protocol):
    async def health(self) -> bool: ...
    async def ensure_index(self) -> None: ...
    async def index(self, documents: list[dict[str, Any]]) -> None: ...
    async def delete(self, ids: list[str]) -> None: ...
    async def query(
        self,
        q: str,
        *,
        country: str | None = None,
        city: str | None = None,
        category: str | None = None,
        kind: str | None = None,
        lat: float | None = None,
        lon: float | None = None,
        radius_m: float | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int] | None: ...


class NullSearchIndex:
    async def health(self) -> bool:
        return False

    async def ensure_index(self) -> None:
        return None

    async def index(self, documents: list[dict[str, Any]]) -> None:
        return None

    async def delete(self, ids: list[str]) -> None:
        return None

    async def query(self, q: str, **kwargs: Any) -> tuple[list[dict[str, Any]], int] | None:
        return None


def _quote(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


class MeilisearchIndex:
    def __init__(self, url: str, api_key: str | None = None, index_name: str = "businesses") -> None:
        self._url = url.rstrip("/")
        self._index = index_name
        self._headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}

    async def health(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=2.0) as client:
                response = await client.get(f"{self._url}/health")
                return response.status_code == 200
        except Exception:  # noqa: BLE001
            return False

    async def ensure_index(self) -> None:
        try:
            async with httpx.AsyncClient(timeout=4.0, headers=self._headers) as client:
                await client.post(
                    f"{self._url}/indexes",
                    json={"uid": self._index, "primaryKey": "id"},
                )
                await client.patch(
                    f"{self._url}/indexes/{self._index}/settings",
                    json={
                        "searchableAttributes": [
                            "name",
                            "name_local",
                            "category_name",
                            "aliases",
                            "city",
                            "suburb",
                            "postcode",
                            "description_owner",
                        ],
                        "filterableAttributes": [
                            "country",
                            "city",
                            "category_id",
                            "sector",
                            "kind",
                            "verification_level",
                            "_geo",
                        ],
                        "sortableAttributes": ["_geo", "verification_rank", "freshness_days"],
                        "rankingRules": [
                            "words",
                            "typo",
                            "proximity",
                            "attribute",
                            "sort",
                            "exactness",
                        ],
                    },
                )
        except Exception as exc:  # noqa: BLE001
            logger.info("meilisearch ensure_index skipped: %s", exc)

    async def index(self, documents: list[dict[str, Any]]) -> None:
        if not documents:
            return
        try:
            async with httpx.AsyncClient(timeout=6.0, headers=self._headers) as client:
                response = await client.post(
                    f"{self._url}/indexes/{self._index}/documents",
                    json=documents,
                )
                response.raise_for_status()
        except Exception as exc:  # noqa: BLE001
            logger.warning("meilisearch index failed: %s", exc)

    async def delete(self, ids: list[str]) -> None:
        if not ids:
            return
        try:
            async with httpx.AsyncClient(timeout=4.0, headers=self._headers) as client:
                await client.post(
                    f"{self._url}/indexes/{self._index}/documents/delete-batch",
                    json=ids,
                )
        except Exception as exc:  # noqa: BLE001
            logger.warning("meilisearch delete failed: %s", exc)

    async def query(
        self,
        q: str,
        *,
        country: str | None = None,
        city: str | None = None,
        category: str | None = None,
        kind: str | None = None,
        lat: float | None = None,
        lon: float | None = None,
        radius_m: float | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int] | None:
        filters: list[str] = []
        if country:
            filters.append(f"country = {_quote(country)}")
        if city:
            filters.append(f"city = {_quote(city)}")
        if category:
            filters.append(f"category_id = {_quote(category)}")
        if kind:
            filters.append(f"kind = {_quote(kind)}")
        if lat is not None and lon is not None and radius_m is not None:
            filters.append(f"_geoRadius({lat}, {lon}, {int(radius_m)})")

        sort: list[str] = []
        if lat is not None and lon is not None:
            sort.append(f"_geoPoint({lat}, {lon}):asc")
        sort.extend(["verification_rank:desc", "freshness_days:asc"])

        body: dict[str, Any] = {
            "q": q or "",
            "limit": limit,
            "offset": offset,
            "sort": sort,
        }
        if filters:
            body["filter"] = " AND ".join(filters)

        try:
            async with httpx.AsyncClient(timeout=3.0, headers=self._headers) as client:
                response = await client.post(
                    f"{self._url}/indexes/{self._index}/search",
                    json=body,
                )
                if response.status_code != 200:
                    return None
                payload = response.json()
                hits = payload.get("hits") or []
                total = int(payload.get("estimatedTotalHits") or len(hits))
                return hits, total
        except Exception:  # noqa: BLE001
            return None
