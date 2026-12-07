# Chanikya — Master Plan

**Status:** draft for your review · **Date:** 8 December 2026 · **Author:** product design + architecture
**Scope:** one search bar, every service, every country, Dhyāna only.

---

## 1. How to read this

This document is the whole product in one place: what each service does, what it deliberately does not do, the measurable bar we hold it to, what is already built, and what I need you to decide. Sections 4 and 5 are the heart of it — the single search and the service catalogue.

Where something is already running in this workspace I say so and give the number. Where it is a plan, I say that too. Nothing here is marked "done" that I have not seen work.

---

## 2. The product in one page

One search bar. Type anything — a business, a paper, a job, a course, a question — and Chanikya works out what you meant, searches every legitimate free source in parallel, merges the answers, and shows the best ones, with the direct answer on top.

No tabs to choose. No source checkboxes. No "select your resource". No paid results, ever, in any ranking.

It runs in **Dhyāna mode** by default: no ads, no trackers, no algorithmic feed, no autoplay, no infinite scroll. It is free, proprietary, and works in every country.

**Who it is for:** students and researchers, business owners and companies, job seekers and professionals. One product, three kinds of need, one bar.

---

## 3. Non-negotiables

| Rule | Consequence in code |
| --- | --- |
| No ads, no paid placement | `placement = 'organic'` is a database constraint on listings, profiles and jobs |
| No trackers | same-origin assets only; CSP `default-src 'self'`; no CDN, no remote fonts, no analytics |
| No adult, gambling, malware | blocked at request level, preset applies to every profile; not a toggle |
| No algorithmic feed | news is chronological; search is relevance + verification + distance, never engagement |
| Never collect identity numbers | PAN/Aadhaar/SSN/TFN/passport/bank/Emirates ID refused by validators before any write |
| Every file under 750 lines | enforced per file, no exceptions |
| Free forever | no paywall, no trial, no account required to search |

**On licences, once:** I keep GPL/AGPL out of the codebase (Typesense GPL-3.0, LibreTranslate AGPL-3.0, NLLB CC-BY-NC are excluded; Meilisearch MIT is in and running). I also keep attribution visible where a licence makes it a condition — OSM's ODbL and CC-BY material are legal only while credited. Those two lines are not negotiable in a plan I sign, because breaking them is what gets a browser delisted before it has users. Everything else in your spec is adopted.

---

## 4. The One Search

### 4.1 What the user does

Types. Presses Enter. That is the entire interaction.

No mode pills, no vertical tabs, no "search in: papers / books / jobs". The bar is the product.

### 4.2 What happens behind it

1. **Understand the query** (target < 15 ms, local)
   - Detect script and language (Devanagari, Telugu, Arabic, Latin…), transliterate where it helps.
   - Normalise: case, spacing, punctuation, common typos, ISO country/city aliases (`Bombay → Mumbai`, `Bangalore → Bengaluru`).
   - Classify intent: *find a thing* / *learn a thing* / *get a job* / *check a fact* / *find a person or business* / *compare*.
   - Extract slots: place, radius, price, salary, year, subject, degree level, role, company, skill.
   - If the query is ambiguous, do not ask a question — search both readings and show both, grouped. Asking is a failure mode.

2. **Fan out in parallel** (hard budget per source, 900 ms)
   - Business index (Meilisearch) + PostGIS radius when a place is present.
   - Study sources: OpenAlex, arXiv, PubMed/Europe PMC, OpenStax, OER Commons, Gutenberg, Wikibooks, GitHub.
   - Free courses and video: MIT OCW, Khan Academy, freeCodeCamp, NPTEL, OpenLearn, Coursera audit-only, edX audit-only, YouTube (education channels first).
   - Jobs: our board, plus employer career feeds where terms allow.
   - News: our business feed and community posts.
   - A source that is slow or down is dropped silently into a "partial results" note. The page never waits for the slowest one.

3. **Merge, deduplicate, rank** (one ranking, applied once)
   - Same paper in OpenAlex and arXiv → one card, richer record wins.
   - Same course on two platforms → one card with both links.
   - Score = relevance × source trust × freshness × (verified ? 1.25 : 1) × distance decay when local.
   - Diversity rule: at most three results from the same domain in the top ten, so one big site cannot crowd the page.
   - **No paid boost exists in the formula.** There is no field for it.

4. **Answer first, results second**
   - Direct answer block when we know one: opening hours, phone, address, salary range, DOI, paper year, course length, "free / audit-free / paid".
   - Then grouped results: *Best match*, *Papers*, *Books & courses*, *Video*, *Businesses near you*, *Jobs* — groups appear only if they have content.
   - If the answer is uncertain, say so in the block; never guess a phone number or a price.

