# PAIN-FIRST PLAN — What Business Owners and Micro-Businesses Are Actually Suffering

Status: Phase 0 (documents only). No application code until Phase 1 is confirmed.
Companion documents: `PROJECT_BRIEF.md` (mission, UX, stack) and `ARCHITECTURE.md` (tech decisions, legal shield, phases).

**Part II (§13–22) extends this plan** with owner-submitted businesses and proofs, photos, working professionals and freelancers, every-category coverage, automation, and speed/accuracy budgets.

---

## 0. How to read this

Every feature in this project must trace back to a named pain below. If a feature cannot name whose suffering it removes, it does not get built. The plan is ordered by **severity × frequency**, not by how fun a feature is to write.

Numbers marked **(est.)** are field estimates to validate against real data in Phase 1–2, not measurements.

---

## 1. The one-sentence thesis

Every small business is already discoverable — to the people who already know it. The failure is that it is not discoverable, verifiable, or contactable to anyone else without paying an ad tax or handing its customers to a lead broker.

---

## 2. What "suffering" actually looks like

The same broken loop, seen from both sides:

**The owner side (the vendor).** A 1–5 person business has no marketing department. It has one phone, one WhatsApp number, one Google listing it did not write, and often a listing on three or four directories it never signed up for. It cannot correct a wrong number, cannot see who is looking for it, and cannot afford the ad auction that decides whether it exists.

**The buyer side (the customer or procurement person).** They search, get four sponsored results and two aggregators, call three numbers, reach one answering machine, discover the shop closed two years ago, get routed to a call centre that sells the lead onward, and start again.

**The cost.** The owner loses customers it never knew walked past. The buyer loses hours per week. Both lose trust in search itself. Every bad card is a customer who was one working phone number away from a sale.

---

## 3. The pains (P1–P12; P13–P16 are added in Part II §13)

| ID | Pain | Who feels it hardest | Severity |
|----|------|----------------------|----------|
| P1 | Invisible unless you pay for ads | Micro-vendor, local service | Critical |
| P2 | Lead-broker tax on their own customers | Local service, contractor | Critical |
| P3 | Dead, wrong and duplicated contact data | Buyer, owner | Critical |
| P4 | "Is this company real?" trust gap | B2B buyer, procurement | High |
| P5 | Registry checks split across countries | Exporter, procurement | High |
| P6 | Geography confusion (area/city/postcode) | Local buyer, owner | High |
| P7 | Manual prospecting grind | Sales/BD, freelancer | High |
| P8 | WhatsApp and phone used as an unmanaged CRM | Owner-operator | Medium–High |
| P9 | Hours, language and script mismatch | Buyer, owner | Medium |
| P10 | Noise instead of market signal | Owner, analyst, trader | Medium |
| P11 | The owner cannot correct their own listing | Every owner | Critical |
| P12 | Subscription sprawl in a business with no budget | Micro-business | Medium |

---

### P1 — Invisible unless you pay
**Suffering:** A good dentist, fabricator, or packaging supplier with 30 years of work and no website is out-ranked by a mediocre competitor with an ad budget. The first three screenfuls of a search are ads and aggregators, not businesses.
**Today's workaround:** Buy ads, pay a "local SEO" agency, or accept invisibility.
**Why it fails:** The auction rewards whoever can afford to bid, not whoever does the work. Small operators cannot win a bid war against aggregators.
**What we do:** A free structured index where the ranking signal is relevance, category, proximity and data quality — never spend.
**Delivered in:** Phase 1 (index), Phase 2 (search + cards), Phase 4 (UI).
**Proof metric:** Share of top-10 results for a category+area query that are direct businesses, not directories or ads. Target ≥ 90%, with zero paid placements.

### P2 — Lead-broker tax
**Suffering:** The owner pays per lead for customers who were already trying to call them. Worse, some aggregators list a business's number as a *tracking* number, so the owner's own inbound calls get intercepted and resold.
**Today's workaround:** Pay the aggregator, or ignore inbound calls that look like spam.
**Why it fails:** The broker owns the channel; the business only rents visibility on it.
**What we do:** Every card carries the direct, verified contact channel first, labelled `Direct Verified` / `Proxy` / `Unverified`, and the source of the number. Proxy and tracked numbers are visibly flagged, never disguised as direct.
**Delivered in:** Phase 1 (contact schema + trust tag), Phase 2 (cards), Phase 4 (card UI).
**Proof metric:** % of served cards where the primary number is labelled `Direct Verified`. Target ≥ 60% in the top 20 metros by end of Phase 2, rising with claim adoption.

