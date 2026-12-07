# MASTER AI BRIEF: OPEN-SOURCE BUSINESS DISCOVERY BROWSER

## 1. WHY WE ARE MAKING THIS (THE MISSION)
General-purpose browsers and search engines are broken for commercial discovery:
- **SEO & Ad Pollution:** Searching for a local vendor, clinic, or B2B supplier returns sponsored ads, lead-broker middlemen, and outdated aggregator pages instead of direct businesses.
- **Dead & Fragmented Data:** Users waste hours verifying whether a phone number works, checking WhatsApp availability, or cross-referencing corporate registries (GSTIN, ABN, Companies House, EIN, UAE Trade Licenses).
- **Distraction-Heavy News:** Business owners and buyers want pure market signals, stock indices, FX rates, and local industry trends—not clickbait or paywalled noise.

**Our Goal:** Build a **100% free to use, closed-source, ad-free Business Discovery & Intelligence Browser** that works **worldwide**, with deep support for **India, the US, the UK, Australia and the UAE** at launch. It unifies B2C local discovery, B2B supplier/company intelligence, live business-only news, and live stock/FX markets inside a fast, local-first, low-RAM workspace powered by our multi-source live scraper and open public datasets.

---

## 2. WHAT WE ARE MAKING (CORE PRODUCT SCOPE)
A lightweight desktop browser shell + web discovery engine with four integrated pillars:

1. **Omni-Business Search Engine (B2B + B2C):**
   - Single search bar with instant mode toggle: `Auto` | `B2C Local` | `B2B Commercial`.
   - Returns structured business cards (Verified Mobile, WhatsApp link, Website, Email, Address/Pincode, Rating, Registry Status, Freshness timestamp) instead of blue links.
   - Backed by a two-layer data architecture:
     - **Layer A (Instant Index):** Overture Maps Places + OpenStreetMap baseline seeded into PostgreSQL/PostGIS + Typesense/Meilisearch.
     - **Layer B (Live Scraper Bridge):** Connects to our existing multi-source FastAPI/SSE scraper (`GET /api/v1/zones`, `POST /api/v1/search`) to stream fresh, deduplicated businesses on demand when a zone/niche is missing or stale.

2. **X-Ray Business Sidebar (In-Browser Intelligence):**
   - While browsing *any* website in a normal browser tab, the collapsible right sidebar detects the active domain and displays company profile, contact channels, social links, corporate registry status, and recent company news.

3. **Business-Only New Tab Dashboard (Markets + News + Local Pulse):**
   - **Market & FX Strip (launch set, expandable):** Live cached tickers for NIFTY 50, SENSEX, S&P 500, NASDAQ, FTSE 100, ASX 200, DFM, ADX, plus `USD/INR`, `GBP/INR`, `AED/INR`, `AUD/USD`. The ticker list is configuration, not a product limit.
   - **Business-Only News Feed:** Categorized by country (`IN`, `US`, `UK`, `AU`, `AE`) and sector (`Tech`, `Manufacturing`, `Retail`, `Real Estate`, `Finance`, `Logistics`).
   - **Hyperlocal Business Pulse:** Original trend stats computed directly from our own database (e.g., new businesses indexed per city/category).

4. **Community Verification ("Claim & Verify"):**
   - Free portal for business owners to claim their listing, verify via domain/WhatsApp/OTP, and update hours, WhatsApp numbers, or B2B catalogs. Seeded data and owner-verified data stay cleanly separated in the schema.

---

## 3. DESIGN & UX SPECIFICATION

### Visual Identity
- **Style:** Clean, high-density commercial utility (think Linear + Bloomberg-lite + Material 3). Zero visual clutter, zero banner ads.
- **Themes:** Crisp Light Mode (default for daytime office work) + High-Contrast Dark Mode (default for market/trading view).
- **Typography:** Inter / Plus Jakarta Sans for UI; JetBrains Mono / tabular-nums for stock prices, pincodes, phone numbers, and ratings.

### Core Screen Layouts
1. **Top Browser Chrome:** Compact tab strip + Omni-Business Address/Search Bar + Country Switcher (any ISO country; launch pills `IN` / `US` / `UK` / `AU` / `AE`) + `X-Ray Sidebar` toggle + Built-in Ad/Tracker Blocker indicator.
2. **New Tab (Business Command Center):**
   - *Top Bar:* Scrolling/pinned Market Indices & FX Strip (expandable to interactive TradingView Lightweight Charts).
   - *Center Hero:* Omni-Business Search Bar with `B2C` / `B2B` pill selector and quick city/zone chips.
   - *Below the Fold (2-Column Grid):* Left = Business-Only News Feed (headline + source + timestamp + 1-line summary + outbound link); Right = Local Business Pulse & Saved Lists.
