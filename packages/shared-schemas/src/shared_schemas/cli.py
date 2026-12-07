"""Phase 1 command line: migrate, seed, smoke.

Run through uv from the repository root:

    uv run python -m shared_schemas.cli migrate
    uv run python -m shared_schemas.cli seed
    uv run python -m shared_schemas.cli smoke

`seed` is idempotent: rows are matched by (source, source_ref) and skipped when
present, so re-running it never duplicates data.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import secrets
import sys
from datetime import UTC, datetime
from hashlib import sha256
from pathlib import Path

import asyncpg

from .categories import SEED_CATEGORIES
from .seed import PreparedRow, prepare_all

DEFAULT_DSN = "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"
MIGRATIONS = Path(__file__).resolve().parents[4] / "db" / "migrations"
SMOKE_FILE = Path(__file__).resolve().parents[4] / "db" / "smoke_test.sql"


def dsn() -> str:
    return os.environ.get("DATABASE_URL", DEFAULT_DSN)


async def connect() -> asyncpg.Connection:
    return await asyncpg.connect(dsn())


async def migrate() -> int:
    files = sorted(MIGRATIONS.glob("*.sql"))
    if not files:
        print(f"no migrations found in {MIGRATIONS}", file=sys.stderr)
        return 1
    connection = await connect()
    try:
        await connection.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                name text PRIMARY KEY,
                applied_at timestamptz NOT NULL DEFAULT now()
            )
            """
        )
        done = {
            row["name"]
            for row in await connection.fetch("SELECT name FROM schema_migrations")
        }
        for path in files:
            if path.name in done:
                print(f"skipped {path.name} (already applied)")
                continue
            sql = path.read_text(encoding="utf-8")
            try:
                async with connection.transaction():
                    await connection.execute(sql)
                    await connection.execute(
                        "INSERT INTO schema_migrations (name) VALUES ($1)", path.name
                    )
            except asyncpg.PostgresError as error:
                print(f"FAILED {path.name}: {error}", file=sys.stderr)
                return 1
            print(f"applied {path.name}")
    finally:
        await connection.close()
    return 0


def _location_wkt(lat: float, lon: float) -> str:
    return f"SRID=4326;POINT({lon} {lat})"


async def sync_categories(connection: asyncpg.Connection) -> int:
    """Upsert the canonical category tree. Categories must exist before businesses."""
    records = [
        (
            category.id,
            category.name,
            category.sector,
            json.dumps({market: list(aliases) for market, aliases in category.aliases.items()}),
            list(category.naics),
            list(category.sic_uk),
            list(category.anzsic),
            list(category.nic_in),
            list(category.uae_activity),
        )
        for category in SEED_CATEGORIES
    ]
    await connection.executemany(
        """
        INSERT INTO categories (id, name, sector, aliases, naics, sic_uk, anzsic, nic_in, uae_activity)
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9)
        ON CONFLICT (id) DO UPDATE SET
            name = excluded.name,
            sector = excluded.sector,
            aliases = excluded.aliases,
            naics = excluded.naics,
            sic_uk = excluded.sic_uk,
            anzsic = excluded.anzsic,
            nic_in = excluded.nic_in,
            uae_activity = excluded.uae_activity
        """,
        records,
    )
    return len(records)


async def seed() -> int:
    rows = prepare_all()
    connection = await connect()
    inserted = skipped = 0
    try:
        categories_written = await sync_categories(connection)
        print(f"categories: {categories_written} upserted")
        for row in rows:
            source_ref = f"synthetic/{row.row.name.lower().replace(' ', '-')}"
            exists = await connection.fetchval(
                "SELECT 1 FROM seeded_records WHERE source = $1 AND source_ref = $2",
                row.row.source,
                source_ref,
            )
            if exists:
                skipped += 1
                continue
            async with connection.transaction():
                business_id = await connection.fetchval(
                    """
                    INSERT INTO businesses (
                        name, category_id, country, admin_area, city, suburb, postcode,
                        location, phone_e164, freshness_at
                    ) VALUES (
                        $1, $2, $3, NULL, $4, $5, $6,
                        ST_GeogFromText($7), $8, now()
                    ) RETURNING id
                    """,
                    row.row.name,
                    row.category_id,
                    row.country,
                    row.city,
                    row.suburb,
                    row.postcode,
                    _location_wkt(row.row.lat, row.row.lon),
                    row.phone_e164,
                )
                await connection.execute(
                    """
                    INSERT INTO business_contacts (business_id, type, value, trust, source, is_primary, last_verified_at)
                    VALUES ($1, 'phone', $2, $3, $4, true, $5)
                    """,
                    business_id,
                    row.phone_e164,
                    row.row.trust,
                    row.row.source,
                    datetime.now(UTC) if row.row.hours_verified else None,
                )
                await connection.execute(
                    """
                    INSERT INTO seeded_records (business_id, source, source_ref, source_license, payload)
                    VALUES ($1, $2, $3, $4, $5::jsonb)
                    """,
                    business_id,
                    row.row.source,
                    source_ref,
                    "synthetic",
                    _payload(row),
                )
            inserted += 1
    except asyncpg.PostgresError as error:
        print(f"SEED FAILED: {error}", file=sys.stderr)
        return 1
    finally:
        await connection.close()
    print(f"seed: inserted {inserted}, skipped {skipped}")
    return 0


