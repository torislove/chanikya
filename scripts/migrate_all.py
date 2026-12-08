"""Idempotent SQL migration & taxonomy sync runner for production & local Docker startup."""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

import asyncpg

ROOT_DIR = Path(__file__).resolve().parent.parent
MIGRATIONS_DIR = ROOT_DIR / "db" / "migrations"
DEFAULT_DSN = "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"


async def apply_all() -> tuple[int, int]:
    dsn = os.environ.get("DATABASE_URL") or DEFAULT_DSN
    conn = await asyncpg.connect(dsn)
    try:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                name TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            """
        )
        applied = {
            r["name"]
            for r in await conn.fetch("SELECT name FROM schema_migrations")
        }
        sql_files = sorted(MIGRATIONS_DIR.glob("*.sql"), key=lambda p: p.name)
        newly_applied = 0
        for path in sql_files:
            if path.name in applied:
                continue
            sql = path.read_text(encoding="utf-8")
            async with conn.transaction():
                await conn.execute(sql)
                await conn.execute(
                    "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING",
                    path.name,
                )
            newly_applied += 1
            print(f"Applied migration: {path.name}")
        return newly_applied, len(sql_files)
    finally:
        await conn.close()


if __name__ == "__main__":
    done, total = asyncio.run(apply_all())
    print(f"Database schema up to date ({done} new migrations applied, {total} total).")
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from sync_taxonomy_to_db import sync

    synced, cat_count = asyncio.run(sync())
    print(f"Taxonomy sync verified ({synced} scraper entries -> {cat_count} Postgres categories).")
