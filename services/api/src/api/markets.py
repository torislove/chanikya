"""Markets snapshot: cached, honest about being simulated.

There is no licensed market-data feed in this build. Prices come from a
deterministic simulated walk that is explicitly labelled `simulated: true`, so
the dashboard never presents invented numbers as a live quote.
"""

from __future__ import annotations

import json
import logging
import math
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

logger = logging.getLogger(__name__)

TICKERS: dict[str, float] = {
    "NIFTY50": 24_850.0,
    "SENSEX": 81_400.0,
    "SPX": 6_050.0,
    "IXIC": 19_800.0,
    "FTSE": 8_320.0,
    "ASX200": 8_450.0,
    "DFMGI": 5_180.0,
    "ADI": 9_340.0,
}

FX: dict[str, float] = {
    "USDINR": 84.20,
    "GBPINR": 107.10,
    "AEDINR": 22.93,
    "AUDUSD": 0.655,
}

CACHE_KEY = "markets:snapshot"
CACHE_SECONDS = 60


@dataclass(frozen=True)
class Snapshot:
    as_of: str
    simulated: bool
    tickers: dict[str, float]
    previous_close: dict[str, float]

    def as_dict(self) -> dict[str, object]:
        return {
            "as_of": self.as_of,
            "simulated": self.simulated,
            "tickers": self.tickers,
            "previous_close": self.previous_close,
        }


def _wave(base: float, seed: int, bucket: int) -> float:
    """Deterministic pseudo-random walk: same bucket, same price, everywhere."""
    phase = math.sin((bucket + seed) * 0.7) + 0.5 * math.sin((bucket + seed) * 2.3)
    return round(base * (1 + phase * 0.004), 2)


def _prices(bucket: int) -> dict[str, float]:
    prices = {
        name: _wave(base, index, bucket) for index, (name, base) in enumerate(TICKERS.items())
    }
    prices.update(
        {name: _wave(base, 40 + index, bucket) for index, (name, base) in enumerate(FX.items())}
    )
    return prices


def build_snapshot(now: datetime | None = None) -> Snapshot:
    moment = now or datetime.now(UTC)
    bucket = int(moment.timestamp() // CACHE_SECONDS)
    return Snapshot(
        as_of=moment.replace(microsecond=0).isoformat(),
        simulated=True,
        tickers=_prices(bucket),
        previous_close=_prices(bucket - 1),
    )


async def cached_snapshot(client: Any) -> Snapshot:
    """Read through Redis when it is available; never fail the endpoint over a cache."""
    if client is None:
        return build_snapshot()
    try:
        cached = await client.get(CACHE_KEY)
    except Exception:  # noqa: BLE001 - cache is optional
        return build_snapshot()
    if cached:
        payload = json.loads(cached)
        return Snapshot(
            as_of=payload["as_of"],
            simulated=payload["simulated"],
            tickers=payload["tickers"],
            previous_close=payload.get("previous_close", {}),
        )
    snapshot = build_snapshot()
    try:
        await client.set(CACHE_KEY, json.dumps(snapshot.as_dict()), ex=CACHE_SECONDS)
    except Exception as exc:  # noqa: BLE001 - cache write is best effort
        logger.warning("markets cache write failed: %s", exc)
    return snapshot