### P3 — Dead, wrong and duplicated contact data
**Suffering:** The buyer calls three numbers; one is disconnected, one belongs to a different shop down the road, one is a duplicate of the same business listed under two spellings. This is the single biggest time sink in the whole flow.
**Today's workaround:** Cross-reference Google, Justdial/Yelp, and the business's Facebook page, then guess.
**Why it fails:** Each source decays at a different rate and nobody merges them, so the buyer does the reconciliation by hand.
**What we do:** Merge sources into one entity, decay old data visibly (`Updated 3 days ago` vs `Stale: 2 years`), and never show a phone number without a freshness date. Live refresh for zones where the index is stale.
**Delivered in:** Phase 1 (dedup + freshness fields), Phase 2 (badges + SSE refresh).
**Proof metric:** % of served cards with at least one reachable channel (≥ 85% target) and % with freshness under 90 days (≥ 70% target). Dedup false-merge rate under 1% on a 1,000-entity audit.

### P4 — "Is this company real?" trust gap
**Suffering:** A buyer about to place a ₹2 lakh or $5,000 order cannot tell a registered manufacturer from a shell with a Gmail address and a stock photo. Scams and dead shells cost small buyers real money.
**Today's workaround:** Ask for a GST certificate over WhatsApp, check the website's About page, search the company name manually.
**Why it fails:** It is manual, slow, and the paperwork can be forged in a screenshot.
**What we do:** Registry status shown on the card and in the X-Ray sidebar (GSTIN, EIN/state, Companies House, ABN, UAE trade licence), with the source and checked date. We present registry facts and link to the authority — we do not certify anyone.
**Delivered in:** Phase 1 (registry_refs + provenance), Phase 2 (status badge), Phase 5 (X-Ray panel).
**Proof metric:** % of B2B-mode cards with at least one registry reference and its check date. Target ≥ 50% of B2B results.

### P5 — Registry checks split across countries
**Suffering:** An exporter selling into three of our markets must learn three registry systems, three number formats, and three status vocabularies to vet one partner.
**Today's workaround:** Bookmarks, spreadsheets, and a lot of clicking.
**Why it fails:** Each country's registry speaks its own schema; nothing normalizes Active / Dissolved / Strike-off / Free Zone into one vocabulary.
**What we do:** One normalized registry vocabulary behind country-specific fields, with per-country validators (GSTIN format, EIN, Companies House number, ABN checksum, licence jurisdiction).
**Delivered in:** Phase 1 (`packages/shared-schemas`).
**Proof metric:** Registry references normalized into one status enum across the launch markets; any other country shows "no validator yet" rather than guessing. Validator test coverage on each supported format.

### P6 — Geography confusion
**Suffering:** "Koramangala" returns Whitefield results. A UK postcode search returns a shop 40 miles away. A Dubai search misses the business because it is listed by tower name, not street. Buyers travel further, owners lose nearby customers.
**Today's workaround:** Manually widen or narrow the search, then eyeball the map.
**Why it fails:** Free-text addresses are inconsistent, and "city" means different things in Bengaluru, London, Sydney and Sharjah.
**What we do:** Strict geographic validation — country, admin area, city, suburb, postcode, and a point — with bounding-box filters, area-in-city normalization, and an explicit list of rejected out-of-metro leaks.
**Delivered in:** Phase 1 (PostGIS + normalizer), Phase 2 (filtered search), Phase 4 (map sync).
**Proof metric:** Out-of-area result rate under 2% on a labeled query set per market.

### P7 — Manual prospecting grind
**Suffering:** A small sales team builds lead lists by copying from directories into a spreadsheet, then into a CRM, then re-checking half of it because the numbers are stale. A freelancer does this unpaid every week.
**Today's workaround:** Manual copy-paste, paid lead databases, hours of filtering.
**Why it fails:** Lead databases are expensive and stale; manual lists rot in days.
**What we do:** Structured cards with one-click save, CSV and vCard export, saved lists and filtered views, all free with fair rate limits.
**Delivered in:** Phase 2 (export + lists).
**Proof metric:** Time from query to a usable 50-row list under 2 minutes; export success rate.

### P8 — WhatsApp and phone as an unmanaged CRM
**Suffering:** Every owner runs their business from a phone: 200 unread WhatsApp threads, no record of who asked what, quotes lost in scrollback.
**Today's workaround:** Stars, pinned chats, a notebook.
**Why it fails:** The channel is a chat app, not a record.
**What we do:** We do not become their CRM. We make the business findable and contactable with one click, and we keep the saved list and the context (category, area, contact channel) so the outreach starts from structured data instead of a screenshot.
**Delivered in:** Phase 4 (saved lists), Phase 5 (X-Ray context).
**Proof metric:** Saved-list retention; repeat visits to saved lists. Not message volume.