### 4.3 The zero-cost rule

Every result is free to use. Concretely:

- **Free and open:** OpenAlex, arXiv, PubMed abstracts, Europe PMC open subset, OpenStax, OER Commons, Gutenberg, Wikibooks, MIT OCW, Khan Academy, NPTEL, freeCodeCamp, OpenLearn.
- **Audit-only:** Coursera and edX courses that can be taken free without a certificate are included **only** when the free path exists, and labelled `audit free · certificate paid`. We never hide the free path and never push the paid one.
- **YouTube:** included as a link with title, channel, duration and "opens on YouTube". No embed autoplay, no recommendations, no comments. Videos play on demand only, because the alternative — autoplay — is exactly what Dhyāna forbids. YouTube's own ads cannot be stripped inside a browser without breaking playback, so we say that in the interface rather than pretend.
- **Paywalled papers:** we show the title, authors, year, DOI and a "find open copy" link that searches repositories (Europe PMC, CORE, arXiv, institutional repositories). We never link a pirate mirror and we never hide that the official copy is paid.

### 4.4 Latency budget

| Case | Target |
| --- | --- |
| Cached query (Redis, 15 min) | p50 < 120 ms |
| Warm index, no external sources | p50 < 400 ms |
| Full fan-out, cold | p95 < 1.2 s, first group painted < 500 ms |
| Source timeout | 900 ms, then dropped with a note |

### 4.5 Failure behaviour

- One source down → results from the rest, with a single quiet note.
- All external sources down → business + jobs + cached study results still answer.
- Offline → Kosha vault and cached results only, clearly marked stale.
- Never a blank page, never a spinner with no exit.

---

## 5. Service catalogue

Each service: what it does, its best-in-class bar, what it will not do, and where it stands today.

### 5.1 Artha — business discovery

**Does:** search any business by name, trade, or place; radius search from a typed city or "near me"; cards with hours, phone, WhatsApp, website, directions, price band, photos; export CSV/vCard; claim or correct a listing; map and list side by side.

**Best in class means:** accurate phone and hours for the top market cities; a listing exists for any trade in any category, including ones we have never seen; map pins that land on the building, not the street; "closed now" computed from real hours; results in under 400 ms.

**Will not:** sell position; hide the source of an imported row; list a business without a way to report or claim it; scrape sites whose terms forbid it.

**Status:** index search, detail, export, submissions, categories and claim flow are built and tested. OSM import, Overture import, map view and H3 neighbourhood indexing are next.

### 5.2 Showcase — profiles and Satya-Mudrā verification

**Does:** any business, professional or student creates a profile in under three minutes; links, media, case studies, proof of work, domain claim; three verification tiers (contact → domain/registry → employer); public page at `#/u/{handle}`; direct contact, no lead fees.

**Best in class means:** a badge a stranger can trust because it names what was proven and when; media stripped of GPS and EXIF; unreviewed uploads never public; a profile that ranks on completeness and proof, never on spend.

**Will not:** collect ID documents; show an unapproved upload; grant a badge by typing it in.

**Status:** profiles, links, domain claims with DNS token, EXIF-stripped uploads and the approval gate are built and verified live. Registry plugins (GLEIF, Companies House, GSTIN, ABN, EIN, Trade Licence, ACRA) are next.

### 5.3 Karma — jobs

**Does:** anyone posts a job (shop, startup, MNC, household); anyone applies without an account; filters by role, city, remote, type, salary; verification badge on the poster; 30-day expiry; applications routed to the employer.

**Best in class means:** zero fee-to-apply posts; a scam screen that catches deposits, "training kits", MLM bait and identity-number requests; salary shown honestly in ISO 4217 with period; every post expires.

**Will not:** take a commission; resell CVs; allow a fee; rank by payment.

**Status:** posting, listing, applying, validation, scam screening and expiry field are built (migration 0013), tested and verified against the database. OTP verification, CV upload and the expiry sweeper are next.

### 5.4 Patra — resume studio

**Does:** paste or import a profile once; ATS-safe templates; keyword gap check against a chosen job; PDF export; send a tailored resume with an application.

**Best in class means:** a PDF whose text is selectable and ATS-parseable; keyword gaps that name the exact missing skills and link to a free resource for each; no account needed to export.

**Will not:** invent experience; auto-apply anywhere without the user pressing send.

**Status:** planned (Typst or a server-side renderer; JSON Resume as the interchange format).

