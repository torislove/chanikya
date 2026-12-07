# CHANIKYA — PURE BUSINESS BROWSER, FREE WEBSITE/STORE & BUSINESS NETWORK SPEC

## 1. Core Mandate & Guardrails
- **100% Business-Only Browser:** Zero study, student, academic PDF, textbook, resume, 3D cosmos, or simulated stock ticker modules. Every search, profile, storefront, social post, community group, and job listing serves **real B2B and B2C businesses** worldwide (ISO 3166-1).
- **UI & Branding:** Pure **Light (White)** and **Dark (Black)** themes only, styled with the **transparent Chanikya SVG emblem** (`brand/chanikya-emblem.svg`) and its official **Navy (`#0E2654`) & Gold (`#DFB64B`)** colors, written in crystal-clear **plain real-world English**.
- **IP & Licensing:** All custom code is **Proprietary — All Rights Reserved**. Third-party packages must be permissive (`MIT`, `Apache-2.0`, `BSD`, `ISC`, `OFL-1.1`); zero `GPL`/`LGPL`/`AGPL`.
- **Hard Privacy Refusal Guard:** Never collect, accept, or store personal government IDs (PAN, Aadhaar, SSN, TFN, Emirates ID, passport, driving licence) or bank/card details.
- **Zero Paid Placement:** Search and directory rankings are strictly organic (`placement = 'organic'`) — ordered by location proximity, verification level, completeness, and freshness.
- **File Budget:** Every `.py`, `.ts`, `.tsx`, `.rs` source file stays strictly `<= 750` lines.

## 2. Core Pure-Business Modules

### A. Google-Class Location-Based Business Search (`GET /api/v1/suggest`, `/api/v1/omni`, `/search`)
- Real-time autocomplete dropdown, Damerau-Levenshtein auto typo correction (*"Showing results for ... · Search instead for ..."*), 1-click **Near Me** GPS proximity, PostGIS + Meilisearch hybrid index, MapLibre vector map, Website X-Ray verification sidebar, and 1-click CSV / vCard lead export.

### B. Complete Business Profile & Mandatory Genuineness Declaration (`0014_business_network.sql`)
- Full commercial profile: trade & legal name, business type (`manufacturer`, `wholesaler_b2b`, `retail_b2c`, `service_provider`, `exporter_importer`, `contractor`), year established, team size, full location (country, city, suburb, postcode, lat/lon), operating hours, payment methods, E.164 Phone/WhatsApp/Email, and public registry IDs (`GSTIN`, `Companies House`, `ABN`, `EIN`, `UAE Trade License`, `GLEIF LEI`).
- **Mandatory Genuineness Declaration (`genuineness_accepted_at`):** No business profile, storefront, or social post can publish without explicitly accepting the legally binding Genuineness Pledge certifying active business status, honest contact/pricing details, and zero fraud.

### C. Free Instant Hosted Business Website, Online Storefront & External Embed (`/#/b/:slug`, `GET /embed/:slug.js`)
- Every business automatically gets a fast, hosted **Business Website + Online Storefront** (`/#/b/{slug}`):
  - Product & service catalog (`store_items`: title, description, price, ISO 4217 currency, MOQ, stock status, category, WebP photo).
  - Direct **Order / Request Quote** buttons routing straight to WhatsApp, Call, Email, or direct in-app B2B/B2C inquiry form (zero commission).
  - Embedded verified business updates & community group badges.
- **External Website Bridge (`GET /embed/{slug}.js`):** Businesses that already own an external website get a copy-pasteable embed snippet connecting their Chanikya Online Store, Business Social Updates, and Community Group directly on their own site.

### D. Business-Only Social Network & B2B / B2C Feed (`business_posts`, `/#/feed`)
- Strictly genuine businesses can publish commercial updates — zero personal politics or distraction clutter.
- 3 structured post types:
  1. `company_news` — Company news, milestones, new branches, certifications.
  2. `b2b_trade` — Wholesale stock, distributor needs, bulk offers, RFQs (Requests for Quotes).
  3. `b2c_offer` — Local customer deals, new product arrivals, service availability by city.
- Direct action buttons on every post: **WhatsApp**, **Request Quote**, **Visit Website / Store**, **Save**, **Share**.

### E. Business Community Groups (`business_groups`, `/#/groups`)
- Location + Industry groups (e.g., *Bengaluru Healthcare & Clinics Network*, *Pune CNC & Manufacturing Guild*, *Dubai Logistics & Import-Export*).
- Verified member directory, group B2B sourcing / RFQ threads, and local trade announcements.

### F. Direct Business Hiring & Jobs (`/#/jobs`)
- Fee-free business job postings across Local & Skilled Trades, Tech & Pro, and Entry-Level roles with direct employer applications and automatic candidate-fee scam screening.

### G. Business-Only AI & Training Pipeline (`services/api/src/api/buddhi.py`, `services/ai-worker/training/`)
- Grounded exclusively on live location-based business records, storefront catalogs, B2B/B2C posts, community groups, and business jobs — with automated Postgres `--from-db` JSONL training export.