3. **Search Results (Split Discovery View):**
   - *Left (60%):* Fast filterable list/table of business cards with 1-click actions (`WhatsApp`, `Call`, `Website`, `Save`, `Export CSV/vCard`) and a `"Live Refresh Zone"` button that streams fresh leads via SSE.
   - *Right (40%):* Interactive open-source map (MapLibre GL + OpenFreeMap/OSM tiles) synced to visible cards.

---

## 4. INITIAL TECHNICAL SETUP & ARCHITECTURE

### Tech Stack (Proprietary app, permissive dependencies, low-RAM)
- **Desktop Browser Shell:** Tauri v2 (Rust + system WebView, <80 MB RAM) OR Electron (if full Chromium extension/webview control is prioritized). Start with the Web Workspace first, then wrap in the shell.
- **Frontend Workspace:** React + Vite + TypeScript + Tailwind CSS + MapLibre GL + TradingView Lightweight Charts (Apache 2.0).
- **Backend API:** Python + FastAPI + Uvicorn (async, SSE streaming).
- **Database & Geo:** PostgreSQL + PostGIS (spatial indexing, bounding boxes, pincode normalization).
- **Search Engine:** Typesense or Meilisearch (typo-tolerant, sub-50ms search, low RAM).
- **Cache & Queues:** Redis (caches stock prices every 60–120s and RSS feeds every 10m so user traffic never hits upstream rate limits).

### Initial Repository Structure
```text
business-browser/
├── apps/
│   ├── shell/                # Tauri/Electron multi-tab browser + X-Ray sidebar
│   └── web/                  # New Tab dashboard, Omni-Search, Split Map/List UI
├── services/
│   ├── api/                  # FastAPI core (search, claim/verify, SSE scraper bridge)
│   ├── markets-worker/       # Cached yfinance/FX poller + Redis publisher
│   ├── news-worker/          # RSS/Atom ingestion + country/sector tagger
│   └── data-pipeline/        # Overture/OSM importer, deduplication, pincode normalizer
├── packages/
│   └── shared-schemas/       # Unified B2B/B2C types & ISO-country validators (deep for IN/US/UK/AU/AE)
├── docker-compose.yml        # Postgres/PostGIS, Typesense, Redis, API, Workers
└── LICENSE                   # Proprietary — all rights reserved

```

---

## 5. AI AGENT SKILLS (LOAD THESE ROLES WHEN CODING)

When building any feature, operate using these 5 specialized engineering skills:

### Skill 1: B2B/B2C Entity & Geo-Normalization Engineer

* Maintain a unified entity schema separating `seeded_records` (Overture/OSM/Scraper) from `verified_records` (Owner-claimed/Registry-verified).
* Always enforce strict city/pincode/bounding-box validation (e.g., normalizing area-in-city swaps and filtering out-of-metro leaks).
* Deduplicate across sources using normalized phone (E.164), domain root, and geo-proximity (PostGIS `ST_DWithin`).
* Tag every contact number clearly as `Direct Verified`, `Proxy`, or `Unverified`.

### Skill 2: Worldwide Localization & Compliance Specialist

* Support **any ISO 3166-1 country**. The five below get deep modules (postcode rules, metro boxes, registry validators) because that is where we launch; adding a country means adding modules, never restricting the product.
* Implement country-specific fields and UX defaults for the launch markets:
* **IN:** WhatsApp-first CTA, GSTIN verification field, landmark-friendly address, Hinglish typo tolerance.
* **US:** ZIP/county filters, NAICS/SIC codes, EIN/state registry link, hours & pricing tiers.
* **UK:** Postcode distance, Companies House number/status, strict separation of corporate (`info@`) vs. personal emails (UK GDPR/PECR).
* **AU:** Suburb + postcode pairing, ABN/ACN & GST status, public holiday hours.
* **AE:** Bilingual English + Arabic indexing, WhatsApp-first CTA, Mainland vs. Free Zone license tags, building/tower landmarks.

### Skill 3: Zero-Copyright & Legal-Safe Data Architect

* **News:** NEVER scrape full copyrighted articles or bypass paywalls. Ingest official RSS/Atom feeds only. Store and render strictly: `headline`, `source_name`, `published_at`, `country_tag`, `sector_tag`, `1_line_factual_summary`, and `canonical_url`.
* **Business Data:** Store factual business attributes and structured metadata only. Never copy proprietary user review text verbatim—link out to the source instead.
* **Libraries & Assets:** Only permissive dependencies (MIT, Apache 2.0, BSD, ISC). Never add GPL, LGPL or AGPL code, and never bundle a GPL/LGPL server component with a shipped build. Data licences (ODbL, CC-BY) keep their required attribution.

