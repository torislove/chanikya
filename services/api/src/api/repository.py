"""Data access for search, submissions, news and pulse.

The protocol keeps the HTTP layer testable without a database.
"""

from __future__ import annotations

import json
from typing import Any, Protocol

import asyncpg

CARD_COLUMNS = """
    c.id, c.name, c.kind, c.category_id, c.country, c.city, c.suburb, c.postcode,
    c.verification_level, c.primary_contact_type, c.primary_contact,
    c.primary_contact_trust, c.registry_status, c.freshness_days
"""

DISTANCE = """
    CASE
        WHEN $5::float8 IS NULL OR $6::float8 IS NULL THEN NULL
        ELSE ST_Distance(b.location, ST_SetSRID(ST_MakePoint($6, $5), 4326)::geography)
    END
"""

SEARCH_SQL = f"""
SELECT {CARD_COLUMNS}, {DISTANCE} AS distance_m
FROM business_cards c
JOIN businesses b ON b.id = c.id
WHERE ($1::text IS NULL OR c.name ILIKE '%' || $1 || '%')
  AND ($2::text IS NULL OR c.country = $2)
  AND ($3::text IS NULL OR c.city ILIKE $3)
  AND ($4::text IS NULL OR c.category_id = $4)
  AND (
      $7::float8 IS NULL OR $5::float8 IS NULL OR $6::float8 IS NULL
      OR ST_DWithin(b.location, ST_SetSRID(ST_MakePoint($6, $5), 4326)::geography, $7)
  )
ORDER BY distance_m NULLS LAST, c.freshness_days ASC NULLS LAST, c.name ASC
LIMIT $8 OFFSET $9
"""

COUNT_SQL = """
SELECT count(*)
FROM business_cards c
JOIN businesses b ON b.id = c.id
WHERE ($1::text IS NULL OR c.name ILIKE '%' || $1 || '%')
  AND ($2::text IS NULL OR c.country = $2)
  AND ($3::text IS NULL OR c.city ILIKE $3)
  AND ($4::text IS NULL OR c.category_id = $4)
  AND (
      $7::float8 IS NULL OR $5::float8 IS NULL OR $6::float8 IS NULL
      OR ST_DWithin(b.location, ST_SetSRID(ST_MakePoint($6, $5), 4326)::geography, $7)
  )
"""


class Repository(Protocol):
    async def search(
        self,
        *,
        q: str | None,
        country: str | None,
        city: str | None,
        category: str | None,
        lat: float | None,
        lon: float | None,
        radius_m: float | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]: ...

    async def card(self, business_id: str) -> dict[str, Any] | None: ...

    async def create_submission(
        self, payload: dict[str, Any], phone: str | None, business_id: str | None = None
    ) -> tuple[str, str]: ...

    async def business_exists(self, business_id: str) -> bool: ...

    async def categories(self) -> list[dict[str, Any]]: ...

    async def submissions_for_phone(self, phone: str) -> int: ...

    async def news(
        self, country: str | None, sector: str | None, limit: int
    ) -> list[dict[str, Any]]: ...

    async def pulse(self) -> dict[str, Any]: ...

    async def list_jobs(
        self,
        *,
        q: str | None,
        country: str | None,
        city: str | None,
        category: str | None,
        job_type: str | None,
        remote: bool | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]: ...

    async def job(self, job_id: str) -> dict[str, Any] | None: ...

    async def create_job(self, fields: dict[str, Any]) -> str: ...

    async def create_application(self, job_id: str, fields: dict[str, Any]) -> str: ...


JOB_COLUMNS = """
    id, title, employer_name, category_id, description, country, city, postcode,
    is_remote, job_type, salary_min, salary_max, salary_currency, salary_period,
    experience_min, apply_channel, apply_value, verification_state, is_live,
    expires_at, created_at
"""


