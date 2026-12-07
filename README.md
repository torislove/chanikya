# Business Discovery Browser — Phase 1

Proprietary (see `LICENSE`). Free to use, ad-free, closed source.

Phase 1 is the foundation: a local PostGIS + Meilisearch + Redis stack, the
unified seeded/verified schema, the trust pipeline tables, and a worldwide
normalizer package with tests. There is no API, UI or browser shell yet.

## Quickstart

```bash
docker compose up -d          # PostGIS, Meilisearch, Redis on 127.0.0.1
uv sync                       # creates .venv, installs shared-schemas
uv run python -m shared_schemas.cli migrate
uv run python -m shared_schemas.cli seed
uv run python -m shared_schemas.cli report
uv run python -m shared_schemas.cli smoke
uv run pytest
```

Defaults come from `.env.example`; copy it to `.env` to override. The database
URL defaults to `postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser`.

## What Phase 1 proves

- **Worldwide country model.** Country is ISO 3166-1 alpha-2 (`char(2)`), not a
  five-value enum. The five launch markets (`IN`, `US`, `GB`, `AU`, `AE`) get
  deep modules; every other ISO country is accepted, and geo checks return
  `unbounded` rather than a false pass.
- **Seeded and verified data never mix.** `seeded_records` is append-only
  provenance; `verified_records` layers owner/registry facts on top.
- **Trust pipeline tables exist.** `submissions`, `proofs`, `claims`, `media`,
  `moderation_queue`, `disputes`, `audit_log`, `dedupe_decisions`.
- **Refusal list enforced twice.** In Python (strict models) and in the database
  (`find_forbidden_field` triggers on submissions, proofs, claims, disputes).
  PAN, Aadhaar, SSN, TFN, Emirates ID, passport and bank fields are refused;
  uploaded document images are never stored.
- **Geo and phone normalisation.** Area-in-city correction, suburb ownership
  checks, metro boxes, per-market postcodes with a labelled generic fallback,
  E.164 for every country.
- **Dedupe is conservative.** Merge requires strong agreement; a shared domain
  more than 50 km apart is a chain, not a duplicate.
- **The read view.** `business_cards` returns one card per canonical business
  with the best contact, best registry reference and freshness age.

## Verified run (synthetic data only)

```
categories: 30 upserted
seed: inserted 15, skipped 0
businesses: 15 across 9 countries
cards: 15, reachable: 100.0%, fresh<=90d: 100.0%
smoke: all checks passed
88 tests passed
```

The 15 rows are synthetic and deliberately dirty: one row is filed under
Bengaluru but located in Surat (caught as `out_of_metro`), one is an area entered
in the city box (corrected to Bengaluru / Koramangala), two use UAE P.O. Boxes
(no postcode invented), and three are in countries with no boundary seed
(`unbounded`, labelled unvalidated).

## Layout

```
business-browser/
├── apps/                          # (Phase 4–5: web workspace, Tauri shell)
├── db/
│   ├── migrations/                # 0001 extensions … 0008 views
│   └── smoke_test.sql             # 10 database checks, deterministic, rolls back
├── packages/shared-schemas/
│   ├── src/shared_schemas/        # enums, phones, geo, registry, dedupe, refusals,
│   │                              # categories, models, seed, cli
│   └── tests/                     # 88 tests
├── services/                      # (Phase 2–3: api, markets-worker, news-worker)
├── docker-compose.yml
├── LICENSE                        # proprietary, all rights reserved
├── THIRD_PARTY_NOTICES.md         # dependency licence inventory
├── PROJECT_BRIEF.md, PLAN.md, ARCHITECTURE.md
```

## Limits of Phase 1 (not bugs)

- The metro seed is 11 approximate boxes, not official boundaries. Anything
  outside them is `unbounded`, not rejected.
- Registry validators check format and checksum only. There are no live registry
  lookups, so no record is `registry_matched` yet.
- Meilisearch and Redis are running but unused: search, caching and the live
  scraper bridge are Phase 2–3.
- No Overture/OSM importer. The seed is synthetic to exercise the rules.
- No API, auth, UI or shell.

## Next

Phase 2: FastAPI search endpoint, Meilisearch index, the SSE scraper bridge,
CSV/vCard export, submission API, media pipeline and moderation queue.