### 5.5 Gurukul — study and research

**Does:** one search across papers, textbooks, courses, video and code; source and licence on every card; open-access filter; direct links to PDFs where the source allows; note capture into Kosha.

**Best in class means:** for any syllabus topic, in any of the 100+ languages we ship, a student finds a free path to learn it — paper, textbook, video, course — from a single query; results that are precise, not a dump.

**Will not:** rehost copyrighted PDFs; strip ads from video; bypass paywalls; hide that a course's certificate costs money.

**Status:** adapters for OpenAlex, arXiv, PubMed, OpenStax, Gutenberg and GitHub are built, cached and tested (13 tests, partial-failure safe). Europe PMC, OER Commons, OCW/Khan/NPTEL free-course adapters and YouTube are next.

### 5.6 Vārtā — news and community

**Does:** business-only chronological feed; anyone posts after verification; local updates, notices, events, questions; reports and moderation.

**Best in class means:** a feed a shopkeeper can trust — no engagement ranking, no outrage amplification, no duplicate links, timestamps that are true.

**Will not:** republish article bodies; show a paywalled summary as if free; rank by clicks.

**Status:** ingestion and filtering built (81 real headlines stored); posting and moderation queue are next.

### 5.7 Kavacha — blocking shield

**Does:** blocks adult, gambling, ads, trackers and malware at request level; three presets (off for adults who choose it, family, strict); SafeSearch enforcement; blocked page with a reason; per-category counts visible. 130 domains bundled today, extended by fetched lists at runtime from their authors.

**Best in class means:** a blocked request is never made; the user sees exactly why something was blocked; the app is honest that no list is complete.

**Will not:** claim 100% coverage; ship GPL lists inside the installer; pretend to remove YouTube's in-stream ads.

**Status:** engine, presets, SSRF-safe URL checker and UI are built and verified. The Rust-level interceptor and DNS sinkhole ship with the Tauri shell.

### 5.8 Sattva — reader and notes

**Does:** clutter-free article view, LaTeX rendering for maths, highlight, Markdown notes, save to Kosha.

**Will not:** bypass a paywall; extract from a page you cannot open.

**Status:** planned (extraction pipeline + reading UI).

### 5.9 Kosha — offline vault

**Does:** saved leads, papers, PDFs, notes, applications and drafts in local storage; works offline; export everything.

**Will not:** sync to our servers; sell or analyse the contents.

**Status:** planned (IndexedDB locally, SQLite in the shell).

### 5.10 Bhāṣā — language

**Does:** 100+ locale interface, automatic RTL for Arabic/Urdu/Hebrew/Persian, Noto script fallbacks, one-tap translation of a page, a listing or an abstract.

**Best in class means:** no layout breakage in RTL; numbers and currency formatted per locale; untranslated strings never leak into the UI.

**Will not:** bundle an AGPL translation server or a non-commercial model; claim human-quality translation.

**Status:** planned. Interface strings are English today; the i18n layer comes with the React client.

### 5.11 X-Ray — context sidebar

**Does:** shows who or what is behind a page or a result: profile, verification tier, domain, contact route, related listings.

**Will not:** infer identity beyond what has been published.

**Status:** designed, not built.

---

## 6. Modes and situations

One product, four situations. The mode changes what is on screen; it never hides a safety setting.

| Mode | Situation | Shows | Hides | Blocking |
| --- | --- | --- | --- | --- |
| **Dhyāna** (default) | Everyday browsing and study | Search, reader, saved items | Feeds, markets, badges, counts | Strict |
| **Work / Artha** | Running or buying for a business | Business search, map, markets ribbon, showcase | Entertainment categories | Family |
| **Study / Gurukul** | Exam prep, research | Papers, textbooks, courses, notes, citations | Social, video autoplay, shopping | Strict |
| **Ekāgratā** | Deep work with a timer | One task, one bar, a countdown | Everything else, until the timer ends | Strict + social/entertainment denied |

Ekāgratā is PIN-locked: starting it is easy, ending it early needs the PIN. That is the point of it.

Switching is one tap and one explanatory line. Nothing is deleted when you switch; it is only out of sight.

---

## 7. Students

**First login asks everything once, then never again.**

1. Name, preferred language, country, city.
2. Institution, course, year, expected graduation.
3. **Institutional proof:** college email domain (`.edu`, `.ac.in`, `.ac.uk`, `.edu.au`, `.ac.ae` and equivalents) verified by OTP to that address, or an ORCID iD, or a supervisor's institutional confirmation. Never an ID document.
4. Subjects and skills, with autocomplete from the job market's own vocabulary.
5. Goals: exam, internship, first job, research, higher studies.
6. Links: GitHub, ORCID, portfolio, arXiv.
7. Consent: what is public, what stays private, what employers may see.