### Skill 4: Browser Shell & X-Ray Sidebar Engineer

* Build a real multi-tab browsing experience with built-in tracker/ad blocking.
* Implement domain-change listeners on the active tab to query `/api/v1/company/by-domain?host=...` asynchronously without blocking page loads.
* Keep memory overhead minimal; unload or suspend idle background tabs.

### Skill 5: Low-RAM, Modular Code Enforcer

* **File Size Cap:** Keep every source file strictly under **750 lines**; split cleanly by domain/service.
* **Memory Budget:** Design backend services and workers to run comfortably on lightweight containers (target 256–512 MB RAM per service). Stream large CSV/SSE payloads instead of loading them into memory.
* **No Unnecessary Cloud Lock-In:** Prefer self-hosted open-source *server* components over paid third-party APIs. Our own code stays proprietary.

---

## 6. EXECUTION ORDER (START HERE)

Ask me to confirm Phase 1 before writing code, then execute step-by-step:

1. **Phase 1 (Foundation):** Scaffold the monorepo, `docker-compose.yml` (PostGIS + Meilisearch + Redis), and unified B2B/B2C database schema + ISO-country normalizer (deep rules for the five launch markets).
2. **Phase 2 (Scraper & Search Bridge):** Build the FastAPI search endpoint + SSE bridge to our live scraper + CSV/vCard export.
3. **Phase 3 (Markets & News Engine):** Build the Redis-cached stock/FX worker (launch index list, expandable) and the RSS business-only news pipeline.
4. **Phase 4 (Web UI):** Build the New Tab Command Center and Split Map/List Discovery UI.
5. **Phase 5 (Browser Shell):** Wrap into the desktop shell with multi-tab browsing, ad blocking, and the X-Ray Company Sidebar.

---

## 7. CLOSED-SOURCE IP PROTECTION & ANTI-CLONE ARCHITECTURE

### Licensing & Ownership Rules (STRICT)
- **Proprietary / All Rights Reserved:** This browser, its UI, backend API, and scraper bridge are **closed-source and private**. Do NOT add MIT/GPL/AGPL licenses to our codebase. Add a `PROPRIETARY LICENSE — ALL RIGHTS RESERVED` header.
- **Permissive Dependencies Only:** Only install third-party libraries licensed under **MIT, Apache 2.0, BSD, or ISC**. NEVER add GPL, LGPL, or AGPL dependencies that could force us to disclose our source code.
- **Thin Client, Private Brain:** Keep all scraping logic, deduplication, ranking algorithms, database queries, and market/news pipelines strictly on our private backend server. Never embed scraper endpoints, raw DB credentials, or proprietary business logic inside the client app.
- **API Protection:** Protect all backend endpoints with rate-limiting, domain/client integrity checks, and short-lived session tokens so unauthorized third-party clones cannot leech our API.

### Where those rules meet real licences (verified 2026-12-07)

| Component | Licence | What it means here |
|---|---|---|
| PostgreSQL | PostgreSQL License (permissive) | Fine. |
| PostGIS | **GPL-2.0** | Fine **only** as an unmodified server we operate. Never link it into, bundle it with, or distribute it alongside the client. |
| Meilisearch Community Edition | MIT (Enterprise features are BUSL-1.1) | Fine; stay on CE features. |
| Typesense | **GPL-3.0** | **Rejected** for this project despite being in the original brief. Meilisearch is the only search engine. |
| Redis 7.2 and earlier | BSD-3-Clause | Pin `redis:7` or earlier. **Redis 8+ is AGPLv3** (or SSPL/RSAL) and is refused. Valkey (BSD-3) is the drop-in alternative. |
| Tauri | MIT / Apache-2.0 | Fine — but the Linux WebView is **WebKitGTK (LGPL-2.1)**, dynamically linked. Acceptable under LGPL if it stays dynamically linked and replaceable; if "zero LGPL" is absolute, the shell must be Electron (MIT) instead. |
| Electron | MIT (Chromium BSD-3) | The fallback when Tauri's system WebView cannot meet the ad-block/tab-control bar. |
| MapLibre GL JS / TradingView Lightweight Charts | BSD-3 / Apache-2.0 | Fine. |
| FastAPI (MIT), Uvicorn (BSD-3), pydantic (MIT), phonenumbers (Apache-2.0), React / Vite / Tailwind (MIT) | Permissive | Fine. |
| psycopg 3 | **LGPL-3.0** | Replace with **asyncpg (Apache-2.0)** or **pg8000 (BSD-3)** while the codebase is still small. |
| libvips (future image pipeline) | **LGPL-2.1** | Same dynamic-linking caveat; ImageMagick is the permissive alternative, at a higher RAM cost. |

