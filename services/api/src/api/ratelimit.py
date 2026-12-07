"""Per-client sliding-window rate limit held in Redis.

Fails open: if Redis is unavailable the API stays up and logs the decision
rather than rejecting every request.
"""

from __future__ import annotations

import logging
import time

import redis.asyncio as redis

logger = logging.getLogger(__name__)

_WINDOW_SECONDS = 60


class RateLimiter:
    def __init__(self, client: redis.Redis, per_minute: int) -> None:
        self._client = client
        self._per_minute = per_minute

    async def allow(self, key: str) -> bool:
        window = int(time.time() // _WINDOW_SECONDS)
        redis_key = f"rl:{key}:{window}"
        try:
            pipe = self._client.pipeline()
            pipe.incr(redis_key)
            pipe.expire(redis_key, _WINDOW_SECONDS + 5)
            count, _ = await pipe.execute()
        except Exception as exc:  # noqa: BLE001 - fail open by design
            logger.warning("rate limiter unavailable, allowing request: %s", exc)
            return True
        return int(count) <= self._per_minute
