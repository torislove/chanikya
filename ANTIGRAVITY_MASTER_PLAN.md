# ANTIGRAVITY MASTER PLAN — CHANIKYA GLOBAL DHYĀNA BROWSER

> **Canonical Execution Blueprint** — Reconciles Chanikya's founding manifesto with verified software licences (`THIRD_PARTY_NOTICES.md`), privacy/accuracy engineering (`ARCHITECTURE.md`, `PLAN.md`), and the current live codebase.

---

## 1. Truth Audit: Are Our Intentions Sound & Achievable?

**Verdict: YES — the mission is sound, differentiated, and technically achievable**, provided we enforce **four honest engineering boundaries** that prevent legal traps, scope bloat, and false claims:

| Founding Intention | Honest Truth Check |
| --- | --- |
| **"Dhyāna-only (Zen) browser — zero ads, zero noise"** | **TRUE & BUILDABLE.** Defaulting to `Dhyāna` (ध्यान — undivided attention) with feeds/tickers structurally removed from the DOM beats bloated browsers. We keep **Dhyāna** as the exact word (not "Zen") so the product promise stays falsifiable. |
| **"Replace ad auctions with truth"** | **TRUE WITH HONEST LABELLING.** We guarantee zero paid placement (`placement = 'organic'` DB constraint) and rank by relevance + proximity + verification level + freshness. We **never** claim a business is "safe" or "100% legit" — we display verifiable facts (`source`, `proof_class`, `checked_at`) and let users decide. |
| **"100% Free to use, Closed-Source Proprietary Brain"** | **TRUE WITH STRICT LICENCE GATE.** Keep ranking, scraper bridges, and DB credentials on our private server (`services/`). Because our product is closed-source, **Typesense (GPL-3.0) and Redis 8+ (AGPLv3) are REJECTED**. Use **Meilisearch CE (MIT)**, **Redis 7.2 / Valkey (BSD-3)**, **asyncpg (Apache-2.0)**, and unmodified server-only **PostGIS (GPL-2.0)**. |
| **"Unify Business, Study, Jobs, News & Markets without crawling the whole web"** | **TRUE.** Federated APIs (OpenAlex, arXiv, PubMed, Gutenberg, OpenStax link-out, GitHub) + Overture/OSM baseline + opt-in live SSE scraper bridge solves 90% of commercial & study needs at `< 512 MB` RAM per backend service. |
| **"Kavacha Shield blocks 100% of adult/ads"** | **PARTIAL — BE HONEST.** DNS sinkhole + request interception blocks trackers, ads, malware, and curated adult domains cleanly, **except** in-stream YouTube video ads and unknown brand-new domains. State limits clearly in the UI; never overpromise. |

---

## 2. What We Have Accomplished & Solved (Verified Today)

1. **Foundation & Trust Schema (`db/migrations/0001`–`0013`, `packages/shared-schemas`)**:
   - PostgreSQL + PostGIS schema separating immutable `seeded_records` from `verified_records`, `submissions`, `proofs`, `media`, `showcase_*`, `jobs`, `job_applications`, `news_items`, and `audit_log`.
   - Worldwide ISO 3166-1 country model + deep modules for `IN`, `US`, `GB`, `AU`, `AE` (E.164 phones, metro geo-boxes, area-in-city swap fixes, registry checksums, conservative dedupe).
   - **86 canonical categories across 15 pillars** with Hinglish, Arabic, and regional aliases + freeform custom fallback.
   - **Hard Refusal Guard** in both Pydantic and PostgreSQL triggers rejecting PAN, Aadhaar, SSN, TFN, Emirates ID, passport, and bank fields.
2. **Backend Core (`services/api` — 194 Passing Tests, Ruff Clean)**:
   - FastAPI API with `SearchIndex` protocol + **Meilisearch CE (MIT)** adapter + PostGIS fallback.
   - **X-Ray Domain Intelligence** (`GET /xray` & `/api/v1/xray?host=...`) matching businesses, contacts, registries, Showcase domains, and news.
   - **Gurukul** federated open-knowledge search (OpenAlex, arXiv, PubMed, OpenStax, Gutenberg, GitHub) cached in Redis 7.
   - **Karma Jobs** with automatic fee-scam and MLM rejection, 30-day expiry, and direct/in-app applications.
   - **Verified Showcase** (`@handle`) with EXIF/GPS-stripping WebP image pipeline and DNS/file domain claims.
   - **Blocking Policy Engine** (`off`, `family`, `strict`) with SSRF protection + **SSE Live Refresh Bridge** + **CSV/vCard Export**.