### P9 — Hours, language and script mismatch
**Suffering:** The buyer arrives at 2pm on a public holiday to a closed shutter. A UAE buyer searches in Arabic and gets nothing. A Bengaluru buyer types "dentist indiranagar" with three spellings and gets zero results.
**Today's workaround:** Call first, or guess.
**Why it fails:** Search is exact-match and English-only; hours are copied from a source that never updates them.
**What we do:** Typo-tolerant search including Hinglish and transliterated spellings, bilingual English/Arabic indexing for UAE, holiday-aware hours, and an explicit "hours last verified" date.
**Delivered in:** Phase 1 (index fields + Arabic normalization), Phase 2 (search), Phase 4 (UI).
**Proof metric:** Query success rate on a typo/transliteration test set; % of hours with a verification date.

### P10 — Noise instead of market signal
**Suffering:** The owner wants three numbers — is my sector growing, what is the rupee doing against the dirham, are rates moving — and gets clickbait, autoplay video, and a paywall.
**Today's workaround:** Four sites, an ad blocker, and a spreadsheet.
**Why it fails:** Consumer news products optimize for engagement, not for decisions.
**What we do:** A cached indices/FX strip with delayed-data labelling, an RSS-only business feed tagged by country and sector, and a local pulse computed from our own index — clearly labelled as our own data.
**Delivered in:** Phase 3.
**Proof metric:** Staleness under 2 minutes during market hours; feed items with country + sector tags; zero full-article copies stored.

### P11 — The owner cannot correct their own listing
**Suffering:** The owner's number has been wrong on four sites for two years and there is no button to fix it. They pay an agency to "manage listings" and the wrong number comes back in three months.
**Today's workaround:** Email support, pay an agency, give up.
**Why it fails:** The owner has no write access to the data about their own business.
**What we do:** A free Claim & Verify flow — domain, WhatsApp, or OTP — that writes into `verified_records` with an audit trail, never overwriting `seeded_records`. Claimed data visibly beats stale seed data in ranking.
**Delivered in:** Phase 2 (claim API), Phase 4 (claim UI).
**Proof metric:** Claimed-and-verified records per city; % of claimed records whose contact data changed within 90 days.

### P12 — Subscription sprawl in a business with no budget
**Suffering:** A 3-person business pays for a directory listing, a lead database, a review tool, a listings manager and a news subscription — hundreds of dollars a month to answer questions that are all the same question: *who is out there and how do I reach them?*
**Today's workaround:** Pay, or use free tiers badly.
**Why it fails:** Each tool owns one slice of the same broken picture.
**What we do:** One free-to-use, closed-source, ad-free workspace covering discovery, contact, verification and market context, with no paid tier and no promoted results.
**Delivered in:** All phases; the licence and the free-to-use promise are the product.
**Proof metric:** A user can complete the core job (find, verify, contact, save, export) without creating a paid account anywhere.

---

## 4. Who is suffering (segment profiles)

### 4.1 The micro-vendor (1–5 people)
Reality: one phone, one WhatsApp, one Google listing. No marketing person.
Top pains: P1, P3, P11, P12.
Job to be done: *Be findable and reachable by nearby buyers, for free, without an agency.*
Fixed looks like: their correct number and hours show up when a nearby buyer searches their category.

### 4.2 The local service business (clinic, salon, contractor, repair)
Reality: competes on trust and proximity; depends on inbound calls.
Top pains: P2, P3, P6, P9.
Job to be done: *Turn a local search into a phone call, not an ad click.*
Fixed looks like: their card ranks on relevance and proximity, and the buyer's call reaches them, not a broker.

### 4.3 The SMB buyer / procurement person
Reality: spends a day vetting 10 suppliers for a ₹1–10 lakh order.
Top pains: P4, P5, P7.
Job to be done: *Find a supplier I can trust without a week of manual registry checks.*
Fixed looks like: registry status and a working contact channel on the first card.

### 4.4 The exporter / importer
Reality: deals across two or three of our markets; needs FX and counterparties.
Top pains: P5, P6, P10.
Job to be done: *Vet a foreign counterparty and know today's rate before quoting.*
Fixed looks like: one screen for registry status plus FX, with the source and timestamp.

### 4.5 The wholesaler / distributor
Reality: found through directories and word of mouth; wants qualified B2B enquiries, not consumers.
Top pains: P1, P2, P8.
Job to be done: *Be found only by buyers, with my MOQ and catalogue visible.*
Fixed looks like: B2B-mode results that separate manufacturer from trader, with catalogue info.

