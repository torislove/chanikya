# ARCHITECTURE DECISIONS

Companion to `PROJECT_BRIEF.md` (mission, UX, skills) and `PLAN.md` (pain → feature → phase).
This file records **why** the technical choices are what they are, so later work does not relitigate them.

---

## 1. Do not fork Chromium

Compiling Chromium means ~30 GB of source, 100+ GB of build artifacts and weekly security patches. A small team would spend nearly all its time on C++ build maintenance instead of business features, and the differentiator — discovery, verification, market signal — would never ship.

**Decision:** the web workspace is the product. The browser shell is a thin wrapper around it.

| Option | RAM | Tab/ad control | Build burden | Verdict |
|---|---|---|---|---|
| Chromium fork | 400 MB+ per instance | Full | Weekly rebase of a 30 GB tree | Rejected |
| Electron | ~150–250 MB | Full (`webRequest`, hardened defaults) | Low, but ships Chromium per release | Fallback |
| Tauri v2 | < 80 MB target | Limited: system WebView | Low | Primary |
| CEF shell | ~150 MB | Full | Medium, manual CEF updates | Reserve |

**Consequences of choosing Tauri:**
- Tabs, ad blocking and the X-Ray sidebar depend on the system WebView (WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux), so behavior varies by platform and needs explicit testing on each.
- Ad blocking in a system WebView is weaker than Chromium's `webRequest`. Mitigation: the sidebar and workspace issue no third-party requests, and the shell injects a blocklist through whatever interception API each WebView exposes.
- **Rule:** every feature must work in a normal browser tab first. Nothing ships only-in-the-shell, so a Tauri limitation can never block a product feature.
- If tab control or blocking proves insufficient in Phase 5, the shell moves to Electron. `apps/shell` is disposable; `apps/web` is not.

---

## 2. Zero-copyright data shield

| Asset | Rule | Why |
|---|---|---|
| UI, shell and backend code | Proprietary, all rights reserved | Closed-source product. No licence is granted by access; see `LICENSE` and `THIRD_PARTY_NOTICES.md`. |
| Business facts (name, address, public phone, category, hours) | Store freely | Facts are not copyrightable in IN/US/UK/AU/AE; the *selection and arrangement* of a database can be. |
| Business descriptions | Write our own neutral summary | Copying a directory's description copies expression, not fact. |
| User reviews | Store aggregate rating + count with attribution and source link; never the text | Review text is the platform's and the author's; UK database rights add risk. |
| News | Metadata only: headline, source name, `published_at`, `country_tag`, `sector_tag`, one-line factual summary, canonical URL | RSS/Atom is published for aggregation; full-article copies and paywall bypass are not. |
| Images | Do not proxy or hotlink third-party business photos; use neutral category placeholders | Photo licences are rarely obvious and rarely ours. |
| Market data | Delayed public data, labelled delayed; follow the provider's terms | Index data is licensed; misrepresenting delay is the real risk. |
| Overture / OSM | Display required attribution (ODbL / CC-BY) in the data-sources screen | Attribution is the licence condition, not a courtesy. |
| Libraries | MIT, Apache 2.0, BSD, ISC only; GPL / LGPL / AGPL refused | A copyleft dependency would force disclosure or put us in breach. |

**Data we will never store:** full article bodies, review text, scraped proprietary catalogues, paywalled content, or any field whose only value is that someone else wrote it.

---

## 3. Stack and the reason for each piece

| Layer | Choice | Why | Budget |
|---|---|---|---|
| Database + geo | PostgreSQL + PostGIS | `ST_DWithin` radius search, polygon filtering, dedup joins in one engine. PostGIS is **GPL-2.0**: operate it as an unmodified server, never bundle it with the client. | 256–512 MB |
| Search | Meilisearch Community Edition (MIT) only | Sub-50 ms typo-tolerant search, small RAM. **Typesense is GPL-3.0 and is rejected**; there is no adapter for it. | 256–512 MB |
| Cache | Redis pinned to 7.2 (BSD-3) or Valkey (BSD-3) | Stock/FX every 60–120 s and RSS every 10 min, so user traffic never hits upstream limits. **Redis 8+ is AGPLv3 and is refused.** | 64–128 MB |
| API | FastAPI + Uvicorn, `sse-starlette` for streaming | Async, native SSE, small memory | 256–512 MB |
| Entity resolution | Splink (UK Ministry of Justice) probabilistic linkage | Explainable match clusters instead of a hand-tuned heuristic | Batch job |
| Workspace | React + Vite + TypeScript + Tailwind | Fast, familiar, tree-shakeable | Browser |
| Map | MapLibre GL + OpenFreeMap / OSM tiles | Open, no API key, no per-view billing | Browser |
| Charts | TradingView Lightweight Charts (Apache 2.0) | Candlesticks and sparklines without a charting bill | Browser |
| News worker | `feedparser` + `httpx` | RSS/Atom only; metadata-only storage | 128–256 MB |
| Markets worker | `yfinance`-style public sources + Redis publish | Cached upstream reads shared by all users | 128–256 MB |
| Shell | Tauri v2 (see §1) | Low RAM, system WebView | < 80 MB |