class PostgresRepository:
    def __init__(self, pool: asyncpg.Pool) -> None:
        self._pool = pool

    async def search(
        self,
        *,
        q: str | None,
        country: str | None,
        city: str | None,
        category: str | None,
        lat: float | None,
        lon: float | None,
        radius_m: float | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        args = (q, country, city, category, lat, lon, radius_m)
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(SEARCH_SQL, *args, limit, offset)
            total = await connection.fetchval(COUNT_SQL, *args)
        return [dict(row) for row in rows], int(total or 0)

    async def card(self, business_id: str) -> dict[str, Any] | None:
        async with self._pool.acquire() as connection:
            row = await connection.fetchrow(
                f"SELECT {CARD_COLUMNS} FROM business_cards c WHERE c.id = $1", business_id
            )
        return dict(row) if row else None

    async def create_submission(
        self, payload: dict[str, Any], phone: str | None, business_id: str | None = None
    ) -> tuple[str, str]:
        async with self._pool.acquire() as connection:
            row = await connection.fetchrow(
                """
                INSERT INTO submissions (state, payload, contact_phone_e164, business_id)
                VALUES ('submitted', $1::jsonb, $2, $3::uuid)
                RETURNING id, state
                """,
                json.dumps(payload),
                phone,
                business_id,
            )
        return str(row["id"]), str(row["state"])

    async def business_exists(self, business_id: str) -> bool:
        async with self._pool.acquire() as connection:
            return bool(
                await connection.fetchval(
                    "SELECT 1 FROM businesses WHERE id = $1::uuid AND is_active", business_id
                )
            )

    async def categories(self) -> list[dict[str, Any]]:
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(
                """
                SELECT c.id, c.name, c.parent_id, c.sector, count(b.id) AS businesses
                FROM categories c
                LEFT JOIN businesses b ON b.category_id = c.id AND b.is_active
                GROUP BY c.id, c.name, c.parent_id, c.sector
                ORDER BY c.name
                """
            )
        return [{**dict(row), "businesses": int(row["businesses"] or 0)} for row in rows]

    async def submissions_for_phone(self, phone: str) -> int:
        async with self._pool.acquire() as connection:
            value = await connection.fetchval(
                """
                SELECT count(*) FROM submissions
                WHERE contact_phone_e164 = $1 AND created_at > now() - interval '24 hours'
                """,
                phone,
            )
        return int(value or 0)

    async def news(
        self, country: str | None, sector: str | None, limit: int
    ) -> list[dict[str, Any]]:
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(
                """
                SELECT id, headline, source_name, canonical_url,
                       published_at, country_tag, sector_tag
                FROM news_items
                WHERE ($1::text IS NULL OR country_tag = $1)
                  AND ($2::text IS NULL OR sector_tag = $2)
                ORDER BY published_at DESC NULLS LAST, fetched_at DESC
                LIMIT $3
                """,
                country,
                sector,
                limit,
            )
        return [
            {
                **dict(row),
                "id": str(row["id"]),
                "published_at": (
                    row["published_at"].isoformat() if row["published_at"] is not None else None
                ),
            }
            for row in rows
        ]

    async def pulse(self) -> dict[str, Any]:
        async with self._pool.acquire() as connection:
            summary = await connection.fetchrow(
                """
                SELECT count(*) AS businesses,
                       count(DISTINCT country) AS countries,
                       count(*) FILTER (WHERE primary_contact IS NOT NULL) AS reachable,
                       count(*) FILTER (WHERE freshness_days <= 90) AS fresh
                FROM business_cards
                """
            )
            cities = await connection.fetch(
                """
                SELECT city, count(*) AS n
                FROM business_cards
                WHERE city IS NOT NULL
                GROUP BY city
                ORDER BY n DESC
                LIMIT 5
                """
            )
        total = int(summary["businesses"] or 0)
        return {
            "businesses": total,
            "countries": int(summary["countries"] or 0),
            "reachable_pct": round((summary["reachable"] or 0) / total * 100, 1) if total else 0.0,
            "fresh_pct": round((summary["fresh"] or 0) / total * 100, 1) if total else 0.0,
            "top_cities": [{"city": row["city"], "count": int(row["n"])} for row in cities],
        }

    async def list_jobs(
        self,
        *,
        q: str | None,
        country: str | None,
        city: str | None,
        category: str | None,
        job_type: str | None,
        remote: bool | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        where = """
            is_live AND verification_state <> 'removed' AND expires_at > now()
            AND ($1::text IS NULL OR title ILIKE '%' || $1 || '%'
                 OR employer_name ILIKE '%' || $1 || '%'
                 OR description ILIKE '%' || $1 || '%')
            AND ($2::text IS NULL OR country = $2)
            AND ($3::text IS NULL OR city ILIKE $3)
            AND ($4::text IS NULL OR category_id = $4)
            AND ($5::text IS NULL OR job_type = $5::job_type)
            AND ($6::boolean IS NULL OR is_remote = $6)
        """
        args = (q, country, city, category, job_type, remote)
        async with self._pool.acquire() as connection:
            total = await connection.fetchval(f"SELECT count(*) FROM jobs WHERE {where}", *args)
            rows = await connection.fetch(
                f"""
                SELECT {JOB_COLUMNS}
                FROM jobs
                WHERE {where}
                ORDER BY (verification_state = 'employer_verified') DESC,
                         (verification_state = 'contact_verified') DESC,
                         created_at DESC
                LIMIT $7 OFFSET $8
                """,
                *args,
                limit,
                offset,
            )
        return [dict(row) for row in rows], int(total or 0)

    async def job(self, job_id: str) -> dict[str, Any] | None:
        async with self._pool.acquire() as connection:
            row = await connection.fetchrow(
                f"SELECT {JOB_COLUMNS} FROM jobs WHERE id = $1::uuid", job_id
            )
        return dict(row) if row else None

    async def create_job(self, fields: dict[str, Any]) -> str:
        async with self._pool.acquire() as connection:
            job_id = await connection.fetchval(
                """
                INSERT INTO jobs (
                    title, employer_name, category_id, description, country, city, postcode,
                    is_remote, job_type, salary_min, salary_max, salary_currency, salary_period,
                    experience_min, apply_channel, apply_value, poster_phone
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9::job_type, $10, $11, $12, $13,
                    $14, $15::apply_channel, $16, $17
                )
                RETURNING id
                """,
                fields["title"],
                fields["employer_name"],
                fields["category_id"],
                fields["description"],
                fields["country"],
                fields["city"],
                fields["postcode"],
                fields["is_remote"],
                fields["job_type"],
                fields["salary_min"],
                fields["salary_max"],
                fields["salary_currency"],
                fields["salary_period"],
                fields["experience_min"],
                fields["apply_channel"],
                fields["apply_value"],
                fields["poster_phone"],
            )
        return str(job_id)

    async def create_application(self, job_id: str, fields: dict[str, Any]) -> str:
        async with self._pool.acquire() as connection:
            application_id = await connection.fetchval(
                """
                INSERT INTO job_applications (
                    job_id, applicant_name, contact, message, portfolio_url
                ) VALUES ($1::uuid, $2, $3, $4, $5)
                RETURNING id
                """,
                job_id,
                fields["applicant_name"],
                fields["contact"],
                fields["message"],
                fields["portfolio_url"],
            )
        return str(application_id)