### 4.6 The sales / BD team at a small company
Reality: builds lists by hand every week.
Top pains: P7, P3, P12.
Job to be done: *A clean, exportable list of real, reachable companies in my territory in minutes.*
Fixed looks like: query, filter, export 50 rows, all fresh.

### 4.7 The owner-operator and the analyst
Reality: works in the browser all day; wants market context without noise.
Top pains: P10, P12.
Job to be done: *Three numbers and one headline, not a feed of outrage.*
Fixed looks like: a new tab with indices, FX, and a tagged business feed.

---

## 5. The launch-market pain matrix (worldwide by default)

The table covers the five launch markets because that is where the deepest modules exist. Any ISO country is supported with generic rules, and depth grows market by market.

| | India (IN) | United States (US) | United Kingdom (UK) | Australia (AU) | UAE (AE) |
|---|---|---|---|---|---|
| **Biggest discovery pain** | Invisible without Justdial/IndiaMART spend; Hinglish spellings | Ad-heavy local search, aggregator pages | Postcode-level precision missing | Suburb vs city ambiguity | Tower/landmark addresses, Arabic search |
| **Biggest trust pain** | GSTIN legitimacy, trader vs manufacturer | EIN/state status, shell companies | Companies House status, dissolved entities | ABN/GST status | Mainland vs Free Zone licence |
| **Contact norm** | WhatsApp first | Phone/email, strict cold-email rules | Corporate email, strict personal-data rules | Phone/SMS | WhatsApp first |
| **Legal constraint** | DPDP Act for personal contact data | CAN-SPAM, state privacy laws | UK GDPR + PECR | Privacy Act | UAE data protection law |
| **What breaks today** | Wrong number, no WhatsApp, dead listing | Hours wrong, insurance not accepted | Distance wrong, dissolved company shown active | Suburb boundaries wrong | Two licences for one brand, Arabic name not indexed |
| **Non-negotiable UX** | Landmark-friendly address, GSTIN field | ZIP/county filters, pricing tier | Corporate vs personal email separation | Suburb + postcode pairing | Bilingual EN/AR, licence jurisdiction tag |

---

## 6. Severity ordering (this is the roadmap order)

1. **P3** dead/duplicate data — without reachable data nothing else matters
2. **P11** owner cannot self-correct — the cheapest source of clean data
3. **P1** invisibility — the reason the product exists
4. **P2** broker tax — the trust differentiator against aggregators
5. **P6** geography — the most common cause of a useless result
6. **P4** trust gap — unlocks B2B
7. **P5** registry fragmentation — makes B2B usable across markets
8. **P8** contact-channel friction — reduces the buyer's last mile
9. **P7** prospecting grind — the stickiness feature
10. **P10** market noise — the daily-habit feature
11. **P9** language/hours — coverage polish with high perceived value
12. **P12** subscription sprawl — the promise, not a feature

> Part II adds **P13** (owner cannot get listed), **P14** (photos missing or borrowed), **P15** ("verified" means nothing) and **P16** (no business identity for professionals). P13 and P15 join this order directly after P3: an owner who cannot get listed and a badge with no evidence are the same failure as dead data.

---

## 7. Pain → feature → phase

| Pain | Feature | Phase |
|---|---|---|
| P3 | Dedup + freshness fields + "Stale" badge + Live Refresh Zone (SSE) | 1, 2 |
| P11 | Claim & Verify (domain/WhatsApp/OTP), seeded vs verified separation | 2, 4 |
| P1 | Free structured index, relevance ranking, zero paid placement | 1, 2 |
| P2 | Contact trust tags (`Direct Verified` / `Proxy` / `Unverified`) + source | 1, 2 |
| P6 | PostGIS bounding box, area-in-city normalization, map sync | 1, 2, 4 |
| P4 | Registry status on card + X-Ray panel, with check date | 2, 5 |
| P5 | `shared-schemas` ISO-country validators (deep for the launch five) + one status enum | 1 |
| P8 | One-click WhatsApp/Call + saved lists with context | 2, 4 |
| P7 | CSV/vCard export, saved filters, rate-limited free tier | 2 |
| P10 | Cached indices/FX strip + RSS business feed + local pulse | 3 |
| P9 | Typo-tolerant + Hinglish + Arabic indexing, hours verification date | 1, 2 |
| P12 | Free-to-use proprietary client, no paid tier, no ads, no promoted results | All |

---

## 8. Success metrics (measured from our own database)