3. **Revamped Flagship Web Workspace (`apps/web` — React 19 + TypeScript + Tailwind v4)**:
   - **Sovereign Utility Design System** with **Obsidian Dusk (Dark)** & **Alabaster Daylight (Light)** themes and 100% locally bundled fonts (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`).
   - **Browser Chrome**: Horizontal & Vertical tab layouts, Unified Omni-Bar (`/` & `Ctrl+L`), Command Palette (`Ctrl+K`), Split View (`Ctrl+\`), 3-step First-Run Onboarding, and **True Dhyāna Mode**.
   - **Work Discovery**: Split **MapLibre GL** map + business cards with 1-click Call/WhatsApp/Web/Save/X-Ray, Slide-Over Evidence Drawer, and TradingView **Lightweight Charts** market expansion.
   - **Study, Jobs, Showcase, Add/Claim, Shield Console, Local Vault (JSON export), and Settings**.

---

## 3. What Remains To Accomplish & Solve (Ordered Execution Roadmap)

### Milestone A — Live Data & Real Signals (Backend Pipeline)
- [ ] **Real Market & FX Poller (`services/markets-worker`)**: Replace simulated wave in `markets.py` with cached delayed public market/FX poller (`as_of` + `delayed: true` badge, graceful fallback on failure).
- [ ] **Scheduled RSS News & Run Receipts**: Run `ingest_news.py` on schedule with staleness alerting (`news_feeds`) and 1-line factual metadata rendering.
- [ ] **Overture Maps + OSM Importer (`services/pipeline`)**: Progressive geo-validated import for launch metros + **Splink (`MIT`)** probabilistic dedupe + golden-set accuracy scorer (`docs/accuracy.md`: search p95 `<150ms`, reachable `>=85%`, dedupe false merge `<1%`).
- [ ] **Unified Omni-Router (`GET /api/v1/omni`)**: Single parallel fan-out endpoint returning grouped `Artha` (businesses), `Gurukul` (study), `Karma` (jobs), and `Showcase` (`@handle`) results in `<150ms`.

### Milestone B — Verification, Student Portal & Focus Tools
- [ ] **Live Registry & OTP Adapters (`Satya-Mudrā`)**: Connect public lookup adapters (**Companies House API**, **ABN Lookup**, **GLEIF LEI**, **GSTIN/VIES**) + WhatsApp/Email OTP verification so listings can legitimately reach `contact_verified` and `registry_matched` (`>=98%` precision on exact match; `unavailable` rendered honestly).
- [ ] **Patra ATS Resume Studio**: Open-source **JSON Resume (`MIT`)** editor + **Typst (`Apache-2.0`)** sub-50ms PDF compiler + GitHub/ORCID sync + Skill-Gap links to Gurukul study resources.
- [ ] **Sattva Reader & Kosha Vault**: Clean reader mode (readability extraction + KaTeX math) paired with offline **Kosha** Markdown notes inside IndexedDB/SQLite.
- [ ] **Ekāgratā Focus Timer**: PIN-locked study/work timer integrated with the Shield to temporarily block distracting domains during focus sessions.
- [ ] **Bhāṣā Global Localization**: `i18next` multi-language bundles + automatic RTL (`dir="rtl"`) mirroring for Arabic and global scripts.

### Milestone C — Real Multi-Tab Desktop & Mobile Shell (`apps/shell`)
- [ ] **Install Rust/Cargo & Scaffold Tauri v2 (`apps/shell`)**: Implement `BrowserHostBridge` for multi-webview tabs, tab hibernation (`<80–120 MB` target RAM), active-tab domain listener for X-Ray, and native **Kavacha Shield** (local Rust DNS sinkhole + WebView interception + runtime GPL filter-list fetcher).
- [ ] **Shell Gate Benchmark**: Verify multi-tab stability & ad/tracker blocking on Windows (WebView2) & Linux (WebKitGTK). Keep **Electron (`MIT`)** ready as the drop-in desktop adapter behind `BrowserHostBridge` if system WebView interception falls short, while keeping Tauri v2 for Android/iOS.
- [ ] **CI Release & Licence Gate**: Enable `.github/workflows/build-all.yml` + automated dependency licence allowlist CI gate (fail on any GPL/LGPL/AGPL package).

---

## 4. Non-Negotiable Agent Rules (Every Future Session)
1. **Proprietary IP**: All our code stays closed-source; dependencies stay strictly `MIT / Apache-2.0 / BSD / ISC / OFL-1.1` (server-only `PostGIS` unmodified).
2. **File Size Cap**: Every source file strictly **`<= 750` lines**.
3. **Zero Copyright Leakage**: No scraped article bodies, no copied user reviews, no rehosted non-commercial textbooks.
4. **Refusal List**: Never collect or store PAN, Aadhaar, SSN, TFN, Emirates ID, passport, or bank details.
5. **No Paid Rank**: Never add paid placement inside organic search or Dhyāna mode.