**Search adapter rule:** the API depends on a `SearchIndex` interface (`index`, `delete`, `query`, `health`), not on Meilisearch directly. Swapping to Typesense must be a config change, not a refactor.

---

## 4. Entity model

**Two record classes, never mixed:**
- `seeded_records` — Overture, OSM, and scraper output. Always carries `source`, `source_ref`, `fetched_at`.
- `verified_records` — owner-claimed or registry-confirmed. Carries `verified_by`, `verification_method`, `verified_at`, and an audit trail. It never deletes or overwrites seed data; it wins in ranking and display.

**Shared spirit:** one canonical `business` identity with:
- `name` (+ `name_local` for Arabic), `category`, `sector`
- `location`: country, admin area, city, suburb, postcode, point, landmark hints
- `contact_channels`: type (phone/WhatsApp/email/website), value, `trust` (`direct_verified` / `proxy` / `unverified`), `source`, `last_verified_at`
- `registry_refs`: authority, identifier, status, checked_at
- `hours`: with `hours_verified_at` and holiday exceptions
- `provenance`: every field traces to a source and a fetch time
- `cluster_id`: the dedup cluster this record was merged into

**Dedup match keys:** E.164 phone, domain root, geo proximity (`ST_DWithin`), plus fuzzy name. A merge below the confidence threshold must stay as two records.

---

## 5. Search architecture: two layers

```
query ──> parse (country, city, category, B2B/B2C intent)
      ──> Layer A: PostGIS filter + Meilisearch rank  ──> cards (fast, provenance = index)
      ──> if coverage stale/missing and user asks: Live Refresh
              └─> Layer B: POST /api/v1/search on the scraper
                  └─> SSE stream ──> dedup ──> upsert ──> re-rank
```

- Layer A answers in milliseconds and always shows a freshness date.
- Layer B is opt-in per query (not automatic) so upstream sources are never hammered by idle browsing.
- Every Layer B record carries `live: true` and its fetch time until promoted into the index.
- Zone/niche coverage is tracked so the UI can honestly say "fresh results available" or "indexed 3 days ago".

---

## 6. Markets worker

- Indices: NIFTY 50, SENSEX, NIFTY Bank, S&P 500, NASDAQ, Dow, FTSE 100, FTSE 250, ASX 200, DFM General, FTSE ADX General.
- FX: `USD/INR`, `GBP/INR`, `AED/INR`, `AUD/USD` (plus EUR/INR if trivial).
- Poll every 60–120 s into Redis; serve all users from cache.
- Each ticker carries `as_of` and a `delayed` flag; on upstream failure serve the last good value with its timestamp rather than a blank.

---

## 7. News worker

- Feeds: Reuters Business, CNBC Markets, SEC filings, TechCrunch (US); Economic Times Markets, LiveMint, Business Standard, RBI/SEBI releases (IN); FT/ BBC Business, Gov.uk and Companies House updates (UK); AFR, ABC Business, RBA releases (AU); Gulf Business, Arabian Business, WAM Economy (AE).
- Poll every 10 min; dedupe on canonical URL; store metadata only (§2).
- Classifier tags `country` and `sector` with confidence; low-confidence items stay untagged rather than mistagged.
- Every item links out. No summaries longer than one factual line.

---

## 8. Local business pulse

Computed only from our own index: new entities per city/category over 30 days, fastest-growing categories, contact-completeness rates. Labelled as our own data — no publisher owns it, and it is the honest differentiator against news aggregators.

---

## 9. Localization: launch-market depth, worldwide coverage

Country is ISO 3166-1 alpha-2, stored as `char(2)`; any country is accepted. The table below is the deep-module set for the five launch markets. Elsewhere the product runs with generic rules (postcode shape, metro unvalidated), and adding depth is a data/module job — never a schema change.

| | IN | US | GB (UK) | AU | AE |
|---|---|---|---|---|---|
| Discovery | Landmarks, micro-categories, Hinglish tolerance | ZIP/county filters, pricing tier | Postcode distance | Suburb + postcode pairing | Tower/floor landmarks, bilingual EN/AR |
| Registry | GSTIN | EIN + state | Companies House number/status | ABN/ACN + GST | Mainland vs Free Zone licence, TRN/VAT |
| Contact norm | WhatsApp first | Phone/email (CAN-SPAM) | Corporate vs personal email (PECR) | Phone/SMS | WhatsApp first |
| Extra fields | UPI acceptance | NAICS/SIC, insurance | VAT-inclusive pricing | Holiday hours, state licensing | P.O. Box, Makani |