| Metric | Target | Not this |
|---|---|---|
| Cards with ≥1 reachable channel | ≥ 85% | Page views |
| Cards fresher than 90 days | ≥ 70% | Index size |
| Dedup false-merge rate | < 1% | Number of records |
| Search latency p95 | < 150 ms | "Blazing fast" claims |
| Live Refresh: first streamed result | < 6 s | Requests served |
| Out-of-area result rate | < 2% | Query volume |
| Owner-claimed records | 2% of top-city entities in first 6 months | Signups |
| Full news articles stored | 0 | Feed item count |
| Ticker staleness in market hours | < 2 min | Uptime slides |

---

## 9. What we refuse to solve (scope guardrails)

- **Payments, checkout, delivery** — we point at the business; we do not transact.
- **Booking, CRM, invoicing** — we hand off a working contact channel.
- **Copying review text, article bodies, or any proprietary descriptions** — facts and links only.
- **Paywall circumvention, login-wall scraping, robots.txt violations.**
- **Selling leads, ranked placement, or promoted results** — no ads is the product.
- **Certifying a business as safe** — we show registry facts with dates; the decision stays with the buyer.

---

## 10. 30 / 60 / 90 days

**Days 0–14 — Phase 1 (Foundation).** Monorepo, docker-compose (PostGIS, Meilisearch, Redis), entity schema with seeded/verified separation, ISO-country normalizers (deep for the five launch markets), dedup + freshness fields, sample import of 100k records for one metro per launch market.
*Exit:* a query returns deduplicated, geo-validated, freshness-stamped records from the local database.

**Days 15–30 — Phase 2 (Search + Bridge).** FastAPI search endpoint, card payloads, SSE bridge to the live scraper, CSV/vCard export, freshness badges, claim endpoint skeleton.
*Exit:* a real search returns cards with contact trust tags; a stale zone can stream fresh results.

**Days 31–60 — Phase 3 + 4 (Signal + UI).** Indices/FX worker, RSS business feed with country/sector tagging, local pulse, then the New Tab Command Center and the split map/list view.
*Exit:* the workspace is usable daily in a normal browser tab.

**Days 61–90 — Phase 5 (Shell).** Tauri shell with multi-tab browsing, ad/tracker blocking, X-Ray sidebar, claim UI, packaging and release docs for operators.
*Exit:* a downloadable free-to-use browser that does the core job without any paid account.

---

## 11. Risks and compliance guardrails

- **Personal contact data:** personal mobile numbers and personal emails are personal data under India's DPDP Act, UK GDPR/PECR, and similar rules. Prefer corporate channels; where personal data is stored, store the minimum, keep provenance, and honor removal requests.
- **Cold outreach:** US CAN-SPAM and UK PECR constrain marketing email. We provide discoverability and export; we do not send bulk mail.
- **Source terms:** respect the terms of every source the scraper touches; never bypass login walls or paywalls.
- **Dedup errors are customer-facing:** merging two different businesses is worse than showing two records. Require a high-confidence threshold and keep the cluster explainable.
- **Stale data must never look fresh:** if we cannot verify freshness, show the source date, not a guess.
- **Market data:** label delayed data as delayed; do not imply real-time execution pricing.
- **Registry status is a fact with a date,** not a guarantee of creditworthiness.

---

## 12. Phase 1 definition of done (what confirmation unlocks)

1. `docker-compose.yml` brings up Postgres/PostGIS, Meilisearch, Redis.
2. Migrations create `seeded_records`, `verified_records`, contact channels, registry refs, provenance, and dedup clusters.
3. `packages/shared-schemas` validates each launch market's identifiers (GSTIN, EIN, Companies House, ABN/ACN, UAE licence) with tests, and accepts any ISO country elsewhere without pretending to validate it.
4. Normalizer rejects out-of-metro leaks and normalizes area↔city swaps on a labeled sample.
5. A 100k-record sample loads and a point-radius query returns deduplicated, freshness-stamped results.
6. Every source file under 750 lines; no service needing more than 512 MB RAM.

---

# PART II — ADDENDUM (2026-12-07)

## Owner-submitted businesses, proofs and images, practitioners, every category, automation, speed and accuracy

This part extends §3–§12. It does not relax the zero-copyright rules in `ARCHITECTURE.md` §2 or the "no payments / no CRM / no reviews" boundary. Where the two conflict, the stricter rule wins.

---

## 13. Users this plan now serves, and the four pains it was missing

### 13.1 Who is newly added