**Signing and tokens do not prevent decompilation.** They prevent impersonation and API abuse. The only thing that stops cloning is keeping the brain on the server — no ranking logic, no scraper credentials, no database strings in the client.

**Free to use is not free to run.** Closed source also means no open-source grants; server, signing and code-signing certificate costs are ours.

---

## 8. UNIVERSAL CROSS-PLATFORM BUILD (WINDOWS, LINUX, ANDROID, iOS, WEB)

### One Unified Codebase (Tauri v2 + React/TypeScript)
Build a single responsive frontend (`apps/web`) wrapped in **Tauri v2** so the exact same browser runs natively everywhere with minimal RAM (<80 MB):
1. **Windows:** `.msi` and `.exe` (NSIS installer) via native WebView2.
2. **Linux:** `.AppImage` (universal—works on Ubuntu, Fedora, Arch, Mint, Debian), `.deb`, and `.rpm` via WebKitGTK.
3. **Android:** `.apk` and `.aab` via native Android WebView.
4. **iOS:** `.ipa` (TestFlight/App Store) + installable **PWA** fallback via native WKWebView.
5. **Web:** Static build deployed to Cloudflare Pages.

### Platform-Specific UX
- **Desktop (Windows & Linux):** Multi-tab browser chrome + collapsible right-side **X-Ray Business Sidebar** + Split Map/List view + keyboard shortcuts (`Ctrl+T`, `Ctrl+K`, `Ctrl+W`).
- **Mobile (Android & iOS):** Bottom navigation (`Search`, `Markets`, `News`, `Saved`), swipeable map/list sheet, native `tel:` and `https://wa.me/` deep links, and offline SQLite/IndexedDB caching.

### Automated Multi-Platform Build Pipeline
- `.github/workflows/build-all.yml` (committed, manual trigger or version tag `v*` to conserve private repo minutes):
  - `windows-latest` -> `.exe` / `.msi`
  - `ubuntu-latest` -> `.AppImage` / `.deb` / `.rpm` + Android `.apk` / `.aab`
  - `macos-latest` -> iOS `.ipa`
- Upload compiled binaries as private release artifacts (or push binaries only—never source code—to a public download endpoint / Cloudflare R2).
- Maintain the **750-line maximum per source file** across all frontend, Rust/Tauri, and Python/FastAPI files.

The workflow is inert until `apps/shell` exists (Phase 5); it is the agreed build contract, not a passing build today.

---

## 9. ADDENDUM (2026-12-07) — owner-submitted businesses, proofs, photos, practitioners

Scope extension to pillars 1 and 4. Read with `PLAN.md` Part II (§13–22) and `ARCHITECTURE.md` §13–20.

- **The browser must accept businesses, not only index them.** A free, mobile-first "Add your business" flow finishable in under 3 minutes, for the **small business owner**, the **working professional / freelancer** (designer, CA/CPA, engineer, electrician, translator, consultant) and the **small enterprise of 1–20 people in any category**.
- **Owners supply proof and photos.** Every badge must name its evidence class, its checker and its date (`Self-listed` / `Contact-verified` / `Document-checked` / `Registry-matched`). Photos are owner-uploaded or openly licensed, moderated, EXIF-stripped, never scraped, never hotlinked.
- **Legal details are displayed as facts with a source and a date** — GSTIN, EIN, Companies House, ABN/GST, UAE trade licence jurisdiction — never as a guarantee of legality, creditworthiness or licence validity. We are not a law firm and not a KYC provider.
- **Never collect or store PAN, Aadhaar, SSN, TFN, Emirates ID, passport or bank details**, and never display uploaded document images publicly.
- **Automation** keeps the index, proofs, photos, feeds and tickers fresh on a schedule, with run receipts and alerts instead of silent failures.
- **Speed and accuracy are budgets, not adjectives:** search p95 under 150 ms, ≥ 85% of cards with a reachable channel, < 1% dedup false merges, published golden-set scores on every release.
- **Every category, worldwide:** one canonical category tree with Hinglish, Arabic and per-market aliases, mapped to NAICS/SIC/ANZSIC/NIC/UAE activity codes; the top 200 categories in each launch market each return at least 10 reachable results.