def _payload(row: PreparedRow) -> str:
    return json.dumps(
        {
            "city_input": row.row.city,
            "suburb_input": row.row.suburb,
            "postcode_input": row.row.postcode,
            "category_input": row.row.category,
            "geo_status": row.geo_status,
            "corrections": list(row.corrections),
        }
    )


async def smoke() -> int:
    sql = SMOKE_FILE.read_text(encoding="utf-8")
    connection = await connect()
    try:
        await connection.execute(sql)
    except asyncpg.PostgresError as error:
        print(f"SMOKE FAILED: {error}", file=sys.stderr)
        return 1
    finally:
        await connection.close()
    print("smoke: all checks passed")
    return 0


async def report() -> int:
    """Coverage numbers the plan's success metrics are measured from."""
    connection = await connect()
    try:
        row = await connection.fetchrow(
            """
            SELECT
                (SELECT count(*) FROM businesses) AS businesses,
                (SELECT count(DISTINCT country) FROM businesses) AS countries,
                (SELECT count(*) FROM business_contacts) AS contacts,
                (SELECT count(*) FROM business_contacts WHERE trust = 'direct_verified') AS direct,
                (SELECT count(*) FROM seeded_records) AS seeded
            """
        )
        cards = await connection.fetchrow(
            """
            SELECT
                count(*) AS cards,
                count(*) FILTER (WHERE primary_contact IS NOT NULL) AS reachable,
                count(*) FILTER (WHERE freshness_days <= 90) AS fresh
            FROM business_cards
            """
        )
    finally:
        await connection.close()

    total = cards["cards"] or 0
    reachable = (cards["reachable"] / total * 100) if total else 0.0
    fresh = (cards["fresh"] / total * 100) if total else 0.0
    print(f"businesses: {row['businesses']} across {row['countries']} countries")
    print(f"seeded records: {row['seeded']}, contacts: {row['contacts']}")
    print(f"cards: {total}, reachable: {reachable:.1f}%, fresh<=90d: {fresh:.1f}%")
    return 0


async def issue_listing_claim(slug: str) -> int:
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,48}", slug):
        print("Enter the exact business website slug.", file=sys.stderr)
        return 1

    code = secrets.token_urlsafe(32)
    connection = await connect()
    try:
        result = await connection.execute(
            """
            UPDATE business_profiles
            SET claim_code_digest = $2, claim_expires_at = now() + interval '1 hour'
            WHERE slug = $1
            """,
            slug,
            sha256(code.encode("ascii")).hexdigest(),
        )
    finally:
        await connection.close()
    if result != "UPDATE 1":
        print("Business listing not found.", file=sys.stderr)
        return 1

    print(f"One-time claim code for {slug} (expires in one hour):")
    print(code)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="shared_schemas.cli")
    parser.add_argument("command", choices=["migrate", "seed", "smoke", "report", "issue-listing-claim"])
    parser.add_argument("slug", nargs="?")
    args = parser.parse_args(argv)
    if args.command == "issue-listing-claim":
        if args.slug is None:
            parser.error("issue-listing-claim requires a verified business listing slug")
        return asyncio.run(issue_listing_claim(args.slug))
    if args.slug is not None:
        parser.error("slug is only accepted by issue-listing-claim")
    handler = {"migrate": migrate, "seed": seed, "smoke": smoke, "report": report}[args.command]
    return asyncio.run(handler())


if __name__ == "__main__":
    raise SystemExit(main())