- **The small business owner who is in no dataset at all** — a new cloud kitchen, clinic, agency or exporter that opened after the last Overture/OSM import. They need to *get listed*, not just be found.
- **The working professional and freelancer** — the business is a person: designer, CA/CPA, structural engineer, electrician, translator, copywriter, trainer, photographer, consultant. No shopfront, no company number, no pincode-level listing, yet they are the entire business.
- **The small enterprise (1–20 people) in any category** — job shop, recycler, caterer, packaging unit, notary, testing lab, freight agent, print shop.
- **The long-tail buyer** — needs one hyper-specific category today ("5-axis CNC job work in Coimbatore", "Halal caterer in Birmingham", "battery recycler in Sharjah") and a different one tomorrow.

The original plan assumed we could only *index* businesses. This part adds the ability to *accept* them.

#### P13 — The owner cannot get listed at all
**Suffering:** A business that is not in Overture or OSM has no free self-serve way in. Its only options are a paid directory, one map profile with one category, or an Instagram page nobody searches.
**Today's workaround:** Pay a directory, wait years for a map import, or ask a friend to "review" the page.
**Why it fails:** Every one of those is a walled garden with one purpose, and B2B facts (GSTIN, MOQ, catalogue, licence jurisdiction) have nowhere to live.
**What we do:** A free, mobile-first "Add your business" flow finishable in under 3 minutes, with proofs and photos.
**Delivered in:** Phase 2 (submission API), Phase 4 (form and owner dashboard), Phase 5 (in-shell).
**Proof metric:** Median time to submit under 3 minutes; submission to live under 24 hours (under 1 hour when contact-verified).

#### P14 — Photos are missing, wrong or borrowed
**Suffering:** Buyers distrust a card with no image, and owners see a competitor's or a decade-old photo on their own listing. Photos are the fastest trust signal in local discovery and the least maintained field in open data.
**Today's workaround:** None. Or whatever an aggregator uploaded years ago.
**Why it fails:** Open datasets rarely carry current storefront photos, and nobody owns the job of updating them.
**What we do:** Owners upload their own photos with consent and a display licence; a moderation queue checks them; no hotlinking, no scraped photos, no customer faces without consent, EXIF and GPS stripped before publish.
**Delivered in:** Phase 2 (media pipeline), Phase 4 (uploader and gallery).
**Proof metric:** Share of claimed listings with at least one owner-uploaded photo — target 50% in the top 10 cities per market.

#### P15 — "Verified" means nothing
**Suffering:** Every platform shows a badge. Almost none says what was checked, by whom, when, or against which document. A buyer cannot tell "we saw a GST certificate" from "somebody uploaded a logo".
**Today's workaround:** Trust the badge, or ask for documents by hand over WhatsApp.
**Why it fails:** Badges are marketing; evidence is not stored, so it cannot be shown.
**What we do:** A verification ladder in which every level names its proof class, its checker and its date, visible to the buyer.
**Delivered in:** Phase 1 (schema), Phase 2 (verify API), Phase 4 (evidence panel).
**Proof metric:** 100% of records above `self-listed` carry a proof reference and `checked_at`; zero badges without evidence.

#### P16 — Professionals and freelancers have no business identity
**Suffering:** A freelance designer, a chartered accountant, a contract electrician or a translator works under their own name. Directories index companies; a person with no shopfront, no company number and no public address is unsearchable even though they are the whole business.
**Today's workaround:** LinkedIn, a portfolio site, word of mouth.
**Why it fails:** LinkedIn is not discovery by category plus city, and it carries no registry-style trust signal.
**What we do:** A practitioner entity type: name, service categories, service area (cities plus remote), languages, portfolio images, and optional credential facts (professional body, membership class, checked date) — never a home address.
**Delivered in:** Phase 1 (schema), Phase 2 (search), Phase 4 (profile UI).
**Proof metric:** Practitioner profiles with at least one verified credential and one reachable contact channel.

---

## 14. Segment profiles added

### 14.1 The working professional / freelancer
Reality: one person; the business is their name and skill. Needs to be found by category + city, show proof of credential, and receive enquiries without owning a website.
Top pains: P16, P1, P8, P3.
Job to be done: *Be discoverable as a credible professional in my city, without a website or an agency.*
Fixed looks like: a search for "structural engineer Pune" returns them with a credential fact and a WhatsApp link.

### 14.2 The small enterprise (1–20 people, any category)
Reality: the long tail — retailer, job shop, agency, clinic, logistics agent, exporter.
Top pains: P13, P1, P3, P5, P12.
Job to be done: *Own the listing for my own business, correct it in minutes, and appear to buyers for free.*
Fixed looks like: claim or add in under 3 minutes; corrections live the next day.

### 14.3 The every-category buyer
Reality: needs one specific category today and a general one tomorrow, in any country.
Top pains: P1, P6, P9, P3.
Job to be done: *Whatever the category, in whichever market, return a real, reachable business.*
Fixed looks like: the top 200 categories per market each return at least 10 reachable results, with freshness shown.

