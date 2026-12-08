"""Synchronize full scraper taxonomy (taxonomy_full.json) into PostgreSQL `categories`."""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path

import asyncpg

TAXONOMY_FILE = (
    Path(__file__).resolve().parent.parent
    / "packages"
    / "shared-schemas"
    / "src"
    / "shared_schemas"
    / "taxonomy_full.json"
)
DEFAULT_DSN = "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"


async def sync() -> tuple[int, int]:
    data = json.loads(TAXONOMY_FILE.read_text(encoding="utf-8"))
    items = data.get("items") or []
    umbrellas = [it for it in items if it.get("is_umbrella")]
    children = [it for it in items if not it.get("is_umbrella")]
    ordered = umbrellas + children

    dsn = os.environ.get("DATABASE_URL") or DEFAULT_DSN
    conn = await asyncpg.connect(dsn)
    try:
        sql = """
        INSERT INTO categories (
            id, parent_id, name, sector, aliases,
            is_umbrella, parent_umbrella_id, sub_umbrella_name,
            country_code, lane, subcategories_json, sub_umbrellas_json
        ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb)
        ON CONFLICT (id) DO UPDATE SET
            parent_id = COALESCE(EXCLUDED.parent_id, categories.parent_id),
            name = EXCLUDED.name,
            sector = EXCLUDED.sector,
            aliases = EXCLUDED.aliases,
            is_umbrella = EXCLUDED.is_umbrella,
            parent_umbrella_id = COALESCE(EXCLUDED.parent_umbrella_id, categories.parent_umbrella_id),
            sub_umbrella_name = COALESCE(EXCLUDED.sub_umbrella_name, categories.sub_umbrella_name),
            country_code = COALESCE(EXCLUDED.country_code, categories.country_code),
            lane = EXCLUDED.lane,
            subcategories_json = EXCLUDED.subcategories_json,
            sub_umbrellas_json = EXCLUDED.sub_umbrellas_json;
        """
        for item in ordered:
            parent_id = item.get("parent_umbrella_id")
            aliases_obj = {"common": item.get("aliases") or []}
            await conn.execute(
                sql,
                item["id"],
                parent_id,
                item["name"],
                item["sector"],
                json.dumps(aliases_obj),
                bool(item.get("is_umbrella")),
                parent_id,
                item.get("sub_umbrella_name"),
                item.get("country_code"),
                item.get("lane") or "b2c",
                json.dumps(item.get("subcategories") or []),
                json.dumps(item.get("subcategories_by_country") or {}),
            )
        total = await conn.fetchval("SELECT count(*) FROM categories;")
        return len(ordered), int(total or 0)
    finally:
        await conn.close()


if __name__ == "__main__":
    synced, total = asyncio.run(sync())
    print(f"Synced {synced} scraper items -> Postgres categories count: {total}")