Phase 1 adds five tables to the original scope (`submissions`, `proofs`, `media`, `moderation_queue`, `audit_log`), the verification state machine, the media pipeline skeleton, and the refusal-list test suite. The execution order in §6 does not change; Phase 2 and Phase 4 grow.

---

## 11. VERIFIED SHOWCASE, BLOCKING AND MODES (2026-12-07)

Read with the plan artifact "Chanikya — Verified Showcase, Blocking & Modes".

### 11.1 Showcase profiles
Businesses, working professionals and students create a verified proof-of-work profile surfaced in search and the X-Ray sidebar, and discovered without ad spend or commission. `seeded_records` (what we indexed) and `showcase_profiles` (what an owner asserted) stay separate tables, joined only at read time. Blocks per profile are capped at 12.

### 11.2 Verification ladder
`unverified` -> `contact_verified` (OTP on the listed phone or WhatsApp) -> `registry_verified` (identifier format valid AND matched to a public record). Businesses may also prove domain control; professionals and students prove OTP plus a public OAuth link (GitHub, ORCID). Every badge carries its evidence class and date, and is derived from `verification_proofs` rows, never typed by hand. A registry match is a fact, not an endorsement of legality, solvency or creditworthiness.

### 11.3 Auto-sync is read-only
GitHub public repos and ORCID/arXiv publication metadata only, cached and rate-limited. Never rehost arXiv, CORE or PMC full texts: their licences stay with the author or publisher. OAuth tokens never reach the browser.

### 11.4 Ranking
Score = relevance + geo proximity + verification completeness. The search engine is **Meilisearch (MIT)**, not Typesense (GPL-3.0, refused). A `placement` field exists and only accepts `organic`; any future paid placement is a separate labelled component the ranking function may not read.

### 11.5 Blocking
Three layers: a local DNS sinkhole, webview request interception, and opt-in per-site recipes. Adult content is a policy preset (Off / Family / Strict) with SafeSearch enforcement and an optional PIN lock, not a separate product. Bundled lists are MIT/CC0/CC-BY only; GPL lists (EasyList, uBlock, AdGuard, HaGeZi) are fetched on the user's machine from their authors' servers, unmodified and attributed, never redistributed by us. Non-commercial lists (Peter Lowe, Dan Pollock) are excluded.

Stated limits, in the UI: YouTube ads are served from the video stream and cannot be removed inside a browser without breaking playback; first-party and server-injected ads look like content. Coverage and list age are published; we never claim to block every adult site. The resolver fails open with a visible banner rather than silently unfiltered.

### 11.6 Advertising policy
Geo-targeted ad auctions are **rejected**: they contradict the no-ads, no-paid-placement promise and would make merit-based Showcase ranking impossible. Location awareness means local discovery (nearby verified businesses, local price bands, market pulse), not targeting. If revenue is ever required, the only permitted form is a disclosed flat-fee verified listing in a separate, capped slot that never renders inside Dhyāna mode.

### 11.7 Modes and setup
Three modes — Dhyāna, Work, Study — change search, feeds, reader behaviour and blocking strictness, switchable from the toolbar with one explanatory line. First run is three steps (who you are, blocking preset, optional claim) and finishes in under three minutes; browsing needs no account.

### 11.8 Naming: Dhyāna mode

The default mode is **Dhyāna** (Sanskrit *dhyāna*, ध्यान), not "Zen". The word is the promise, so the mode must be exactly the word.

| Sanskrit term | Literal meaning | How it maps to the browser |
| --- | --- | --- |
| **Dhyāna** — ध्यान | Meditation; sustained, undivided attention | **Dhyāna mode**, the default state: search only, no feeds, no ads, no autoplay, no trackers, reader view on, strictest blocking. Nothing competes for attention, so attention stays where the user put it. |

Rules that follow from the name:

1. **Dhyāna is a state, not a filter.** Switching to it removes surfaces (feeds, markets strip, badges) rather than merely hiding ads. A mode that still shows a promoted slot has broken the name.
2. **It is the default on first run**, and first run says what the word means in one line, in the user's language.
3. **Work and Study keep English names** on purpose: a first-time user should never need a Sanskrit glossary to browse. Dhyāna is the one term worth learning because it is the one claim that has to hold.
4. **The claim is falsifiable.** If a future feature needs attention capture to work — autoplay, engagement ranking, notification badges, a promoted result — it is not allowed in Dhyāna mode, whatever revenue it brings.
5. **Internal naming follows the product.** The UI pill reads `Dhyāna` with a tooltip giving the term and its meaning; code identifiers and CSS classes use `dhyana`, so no stale "zen" leaks into the shell, logs or docs.