---

## 15. The verification ladder (every badge names its evidence)

| Level | Label shown | What was checked | Evidence stored | Who can reach it |
|---|---|---|---|---|
| 0 | `Indexed` | Nothing beyond the source dataset | Source name + fetch date | Everyone |
| 1 | `Self-listed` | Owner submitted it; not reviewed | Submission record, consent, IP/rate-limit log | Everyone |
| 2 | `Contact-verified` | The owner controls a listed channel | Channel type, OTP/domain-check result, checked date | Everyone |
| 3 | `Document-checked` | A registry document was reviewed by a human | Document class, identifier class, redacted review record, checker, date | Everyone (evidence summary only) |
| 4 | `Registry-matched` | Public registry lookup confirmed the identifier | Authority, identifier class, match result, fetched date | Everyone (facts only) |

**Rules:**
- Never render "Verified" without the level, the proof class and `checked_at`.
- Never use the words "Trusted", "Safe", "Legit", "Approved" — they imply a guarantee we cannot make.
- `Registry-matched` requires an exact identifier match against a public lookup at ≥98% precision on the labelled set; fuzzy matches stay at `Document-checked`.
- If a lookup service is down, show "not checked now" with the last known date. Never fail closed and never fail silently fresh.

### 15.1 Proof classes per market

| Market | Business proofs | Practitioner proofs | Never accepted |
|---|---|---|---|
| IN | GSTIN format + checksum (optional portal check), Udyam registration, Shop & Establishment, FSSAI for food | ICAI / ICSI / IEI membership class | PAN, Aadhaar, bank details |
| US | EIN format only (no public lookup), state registration number, NAICS self-declared | State professional or contractor licence | SSN, passport, bank details |
| UK | Companies House number and status (public API), VAT number (public check service) | RIBA / ICE / ACCA membership class | Personal addresses, personal emails without consent |
| AU | ABN and ACN (public ABN Lookup), GST flag | State trade licence (electrical, building) | Tax file numbers, bank details |
| AE | Trade licence number + jurisdiction (Mainland / Free Zone), TRN | DHA / ADDED professional licence | Emirates ID, passport, bank details |

**Hard refusal list:** never collect or store PAN, Aadhaar, SSN, tax file number, Emirates ID, passport or driving-licence numbers, bank details, customer lists, or utility bills carrying personal identifiers.

**Document handling:** never display an uploaded document image publicly. Store an evidence record instead — document class, identifier class, hash, checker, date, outcome, expiry — plus a restricted, redacted review artefact for audit, deleted after 24 months.

---

## 16. Owner self-serve onboarding (under 3 minutes, mobile-first)

| Step | What the owner does | Rule |
|---|---|---|
| 0 | Searches their name or phone | If the record exists, they claim it; otherwise they add it |
| 1 | Name, category, one-line description | Description is written by the owner, never copied |
| 2 | Map pin + address | Pin mandatory; postcode / PIN / ZIP mandatory where it exists; landmark optional |
| 3 | Phone, WhatsApp, email, website | Phone OTP mandatory; WhatsApp OTP optional; email must match the domain if a website is given |
| 4 | Chooses proofs | Any of: channel OTP, domain control, registry document, storefront photo with location |
| 5 | Uploads 1–6 photos | Rules in §17 |
| 6 | Submits | Status `in_review`; contact-verified publishes within 1 hour, otherwise a human reviews within 24 hours |

**No account needed to submit** — a magic link lets the owner manage the listing later. Anti-abuse: 3 submissions per phone per day, duplicate check against existing clusters before creation, near-identical submissions routed to a "possible duplicate" queue, an appeal path, and an ownership-dispute path.

**Ownership:** one claimant per record by default. Two claimants go to human review, evidence wins, the losing claimant is told why and can appeal. Claim transfer requires proof from the current claimant or a dispute decision.

---

## 17. Media pipeline (photos)

Upload → validate (max 6 images, 5 MB each, JPEG/PNG/WebP) → re-encode and strip EXIF/GPS → perceptual hash to catch duplicates → thumbnail ladder (400 / 800 / 1600) → moderation queue → publish from our own storage.

**Rejected:** customer faces without consent, identity documents, competitor watermarks, stock images with visible watermarks, screenshots of reviews, anything that is not the business. Own logos are fine.

**Licence:** the owner grants a non-exclusive licence to display the image. Display stops when the listing is removed or the owner withdraws it, and images are deleted within 30 days of a deletion request.

---

## 18. Automation map (what runs by itself)

