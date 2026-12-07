"""Environment settings. No secret ever has a default that works in production."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    redis_url: str
    scraper_url: str | None
    search_rate_per_minute: int
    export_max_rows: int


def settings() -> Settings:
    return Settings(
        database_url=os.environ.get(
            "DATABASE_URL", "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"
        ),
        redis_url=os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0"),
        scraper_url=os.environ.get("SCRAPER_URL") or None,
        search_rate_per_minute=int(os.environ.get("SEARCH_RATE_PER_MINUTE", "120")),
        export_max_rows=int(os.environ.get("EXPORT_MAX_ROWS", "500")),
    )
