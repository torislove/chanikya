"""Data access for search, X-Ray, showcase, submissions, news and pulse.

The protocol keeps the HTTP layer testable without a database.
"""

from __future__ import annotations

import json
from typing import Any, Protocol

import asyncpg
from shared_schemas.categories import get_category
from shared_schemas.enums import VERIFICATION_ORDER, VerificationLevel

CARD_COLUMNS = """
    c.id, c.name, c.name_local, c.kind, c.category_id, c.country, c.city, c.suburb, c.postcode,
    c.lat, c.lon, c.verification_level, c.primary_contact_type, c.primary_contact,
    c.primary_contact_trust, c.registry_authority, c.registry_identifier,
    c.registry_status, c.registry_checked_at, c.freshness_days,
    b.website, b.domain_root, b.description_owner,
    (SELECT sr.payload->>'photo_url' FROM seeded_records sr WHERE sr.business_id = b.id ORDER BY sr.fetched_at DESC LIMIT 1) AS photo_url,
    (SELECT NULLIF(sr.payload->>'rating', '')::float8 FROM seeded_records sr WHERE sr.business_id = b.id ORDER BY sr.fetched_at DESC LIMIT 1) AS rating,
    (SELECT NULLIF(sr.payload->>'reviews_count', '')::int FROM seeded_records sr WHERE sr.business_id = b.id ORDER BY sr.fetched_at DESC LIMIT 1) AS reviews_count
"""

DISTANCE = """
    CASE
        WHEN $5::float8 IS NULL OR $6::float8 IS NULL THEN NULL
        ELSE ST_Distance(b.location, ST_SetSRID(ST_MakePoint($6, $5), 4326)::geography)
    END
"""

SEARCH_WHERE = """
WHERE ($1::text IS NULL OR c.name ILIKE '%' || $1 || '%'
       OR COALESCE(c.name_local, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.category_id, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.city, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.suburb, '') ILIKE '%' || $1 || '%'
       OR COALESCE(b.description_owner, '') ILIKE '%' || $1 || '%')
  AND ($2::text IS NULL OR c.country = $2)
  AND ($3::text IS NULL OR c.city ILIKE '%' || $3 || '%')
  AND ($4::text IS NULL OR c.category_id = $4)
  AND ($10::text IS NULL OR c.kind::text = $10)
  AND (
      $7::float8 IS NULL OR $5::float8 IS NULL OR $6::float8 IS NULL
      OR ST_DWithin(b.location, ST_SetSRID(ST_MakePoint($6, $5), 4326)::geography, $7)
  )
"""

SEARCH_SQL = f"""
SELECT {CARD_COLUMNS}, {DISTANCE} AS distance_m
FROM business_cards c
JOIN businesses b ON b.id = c.id
{SEARCH_WHERE}
ORDER BY distance_m NULLS LAST,
         CASE WHEN COALESCE(c.freshness_days, 999) <= 90 THEN 1 ELSE 0 END DESC,
         CASE c.verification_level
             WHEN 'registry_matched' THEN 4
             WHEN 'document_checked' THEN 3
             WHEN 'contact_verified' THEN 2
             WHEN 'self_listed' THEN 1
             ELSE 0
         END DESC,
         c.freshness_days ASC NULLS LAST,
         md5(c.id::text || ':' || floor(extract(epoch from now()) / 3600)::text) ASC
LIMIT $8 OFFSET $9
"""

