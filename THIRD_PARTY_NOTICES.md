# THIRD-PARTY NOTICES

This project is proprietary (`LICENSE`). This file is a compliance inventory, not a
licence grant. Every third-party component stays under its own licence, and those
licences may impose obligations that survive in our product.

Rules: **MIT, Apache 2.0, BSD, ISC only.** No GPL, LGPL or AGPL code is linked into,
bundled with, or distributed alongside the client. Server-only components are called
out explicitly because their licence attaches to *them*, not to our code — provided we
do not modify and redistribute them.

## Runtime and platform

| Component | Licence | Use | Constraint |
|---|---|---|---|
| Tauri | MIT / Apache-2.0 | Desktop and mobile shell | Rust crates follow their own licences |
| WebView2 (Windows) | Microsoft proprietary, redistributable | Tauri WebView | Evergreen runtime; do not redistribute standalone without the Microsoft terms |
| WKWebView (iOS/macOS) | Apple system component | Tauri WebView | OS-provided |
| WebKitGTK (Linux) | **LGPL-2.1** | Tauri WebView | Dynamically linked, replaceable. Do not statically link or fork into the client |
| Electron (fallback) | MIT | Shell alternative | Chromium is BSD-3-Clause |
| React | MIT | UI | — |
| Vite | MIT | Build | — |
| Tailwind CSS | MIT | Styling | — |
| MapLibre GL JS | BSD-3-Clause | Map | Keep copyright notice |
| TradingView Lightweight Charts | Apache-2.0 | Charts | Keep NOTICE obligations |

## Backend

| Component | Licence | Use | Constraint |
|---|---|---|---|
| FastAPI | MIT | API | — |
| Uvicorn | BSD-3-Clause | ASGI server | — |
| pydantic | MIT | Schemas | — |
| phonenumbers | Apache-2.0 | E.164 normalisation | — |
| asyncpg | Apache-2.0 | **Chosen** DB driver | Replaces psycopg under the LGPL rule |
| pg8000 | BSD-3-Clause | Alternative DB driver | Pure Python, slower |
| PostgreSQL | PostgreSQL License | Database server | Permissive |
| **PostGIS** | **GPL-2.0** | **Server-only** geo extension | **Never bundled or distributed with the client; no modification redistributed** |
| Meilisearch Community Edition | MIT | Search | Enterprise Edition features are BUSL-1.1 and are not used |
| Redis 7.2 or earlier | BSD-3-Clause | Cache | **Redis 8+ is AGPLv3 / SSPL / RSAL — refused** |
| Valkey | BSD-3-Clause | Cache alternative | Drop-in replacement if Redis 8 is unavoidable |
| libvips | **LGPL-2.1** | Image processing (future) | Dynamic linking only; ImageMagick is the permissive alternative |
| feedparser | BSD-2-Clause | RSS ingest (future) | Metadata only |
| httpx | BSD-3-Clause | HTTP client (future) | — |
| Splink | MIT | Entity resolution (future) | — |

## Rejected

| Component | Licence | Why rejected |
|---|---|---|
| Typesense | GPL-3.0 | Copyleft; would force disclosure of a proprietary product |
| psycopg 3 | LGPL-3.0 | Strict zero-LGPL rule; replaced by asyncpg |
| Redis 8+ | AGPLv3 / SSPLv1 / RSALv2 | Network copyleft or non-open terms |
| Manticore Search | GPL-3.0 | Copyleft |
| MySQL / MariaDB (as the core DB) | GPL-2.0 | Copyleft when distributed with the product |

## Data licences (not code)

| Source | Licence | Obligation |
|---|---|---|
| OpenStreetMap | ODbL 1.0 | Attribution + share-alike for derived *databases*; display attribution in the data-sources screen |
| Overture Maps | ODbL 1.0 / CDLA-Permissive 2.0 depending on layer | Attribution; verify per layer before import |
| OpenFreeMap tiles | OSM-derived | Attribution |
| News feeds | Publisher terms | Headline, source, timestamp, one-line factual summary, canonical link only; no article bodies, no paywall bypass |

## Verification

Licence facts checked 2026-12-07 against:
- https://github.com/meilisearch/meilisearch (MIT, EE under BUSL-1.1)
- https://github.com/typesense/typesense (GPL-3.0)
- https://redis.io/legal/licenses (7.2 and earlier BSD-3; 8+ tri-licensed AGPLv3/SSPL/RSAL)
- https://www.gnu.org/licenses/license-list.html (GPL/LGPL compatibility)

Re-verify on every dependency update; a licence can change between versions.
