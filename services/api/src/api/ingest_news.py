"""News ingestion job (Phase 3).

Run: `uv run python -m api.ingest_news --once`  (or omit --once to loop hourly)

Stores metadata only and records per-feed health, so a dead feed is visible in
`news_feeds` instead of silently disappearing from the dashboard.
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import os

import asyncpg

from .news import dedupe, fetch_feed, sector_for

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("ingest_news")

FEEDS: list[tuple[str, str, str | None]] = [
    ("https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms", "Economic Times", "IN"),
    ("https://www.business-standard.com/rss/markets-106.rss", "Business Standard", "IN"),
    ("https://www.cnbc.com/id/10001147/device/rss/rss.html", "CNBC", "US"),
    ("https://feeds.bbci.co.uk/news/business/rss.xml", "BBC Business", "GB"),
    ("https://www.abc.net.au/news/feed/51120/rss.xml", "ABC Business", "AU"),
    ("https://gulfbusiness.com/feed/", "Gulf Business", "AE"),
    ("https://techcrunch.com/feed/", "TechCrunch", None),
]

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"
)


async def ensure_feeds(connection: asyncpg.Connection) -> None:
    for url, name, country in FEEDS:
        await connection.execute(
            """
            INSERT INTO news_feeds (url, name, country_tag)
            VALUES ($1, $2, $3)
            ON CONFLICT (url) DO UPDATE SET name = EXCLUDED.name, enabled = true
            """,
            url,
            name,
            country,
        )


async def ingest_once(pool: asyncpg.Pool) -> dict[str, int]:
    inserted = 0
    failed = 0
    async with pool.acquire() as connection:
        await ensure_feeds(connection)

    for url, name, country in FEEDS:
        try:
            items = await fetch_feed(url, name, country)
            enriched = []
            for item in items:
                sector, confidence = sector_for(item.headline)
                enriched.append((item, sector, confidence))
            unique = dedupe([item for item, _, _ in enriched])
            by_url = {
                item.canonical_url: (sector, confidence) for item, sector, confidence in enriched
            }

            async with pool.acquire() as connection:
                for item in unique:
                    sector, confidence = by_url[item.canonical_url]
                    result = await connection.execute(
                        """
                        INSERT INTO news_items
                            (headline, source_name, canonical_url, published_at,
                             country_tag, sector_tag, confidence)
                        VALUES ($1, $2, $3, $4, $5, $6, $7)
                        ON CONFLICT (canonical_url) DO NOTHING
                        """,
                        item.headline,
                        item.source_name,
                        item.canonical_url,
                        item.published_at,
                        item.country_tag,
                        sector,
                        confidence,
                    )
                    if result.endswith("1"):
                        inserted += 1
                await connection.execute(
                    """
                    UPDATE news_feeds
                    SET last_attempt_at = now(),
                        last_success_at = now(),
                        last_error = NULL,
                        consecutive_failures = 0
                    WHERE url = $1
                    """,
                    url,
                )
            logger.info("feed ok %s: %d items", name, len(unique))
        except Exception as exc:  # noqa: BLE001 - one feed must not stop the run
            failed += 1
            logger.warning("feed failed %s: %s", name, exc)
            async with pool.acquire() as connection:
                await connection.execute(
                    """
                    UPDATE news_feeds
                    SET last_attempt_at = now(),
                        last_error = $2,
                        consecutive_failures = consecutive_failures + 1
                    WHERE url = $1
                    """,
                    url,
                    str(exc)[:300],
                )

    return {"inserted": inserted, "failed_feeds": failed}


async def main(once: bool) -> None:
    pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=4)
    try:
        while True:
            summary = await ingest_once(pool)
            logger.info("run complete: %s", summary)
            if once:
                return
            await asyncio.sleep(900)
    finally:
        await pool.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest business news metadata")
    parser.add_argument("--once", action="store_true", help="run a single pass and exit")
    arguments = parser.parse_args()
    asyncio.run(main(arguments.once))