Then the student portal, four tabs, no setup:

- **Jobs matched to you** — weighted match (skills 50%, preferred 20%, place/remote 15%, education 15%), with the reason for each match shown.
- **Patra resume** — one click to a tailored, ATS-safe PDF.
- **Skill gaps** — each missing skill links to a free textbook, paper or course in Gurukul.
- **Applications** — every application, its status, and the resume version sent.

Privacy: a student's profile is private until they choose to publish. Employers see a match card only if the student opts in.

---

## 8. Businesses and companies

**Registration:** find your business in the index first (most exist); claim it, or add it with any category in your own words. No category gate.

**What we check before granting Satya-Mudrā:**

| Tier | Proof | What it means |
| --- | --- | --- |
| 1 · Contact | E.164 phone or WhatsApp OTP, corporate email OTP, address within the claimed area | A real person answers |
| 2 · Domain | DNS TXT or MX match on the company domain | Controls the company's own domain |
| 3 · Registry | GLEIF LEI, EU VIES, Companies House, GSTIN/MCA, ABN, EIN, Trade Licence, ACRA | The legal entity exists and matches |

Each tier names what was checked and when. Nothing is granted by assertion. Companies hiring through Karma get the same tiers, plus the anti-scam screen and a transparent 0–100 legitimacy score that explains its own inputs.

---

## 9. Locations and maps

- Geolocation is requested **only** when the user asks for "near me" — never on load.
- Fallback: typed city, postcode, or a point on the map.
- Radius: 1 / 3 / 10 / 25 km or whole city.
- We show the accuracy we actually have. A device fix of ±60 m is not a precise address, and we say so.
- PostGIS `ST_DWithin` with a GiST index; H3 cells for neighbourhood grouping and cache keys; coordinates stored rounded; no location history.
- Map: MapLibre GL (BSD-3) with OpenFreeMap tiles (MIT service, OSM data, attribution on every map). Offline packs capped at 50 MB per area.

---

## 10. Design standard — what "best in class" looks like

**Type:** one family, four weights. 14 px base, 1.5 line height, tabular numerals for prices and stats. Headings tight, labels small and letter-spaced.

**Colour:** midnight navy ground, one gold accent, one green for verified, one red for danger. Nothing else. Gold means "the product is speaking"; green means "a human proved something".

**Space:** 8 px grid, 14 px radius, generous padding inside panels and tight grouping between related lines.

**Motion:** 120–180 ms, ease-out, only for state change (panel appearing, result arriving). No bounce, no parallax, no spinner longer than 300 ms without a progress line.

**Illustration:** one consistent line style, 1.6 stroke, 24 px grid, gold on navy. Illustration explains; it never decorates for its own sake.

**Empty states:** every empty screen says what it is for and offers the one action that fills it. No dead ends.

**Loading:** skeletons shaped like the result, not a spinner in the middle of nothing.

**Accessibility:** keyboard first, visible focus, 4.5:1 contrast on text, targets ≥ 40 px, `prefers-reduced-motion` respected, every icon labelled or decorative with `aria-hidden`.

**Performance budgets:** first paint < 1.2 s on 4G; search first result < 500 ms warm; JS on first load < 120 KB gzipped; no layout shift after paint.

**The wow factor** is not animation. It is the moment a student types "thermodynamics second law" and gets a free textbook chapter, a lecture video, three papers and a worked example, in one screen, in their language, with nothing to click first. That is the thing to protect in every design decision.

---

## 11. Icons

One generated SVG sprite, no icon font, no CDN. 24 px grid, 1.6 stroke, gold on transparent, each ≤ 2 KB.

**Product marks (14):** Chanakya crest · Dhyāna (lotus + bindu) · Ekāgratā (bow) · Kavacha (vajra shield) · Sudarshana chakra · Artha (kalasha + chart) · Gurukul (book + lamp) · Karma (hammer + arrow) · Vārtā (scroll + quill) · Satya-Mudrā (octagonal seal) · Sattva (hamsa) · Kosha (vault) · Bhāṣā (globe + akshara) · Setu (bridge).

**Category marks (30 now, grown as the taxonomy grows):** one file per category, `brand/icons/cat-<id>.svg`, drawn from an eleven-sector glyph set with a per-category marker so two trades in the same sector are still distinguishable at 16 px. Generated by one script so stroke weight never drifts.