COUNT_SQL = """
SELECT count(*)
FROM business_cards c
JOIN businesses b ON b.id = c.id
WHERE ($1::text IS NULL OR c.name ILIKE '%' || $1 || '%'
       OR COALESCE(c.name_local, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.category_id, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.city, '') ILIKE '%' || $1 || '%'
       OR COALESCE(c.suburb, '') ILIKE '%' || $1 || '%'
       OR COALESCE(b.description_owner, '') ILIKE '%' || $1 || '%')
  AND ($2::text IS NULL OR c.country = $2)
  AND ($3::text IS NULL OR c.city ILIKE '%' || $3 || '%')
  AND ($4::text IS NULL OR c.category_id = $4)
  AND ($8::text IS NULL OR c.kind::text = $8)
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
        kind: str | None = None,
        lat: float | None,
        lon: float | None,
        radius_m: float | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]: ...

    async def card(self, business_id: str) -> dict[str, Any] | None: ...
    async def business_detail(self, business_id: str) -> dict[str, Any] | None: ...
    async def xray_by_host(self, host: str) -> dict[str, Any]: ...
    async def index_documents(self, limit: int = 1000) -> list[dict[str, Any]]: ...
    async def create_submission(
        self, payload: dict[str, Any], phone: str | None, business_id: str | None = None
    ) -> tuple[str, str]: ...
    async def business_exists(self, business_id: str) -> bool: ...
    async def categories(self) -> list[dict[str, Any]]: ...
    async def submissions_for_phone(self, phone: str) -> int: ...
    async def news(
        self, country: str | None, sector: str | None, limit: int
    ) -> list[dict[str, Any]]: ...
    async def news_feeds(self) -> list[dict[str, Any]]: ...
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


def _normalize_card(row: asyncpg.Record) -> dict[str, Any]:
    item = dict(row)
    if item.get("registry_checked_at") is not None:
        item["registry_checked_at"] = item["registry_checked_at"].isoformat()
    for numeric_key in ("freshness_days", "lat", "lon", "distance_m", "rating"):
        if item.get(numeric_key) is not None:
            item[numeric_key] = float(item[numeric_key])
    return item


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
        kind: str | None = None,
        lat: float | None,
        lon: float | None,
        radius_m: float | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(
                SEARCH_SQL, q, country, city, category, lat, lon, radius_m, limit, offset, kind
            )
            total = await connection.fetchval(
                COUNT_SQL, q, country, city, category, lat, lon, radius_m, kind
            )
        return [_normalize_card(row) for row in rows], int(total or 0)

    async def card(self, business_id: str) -> dict[str, Any] | None:
        async with self._pool.acquire() as connection:
            row = await connection.fetchrow(
                f"""
                SELECT {CARD_COLUMNS}
                FROM business_cards c
                JOIN businesses b ON b.id = c.id
                WHERE c.id = $1::uuid
                """,
                business_id,
            )
        return _normalize_card(row) if row else None

    async def business_detail(self, business_id: str) -> dict[str, Any] | None:
        async with self._pool.acquire() as connection:
            card_row = await connection.fetchrow(
                f"""
                SELECT {CARD_COLUMNS}, b.hours, b.hours_verified_at
                FROM business_cards c
                JOIN businesses b ON b.id = c.id
                WHERE c.id = $1::uuid
                """,
                business_id,
            )
            if card_row is None:
                return None
            contacts = await connection.fetch(
                """
                SELECT type::text, value, display_value, trust::text, source, is_primary, last_verified_at
                FROM business_contacts
                WHERE business_id = $1::uuid
                ORDER BY is_primary DESC, trust ASC
                """,
                business_id,
            )
            registries = await connection.fetch(
                """
                SELECT authority, identifier, identifier_class, status::text, source, checked_at, lookup_url
                FROM registry_refs
                WHERE business_id = $1::uuid
                ORDER BY checked_at DESC NULLS LAST
                """,
                business_id,
            )
        card = _normalize_card(card_row)
        hours = card.pop("hours", None)
        hours_verified_at = card.pop("hours_verified_at", None)
        return {
            "card": card,
            "contacts": [
                {
                    **dict(c),
                    "last_verified_at": c["last_verified_at"].isoformat() if c["last_verified_at"] else None,
                }
                for c in contacts
            ],
            "registries": [
                {
                    **dict(r),
                    "checked_at": r["checked_at"].isoformat() if r["checked_at"] else None,
                }
                for r in registries
            ],
            "hours": hours if isinstance(hours, dict) else None,
            "hours_verified_at": hours_verified_at.isoformat() if hours_verified_at else None,
        }

    async def xray_by_host(self, host: str) -> dict[str, Any]:
        root = host.removeprefix("www.")
        async with self._pool.acquire() as connection:
            biz = await connection.fetchrow(
                f"""
                SELECT {CARD_COLUMNS}
                FROM business_cards c
                JOIN businesses b ON b.id = c.id
                WHERE lower(b.domain_root) = $1
                   OR lower(b.website) ILIKE '%' || $1 || '%'
                LIMIT 1
                """,
                root,
            )
            contacts: list[dict[str, Any]] = []
            registries: list[dict[str, Any]] = []
            business_card: dict[str, Any] | None = None
            if biz is not None:
                business_card = _normalize_card(biz)
                c_rows = await connection.fetch(
                    """
                    SELECT type::text, value, trust::text, source, is_primary, last_verified_at
                    FROM business_contacts WHERE business_id = $1 ORDER BY is_primary DESC
                    """,
                    biz["id"],
                )
                r_rows = await connection.fetch(
                    """
                    SELECT authority, identifier, status::text, source, checked_at, lookup_url
                    FROM registry_refs WHERE business_id = $1 ORDER BY checked_at DESC NULLS LAST
                    """,
                    biz["id"],
                )
                contacts = [
                    {
                        **dict(c),
                        "last_verified_at": c["last_verified_at"].isoformat() if c["last_verified_at"] else None,
                    }
                    for c in c_rows
                ]
                registries = [
                    {
                        **dict(r),
                        "checked_at": r["checked_at"].isoformat() if r["checked_at"] else None,
                    }
                    for r in r_rows
                ]

            showcase_row = await connection.fetchrow(
                """
                SELECT sp.handle, sp.profile_type::text, sp.display_name, sp.headline,
                       sp.country, sp.city, sp.verification_level::text, sp.availability,
                       sd.domain, sd.verified_at
                FROM showcase_domains sd
                JOIN showcase_profiles sp ON sp.id = sd.profile_id
                WHERE lower(sd.domain) = $1 AND sp.is_published
                LIMIT 1
                """,
                root,
            )
            showcase = None
            if showcase_row is not None:
                showcase = {
                    **dict(showcase_row),
                    "verified_at": showcase_row["verified_at"].isoformat() if showcase_row["verified_at"] else None,
                }

            term = (business_card["name"].split()[0] if business_card else root.split(".")[0])
            news_rows = await connection.fetch(
                """
                SELECT id, headline, source_name, canonical_url, published_at, country_tag, sector_tag
                FROM news_items
                WHERE headline ILIKE '%' || $1 || '%'
                ORDER BY published_at DESC NULLS LAST
                LIMIT 4
                """,
                term,
            )
            affiliated_rows = await connection.fetch(
                """
                SELECT handle, display_name, headline, profile_type::text, verification_level::text,
                       help_signal, help_topic, city, country
                FROM showcase_profiles
                WHERE is_published
                  AND (
                    COALESCE(live_url, '') ILIKE '%' || $1 || '%'
                    OR display_name ILIKE '%' || $2 || '%'
                    OR COALESCE(city, '') = COALESCE($3, '')
                  )
                ORDER BY (verification_level <> 'self_listed') DESC, upvotes DESC
                LIMIT 4
                """,
                root,
                term,
                business_card["city"] if business_card else None,
            )
            nearby_rows: list[Any] = []
            if business_card is not None:
                nearby_rows = await connection.fetch(
                    f"""
                    SELECT {CARD_COLUMNS}, NULL::float8 AS distance_m
                    FROM business_cards c
                    JOIN businesses b ON b.id = c.id
                    WHERE c.id <> $1::uuid
                      AND c.country = $2
                      AND ($3::text IS NULL OR c.city ILIKE '%' || $3 || '%')
                    ORDER BY (COALESCE(c.category_id, '') <> COALESCE($4, '')) DESC,
                             (c.verification_level <> 'self_listed') DESC,
                             md5(c.id::text || ':' || floor(extract(epoch from now()) / 3600)::text) ASC
                    LIMIT 4
                    """,
                    biz["id"],
                    business_card["country"],
                    business_card.get("city"),
                    business_card.get("category_id"),
                )
        news = [
            {
                **dict(row),
                "id": str(row["id"]),
                "published_at": row["published_at"].isoformat() if row["published_at"] else None,
            }
            for row in news_rows
        ]
        return {
            "host": root,
            "found": bool(business_card or showcase),
            "business": business_card,
            "contacts": contacts,
            "registries": registries,
            "showcase": showcase,
            "affiliated_profiles": [dict(r) for r in affiliated_rows],
            "nearby_suppliers": [_normalize_card(r) for r in nearby_rows],
            "news": news,
        }

    async def index_documents(self, limit: int = 1000) -> list[dict[str, Any]]:
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(
                f"SELECT {CARD_COLUMNS} FROM business_cards c JOIN businesses b ON b.id = c.id LIMIT $1",
                limit,
            )
        docs: list[dict[str, Any]] = []
        for row in rows:
            item = _normalize_card(row)
            cat = get_category(item["category_id"]) if item.get("category_id") else None
            aliases: list[str] = []
            if cat:
                for vals in cat.aliases.values():
                    aliases.extend(vals)
            level = VerificationLevel(item["verification_level"])
            doc: dict[str, Any] = {
                **item,
                "id": str(item["id"]),
                "category_name": cat.name if cat else item.get("category_id"),
                "sector": cat.sector if cat else None,
                "aliases": aliases,
                "verification_rank": VERIFICATION_ORDER.get(level, 0),
            }
            if item.get("lat") is not None and item.get("lon") is not None:
                doc["_geo"] = {"lat": float(item["lat"]), "lng": float(item["lon"])}
            docs.append(doc)
        return docs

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
                "published_at": row["published_at"].isoformat() if row["published_at"] else None,
            }
            for row in rows
        ]

    async def news_feeds(self) -> list[dict[str, Any]]:
        async with self._pool.acquire() as connection:
            rows = await connection.fetch(
                """
                SELECT url, name, country_tag, last_attempt_at, last_success_at,
                       last_error, consecutive_failures, enabled
                FROM news_feeds
                ORDER BY name
                """
            )
        return [
            {
                **dict(row),
                "last_attempt_at": row["last_attempt_at"].isoformat() if row["last_attempt_at"] else None,
                "last_success_at": row["last_success_at"].isoformat() if row["last_success_at"] else None,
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
            AND ($3::text IS NULL OR city ILIKE '%' || $3 || '%')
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