| Job | Cadence | Failure behaviour | Human gate |
|---|---|---|---|
| Overture/OSM delta import | Weekly | Keep last good index, alert | Sample review |
| Freshness decay and re-rank | Nightly | Skip run, alert | None |
| Dedup pass | Ingest + nightly | Keep two records rather than a bad merge | Spikes reviewed |
| Live Refresh (scraper bridge) | User-triggered, rate-limited | Fall back to index with a freshness note | None |
| Registry lookup on claims | On claim + weekly | Show "not checked now" + last date | Reviewer |
| News ingest | 10 minutes | Serve last good items with timestamp | Low-confidence tags dropped |
| Market tickers | 60–120 seconds | Serve last good value with `as_of` | None |
| Contact validation sample | Nightly | Report only | Reviewer |
| Image moderation | On upload | Hold in queue, never auto-publish | Reviewer |
| Duplicate/abuse check | On submit | Hold for review | Reviewer |
| Coverage report per city/category | Daily | Alert on regressions | Owner of the metric |
| Owner-update reindex | On approval | Retry with backoff | None |

**Automation never sends messages on an owner's behalf**, never probes WhatsApp unofficially (presence is inferred only from an owner-declared link), and every job writes a run receipt so a failed run is visible rather than silent.

---

## 19. Speed and accuracy budgets

| Latency | Budget |
|---|---|
| Typeahead | p95 < 80 ms |
| Search results | p95 < 150 ms |
| Card payload | < 20 KB gzipped |
| New Tab (cached) | < 500 ms |
| Live Refresh first streamed result | < 6 s |

| Accuracy | Target |
|---|---|
| Cards with a reachable channel | ≥ 85% |
| Cards fresher than 90 days | ≥ 70% |
| Out-of-area results | < 2% |
| Dedup false merges | < 1% |
| Dedup false splits | < 5% |
| Business → category top-1 | ≥ 90% |
| Registry match precision | ≥ 98% |
| News country tag precision | ≥ 95% |
| News sector tag precision | ≥ 85% |
| Moderation sampling: no violations | ≥ 95% |

**Measurement:** golden sets live in the repo — 1,000 labelled queries per market, 500 labelled entities per market, 200 labelled duplicate pairs, 200 image-moderation cases. Scores are published in `docs/accuracy.md` on every release, and a phase cannot close with a regression over 2 points.

---

## 20. Every category, worldwide

One canonical category tree with per-market aliases (Hinglish, Arabic, UK/US/AU synonyms) mapped to NAICS/SIC (US), SIC (UK), ANZSIC (AU), NIC (IN) and UAE activity codes.

- Target: the top 200 categories in each launch market each return at least 10 reachable results; other countries start with generic coverage.
- Unknown categories fall back to `Other` rather than a guess.
- Category corrections from owners feed the taxonomy, but a single correction never rewrites a category for every record.

---

## 21. Additional guardrails

- **Not a law firm.** We display registry facts with a source and a date. We never certify legality, creditworthiness or licence validity, and we give no legal advice.
- **Not KYC/AML.** We verify business channel control and identifiers, not the identity of individuals.
- **No identity or financial documents, ever** (§15.1).
- **Takedown:** any business or person can request removal of their personal contact data; 72-hour target; every request logged.
- **Never label a business "fake" or "scam".** Show facts (dissolved, licence not found, not checked) and let the buyer judge.
- **Photos are owner-supplied or openly licensed.** No scraped imagery, even with attribution.

---

## 22. Revised phase gates

| Phase | Now also includes | Exit criterion added |
|---|---|---|
| 1 | Verification-ladder enums, `submissions`, `proofs`, `media`, `moderation_queue`, `audit_log` tables; 200-item golden-set scaffold | Schema accepts a submitted business with a proof and a photo, and rejects the refusal list |
| 2 | Submission API, media pipeline, verify API, moderation queue, ownership disputes | An owner can add a business with a photo, and it publishes after review |
| 3 | Automation scheduler and alerting for feeds and tickers | A failed feed or stale ticker is visible as an alert, not a blank |
| 4 | Onboarding wizard, owner dashboard, evidence panel, practitioner profiles, every-category filters | An owner completes the flow on a phone in under 3 minutes |
| 5 | In-shell "Add your business" and X-Ray evidence panel | The core job works without a paid account or a website |

**Phase 1 definition of done (extended):** the items above in §12 plus the five new tables, the verification state machine, the media pipeline skeleton with EXIF stripping, and the refusal-list test suite that fails the build if PAN, Aadhaar, SSN, TFN, Emirates ID, passport or bank fields are ever accepted.