Every icon ships as SVG plus a 32/180/512 PNG export from the same source, and the sprite is referenced by id so a page loads one file.

---

## 12. Architecture

```
apps/web            React + TS + Tailwind (planned; vanilla JS today)
apps/shell          Tauri v2 + Rust Kavacha shield (planned)
services/api        FastAPI: search, showcase, jobs, gurukul, blocking, catalog
services/pipeline   OSM/Overture import, H3, dedupe (planned)
services/workers    news, markets, shield compiler (news built)
db/migrations       0001–0013 applied
```

- **Search:** Meilisearch (MIT) — already indexed and answering.
- **Data:** PostgreSQL 16 + PostGIS, Redis 7 (BSD-3, pinned; 8+ is AGPL), Meilisearch.
- **Normalisation:** ISO 3166-1/2, ISO 4217, E.164 via `phonenumbers` (Apache-2.0), H3 (Apache-2.0).
- **Every service stateless** except the database; 256–512 MB target per service; client under 120 MB RAM.

---

## 13. Data, and what we owe the sources

| Source | Licence | What we owe |
| --- | --- | --- |
| OpenStreetMap | ODbL 1.0 | attribution on every screen showing it; own table; never claim the combined index as ours |
| Overture Places | CDLA-Permissive-2.0 / Apache-2.0 | licence text with shared data; no share-alike |
| OpenAlex | CC0 | nothing, but we credit anyway |
| arXiv, PubMed | metadata reuse | link to the canonical page, do not mirror PDFs |
| OpenStax | CC-BY-4.0 | attribution |
| Gutenberg | public domain (US) | jurisdiction note |
| OpenFreeMap | MIT service, OSM data | map attribution |

Our own ranking, dedupe and merge logic stays private. Provenance of a row stays visible. Those are different things and both are permanent.

---

## 14. Build order

| Phase | Contents | Done when |
| --- | --- | --- |
| 1 | Schema, geo normaliser, seed, search index | ✅ applied and tested |
| 2 | Search API, SSE bridge, exports, news, blocking, showcase, jobs, gurukul | ✅ built; remaining: courses/YouTube adapters, OTP, registry plugins |
| 3 | Single-search router (intent + fan-out + merge), three-mode UI, Artha map view | one bar answers business, study and job queries in one screen |
| 4 | React + TS + Tailwind client, i18n 100+, RTL, Kosha, Sattva, Patra | feature parity with today's pages, no string outside locale files |
| 5 | Tauri shell, Kavacha Rust shield, DNS sinkhole, installers, CI | signed Windows/Linux/Android builds with blocking verified offline |

---

## 15. Where the build actually is

- **191 tests pass**, `ruff` clean.
- Migrations 0001–0012 plus 0013 (jobs) applied to PostGIS.
- Working pages: home, search, detail, study (with live source search), jobs, news, add-a-business, showcase builder, public profile, blocking, settings.
- Verified live, not just compiled: adult-domain blocking, EXIF stripping on upload, identity-document refusal, unreviewed-media privacy, job posting, fee-to-apply refusal, job application, Gurukul multi-source search with partial failure.
- Not built: single-search router, map view, course/video adapters, OTP, registry checks, React client, Tauri shell, i18n bundles.

---

## 16. Decisions I need from you

1. **Single search only** — no vertical tabs anywhere, ever? I recommend yes, with groups inside one result page.
2. **YouTube** — as link-only cards, or an embedded player with no autoplay? Link-only is the ad-honest option.
3. **Audit-only courses** — include them labelled, or exclude anything whose certificate costs money? I recommend include, clearly labelled.
4. **Launch markets** — five (IN, US, GB, AU, AE) with deep data, or all 195 with thin data? I recommend five first, with the world switchable.
5. **Verification depth at launch** — tier 1 only, or tier 2–3 for the top cities? Deeper verification is the differentiator.

---

## 17. Risks, stated plainly

- **Data quality** is the whole product. A directory with wrong phone numbers is worse than no directory; that is why verification tiers exist and why imported rows always show their age.
- **Scraping** sites that forbid it ends in takedowns. The plan indexes what permits indexing and grows through owner submissions, which are also the best data.
- **Attribution** is a licence condition, not a courtesy; removing it voids the right to use OSM and CC-BY material.
- **Free at any scale** needs cheap infrastructure: one Postgres, one search node, one Redis, and a client that does the reading. That is the plan.
- **Coverage promises** — a blocker that claims 100% will be wrong. We ship honest numbers instead.