---

## 10. Phases and exit criteria

| Phase | Deliverable | Exit criterion |
|---|---|---|
| 1 | Monorepo, docker-compose, schema, normalizers, dedup | A geo query returns deduped, freshness-stamped records |
| 2 | Search API, SSE bridge, export, claim skeleton | Cards show trust tags; stale zones stream fresh results |
| 3 | Markets + news workers, local pulse | Tickers < 2 min stale; feed tagged; no article bodies stored |
| 4 | New Tab, split map/list, claim UI | Workspace usable daily in a normal browser tab |
| 5 | Tauri shell, ad blocking, X-Ray sidebar | Downloadable browser does the core job free, with no paid tier |

---

## 11. Non-goals

Not a general-purpose browser competing with Chrome; not a CRM, booking, payment or delivery system; not a lead marketplace; not a review platform; not a legal compliance certifier.

---

## 12. Open decisions (needed before Phase 1 code)

1. **Licence:** decided — proprietary, all rights reserved (`LICENSE`). The repository stays private; no open-source grants apply.
2. **Shell:** Tauri first (recommended) or Electron first, accepting the RAM cost for stronger ad blocking.
3. **Search engine:** Meilisearch (recommended for low ops) vs Typesense; irrelevant behind the adapter, but it picks the default compose service.
4. **Data ingestion rights:** confirm the terms of the existing scraper's sources per country before Phase 2, especially for UAE and UK personal-data fields.

---

## 13. Owner-submitted data and the verification ladder

**Two trust stores become four tables of record:**

| Table | Holds | Mutability |
|---|---|---|
| `seeded_records` | Overture, OSM, scraper output | Replaced on import; never owner-written |
| `verified_records` | Owner-claimed and registry-confirmed fields | Owner-written, audited, wins in ranking |
| `submissions` | New or corrected businesses awaiting review | Append-only + state machine |
| `proofs` | Evidence records: class, identifier class, hash, checker, date, outcome, expiry | Append-only |

Plus `media` (images and moderation state), `moderation_queue`, `claims`, `disputes`, `audit_log`.

**State machine** (one transition table, no ad-hoc status strings):

```
draft -> submitted -> in_review -> contact_verified -> document_checked -> registry_matched
                         |                |
                         +-> needs_info   +-> rejected
                         +-> duplicate    +-> suspended  <- disputed
```

Every transition writes an `audit_log` row (actor, from, to, reason, evidence refs) and is exposed in the owner dashboard, so a rejection is explainable instead of a silent wall.

**Registry lookup adapter** — per country, behind one interface:

```python
class RegistryLookup(Protocol):
    def lookup(self, country: str, identifier: str) -> LookupResult: ...
    # LookupResult: found | not_found | unavailable, plus source name, raw status, fetched_at
```

`unavailable` must be a first-class result rendered as "not checked now" with the last known date. Never coerce it to `not_found`, and never show a stale `found` as fresh.

**Exact-match only for auto-promotion.** `registry_matched` requires an exact identifier match at ≥ 98% precision on the labelled set. Fuzzy matches stay `document_checked` and are never auto-approved.

---

## 14. Media pipeline

```
upload -> type/size check -> re-encode (libvips) -> strip EXIF/GPS -> pHash dedupe
   -> thumbnail ladder 400/800/1600 -> moderation queue -> publish from our storage
```

- **Storage:** self-hosted S3-compatible (MinIO) instead of a paid CDN, objects addressed by opaque keys, signed URLs, no public bucket listing, no hotlinking.
- **Image processing:** libvips rather than ImageMagick — much lower RAM per image, which matters at 512 MB per container.
- **Queue:** Redis-backed job queue with a dead-letter list, so a failed moderation job is visible.
- **Rejection rules:** customer faces without consent, identity documents, competitor watermarks, stock images with visible watermarks. Own logos are allowed.
- **Licence:** a recorded non-exclusive display licence with the upload; deletion within 30 days of an owner request; unpublished when the listing is removed.
- **Budget:** re-encode to a target ≤ 50 KB average, so 100k owner photos stay inside one small volume.

---

## 15. Automation and scheduling

One lightweight scheduler (APScheduler or cron invoking idempotent CLI commands), one process per job family:

| Family | Jobs |
|---|---|
| Index | Overture/OSM delta import, freshness decay, nightly dedupe |
| Discovery | Live Refresh worker (SSE), per-zone rate limits |
| Trust | Registry lookups, contact validation sampling, proof expiry |
| Media | Moderation queue drains, orphan cleanup, deletion jobs |
| Signal | News ingest (10 min), market tickers (60–120 s) |
| Ops | Coverage reports, alert evaluation, backup verification |

**Rules:** every job is idempotent and writes a run receipt; bounded batches instead of full-table loads; exponential backoff; consecutive-failure alerting; per-source rate limits; no fan-out storms; no messaging on an owner's behalf; no unofficial WhatsApp probing (presence is inferred only from an owner-declared link).

---

## 16. Accuracy engineering

- **Golden sets in the repo:** 1,000 labelled queries per market, 500 labelled entities per market, 200 duplicate pairs, 200 image-moderation cases.
- **Scoring script** runs on every release and writes `docs/accuracy.md`; a phase cannot close with a regression over 2 points.
- **Dedup explainability:** Splink match clusters with their contributing keys, so a merged record can be explained and reversed. Below the confidence threshold, keep two records — a false split is cheaper than a false merge.
- **Registry precision over recall:** auto-promotion only on exact matches (§13).
- **Human sampling:** a weekly sample of published records and images is reviewed; results feed the golden sets.
- **Query logs** are privacy-safe: no personal contact values beyond what the record already publishes.

---

## 17. Practitioner and individual entities

`entity.kind` is `business`, `practitioner` or `branch`.

Practitioner fields: service categories, service area (city list + remote flag), languages, portfolio media, credential facts (body, membership class, checked_at), and optional verified identity. **No home address is displayed** — a service area replaces it, and the address is never geocoded publicly.

---

## 18. Abuse, ownership and takedown

- Rate limits per IP, phone and account; 3 submissions per phone per day.
- Pre-creation duplicate check against existing clusters; near-identical submissions go to a "possible duplicate" queue.
- Contested claims go to human review with evidence; the losing claimant is told why and can appeal.
- Personal-data takedown requests: 72-hour target, logged, and reviewed by a human — never auto-deleted by a bot.
- No automatic suspension on a single report; suspension needs a reviewer or a repeated pattern.

---

## 19. Privacy: what we refuse to collect

**Never collected:** PAN, Aadhaar, SSN, tax file number, Emirates ID, passport or driving-licence numbers, bank details, customer lists, employee personal numbers, or personal emails without consent.

**Retention:** proof review records 24 months; audit log 24 months; media until deletion request plus 30 days; query logs aggregated within 30 days.

**Data subject requests:** export and deletion of owner-submitted data, handled by a documented manual process that can be run by one person.

---

## 20. Additional open decisions

1. **Object storage:** MinIO (recommended, self-hosted) vs an S3/R2-compatible service.
2. **Media moderation:** in-house reviewer queue vs community flagging with a reviewer gate.
3. **Verification staffing:** who reviews document checks in the first 90 days, and the 24-hour SLA they must meet.
4. **Practitioner credential bodies:** which five bodies to support first per market.
5. **Auto-publishing threshold:** whether contact-verified listings publish without human review from day one, and the abuse budget that allows it.

---

## 21. Licence boundaries and the private-brain rule

Closed source changes which components are acceptable, not just the licence file. These are the boundaries the code must respect.

| Boundary | Rule |
|---|---|
| PostGIS (GPL-2.0) | Runs as an unmodified server we operate. Never link it into the client, never ship the image with a build. |
| Redis | Pin 7.2 or earlier (BSD-3) or use Valkey (BSD-3). Redis 8+ is AGPLv3/SSPL/RSAL and is out. |
| Search | Meilisearch CE (MIT) only. Typesense is GPL-3.0 and is out. |
| DB driver | Use asyncpg (Apache-2.0) or pg8000 (BSD-3). psycopg is LGPL-3.0 and is out under the strict rule. |
| Tauri on Linux | WebKitGTK is LGPL-2.1 and dynamically linked. Acceptable only if it stays dynamic and replaceable; otherwise Electron (MIT). |
| Image processing | libvips is LGPL-2.1 (dynamic). ImageMagick is the permissive alternative at higher RAM cost. |
| Client code | No scraper endpoints, no API keys, no ranking weights, no DB strings. The client is a shell plus UI. |
| Secrets | Only in the private backend, never in the repo, never in a build artefact. |

**What signing does and does not do:** code signing and short-lived tokens stop impersonation and API leeching. They do not stop decompilation, so they are a deterrent, not the moat. The moat is the server-side brain plus per-client rate limits and anomaly detection.

**Dependency gate:** CI must fail on a new dependency whose licence is not in the allowlist. That check is part of Phase 2, before the API gains dependencies it cannot shed later.
