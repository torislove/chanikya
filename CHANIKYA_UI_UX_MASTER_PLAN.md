# CHANIKYA — Global Master Plan: All Countries, SVG Modes Above Search, Automatic Intelligence & Local Open-Source AI (*Buddhi* + *Vāk*)

> **Founding Promise:** Built for **all 195+ countries** and **every person on Earth** — students, local shopkeepers, freelancers, job seekers, researchers, and global founders. Zero ads, zero trackers, zero pay-to-rank, permissive licences only (`MIT / Apache-2.0 / BSD / ISC`).

See also: `ANTIGRAVITY_MASTER_PLAN.md` (truth audit, licence gates & database milestones).

---

## 1. Visual UX: Custom Sanskrit SVG Mode Bar Above the Search Bar

- **Zero 10-Dropdown Paralysis:** Users never configure 10 filters before getting answers.
- **Custom SVG Mode Pills Directly Above the Search Bar:**
  - **Dhyāna (`ध्यान`)** — Lotus SVG: calm search-only focus mode (default).
  - **Artha (`अर्थ`)** — Compass SVG: global/local businesses, B2B suppliers, practitioners, maps, markets.
  - **Gurukul (`गुरुकुल`)** — Open Book & Flame SVG: 250M+ open papers, free textbooks, Kosha offline notes.
  - **Kārya (`कार्य`)** — Bow & Scroll SVG: scam-free jobs + Patra JSON/Typst ATS resume studio.
  - **Showcase (`प्रतिष्ठा`)** — Meridian Crest SVG: verified proof-of-work profiles & 3-minute self-enrollment.
  - **Kavacha (`कवच`)** — Vajra Shield SVG: family-safe network blocker & PIN lock.
  - **Buddhi AI (`बुद्धि`)** — Constellation/Mic SVG: grounded local AI + voice conversation.

---

## 2. Automatic Zero-Dropdown Intelligence Engine (`GET /api/v1/omni`)

One search query automatically parses:
1. Country / City / Suburb / Landmark (worldwide ISO 3166-1 + Hinglish/Arabic aliases)
2. Canonical or freeform Category
3. Entity Type (`Business` vs `Practitioner` vs `Branch`)
4. Website Domain -> triggers **X-Ray Intelligence Dossier** automatically
5. Study / Job / Market signals -> fans out across Artha, Gurukul, Karma, and Showcase in parallel (`<150ms`), keeping advanced filters tucked inside a quiet `Refine` drawer.

---

## 3. *Buddhi* & *Vāk*: Small Permissive Open-Source Local LLM + Voice + Ethical Scraping Brain

- **Runtime & Models (Strict Zero-GPL/AGPL Client Rule):**
  - Inference: **`llama.cpp` (`MIT`)** (plus optional WebGPU client offload via `Transformers.js` `Apache-2.0`).
  - Small Quantized LLM (`1.2–2.5 GB` RAM): **Qwen 2.5 / Qwen 3 (1.5B–3B, `Apache-2.0`)** or **Phi-4 Mini (`MIT`)**.
  - Voice Input (*Vāk* STT): **`whisper.cpp` / `faster-whisper` (`MIT`)** — 99+ languages locally.
  - Voice Output (*Vāk* TTS): **`Kokoro-82M` (`Apache-2.0`)** or **`Piper` (`MIT`)** — natural multilingual speech.
- **Tool-Grounded Backend Reading (Zero Hallucination):**
  - Calls our live `/search`, `/xray`, `/gurukul/search`, `/jobs`, `/showcase`, `/news`, and `/markets` APIs and renders **rich interactive visual cards** alongside clear spoken/written explanations.
- **QLoRA Training on Business Data & Ethical Scraping Knowledge:**
  - Trained on global business address/category normalization across 195+ countries, E.164 phone parsing, registry format recognition (`GSTIN`, `Companies House`, `ABN`, `EIN`, `GLEIF`, `UAE Trade Licence`), and `robots.txt`-compliant factual attribute extraction (`JSON-LD` / `Schema.org` / DOM metadata — never copyrighted articles or reviews).
  - Fine-tuned adapter weights and scraping logic stay private inside `services/ai-worker`.

---

## 4. All Countries, *Bhāṣā* Languages & Effortless Paths

- **Worldwide by Default:** All 195+ ISO 3166-1 countries + **`Bhāṣā`** `i18next` language switcher (`EN`, `HI`, `TA`, `TE`, `KN`, `MR`, `BN`, `AR` with automatic `dir="rtl"`, `ES`, `FR`, `DE`, `JA`, expanding to 100+ languages).
- **Clear Human Paths:**
  - **Students:** `Gurukul` (free books/papers) -> `Kosha` (offline Markdown notes) -> `Patra` (Typst ATS PDF resume) -> `Kārya` (scam-free jobs + skill-gap links).
  - **Professionals & Contractors:** 3-minute `@handle` Showcase enrollment -> service area (no home address) + EXIF-stripped proof uploads -> 0% commission direct inquiries.
  - **Businesses & Companies:** 3-minute Add/Claim -> transparent 5-step **Satya-Mudrā** ladder (`Indexed` -> `Self-listed` -> `Contact verified` -> `Document checked` -> `Registry matched`) -> never collects PAN/Aadhaar/SSN/bank details.

---

## 5. Sequenced Execution Sprints

1. **Sprint 1 (Immediate UI/UX & Automatic Omni-Search):** Custom SVG Mode Bar directly above the Search Bar + `GET /api/v1/omni` automatic parser & unified visual cards + 1-click Guided Paths + `Bhāṣā` multilingual/RTL switcher.
2. **Sprint 2 (*Buddhi* Local LLM + *Vāk* Voice + Student/Focus Suite):** `services/ai-worker` (`llama.cpp` + Qwen/Phi + tool calling + ethical scraper extractor + QLoRA training pipeline), `whisper.cpp` + `Kokoro`/`Piper` voice UI, **Patra** ATS Resume Studio, **Sattva Reader + Kosha** notes, and **Ekāgratā** Focus Timer.
3. **Sprint 3 (Global Data Scale & Native Multi-Tab Shell):** Overture/OSM worldwide importer + Splink dedupe + live registry adapters (`Companies House`, `ABN`, `GLEIF`), real delayed Markets worker + scheduled RSS daemon, and **Tauri v2 (`apps/shell`)** multi-tab browser + Rust **Kavacha** DNS sinkhole (with Electron MIT fallback seam).
