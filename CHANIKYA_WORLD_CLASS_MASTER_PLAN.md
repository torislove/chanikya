# CHANIKYA — World-Class Browser, Visual UX & Conversational AI Master Plan

> **Goal:** Make Chanikya match and surpass the best modern browsers (Firefox, Zen Browser, Arc, Vivaldi) in visual craft, theme elegance, speed across every device, unmistakable separation of **Business vs. Students vs. 3-Lane Jobs vs. Showcase**, complete custom SVGs, and a **real permissive open-source Local AI (*Buddhi*) + Voice (*Vāk*)** that truly understands Study & Business and talks back naturally.

See also: `ANTIGRAVITY_MASTER_PLAN.md`, `DEPLOYMENT_COST_PLAN.md`, and `CHANIKYA_UI_UX_MASTER_PLAN.md`.

---

## 1. Modern Browser Benchmarks Adopted
- **Zen Browser / Arc:** Workspaces/Spaces with per-space themes, **Compact Auto-Hide Mode** for maximum canvas, and **Glance** link/card preview overlay without tab sprawl.
- **Vivaldi:** **6 Signature Themes** (scheduled or 1-click) + multi-pane **Split Tiling** (website + X-Ray + Kosha notes side-by-side).
- **Firefox:** Clean, fast chrome ergonomics, mobile thumb-zone address bar, strict privacy/shield badge in the bar, Reader View (`Sattva`).

---

## 2. Six Signature Themes & Complete Custom SVG System
- **6 Themes:** `Obsidian Sovereign` (Dark Gold), `Nalanda Alabaster` (Warm Ivory Paper), `Surya Amber` (Evening Study), `Aranya Forest` (Botanical Jade), `Firefox Steel Minimal` (Crisp Neutral), `OLED Pitch Black` (AMOLED Battery Saver).
- **Complete Vector SVGs (`24x24`):** All 7 Modes + all **15 Business Pillars** + **3 Job Lanes** (*Student Internships*, *Skilled Trades & Local*, *Tech & Pro Contracts*) + **5 Satya-Mudrā Verification Steps** + **4 Student Tools** (`Kosha`, `Patra`, `Sattva`, `Ekāgratā`).

---

## 3. Strict Visual Separation: Business vs. Students vs. 3-Lane Jobs vs. Showcase
- **Artha (Gold):** Local B2C & Global B2B Businesses + MapLibre Pins + Registry Facts (`GSTIN`, `Companies House`, `ABN`, `EIN`, `GLEIF`, `UAE Trade Licence`).
- **Gurukul (Sapphire):** Dedicated Student Universe — Free Textbooks (`OpenStax`, `Gutenberg`, `MIT OCW`), 250M+ Open Papers (`OpenAlex`, `arXiv`, `PubMed`, `CORE`), `Kosha` Offline Markdown Notes, `Patra` JSON Resume + Typst PDF Studio.
- **Kārya (Emerald) — 3 Clear Job Lanes:**
  1. **Student Internships & Entry-Level** (linked to Patra CV + Gurukul skill-gap courses)
  2. **Skilled Trades & Local Full-Time** (direct verified employer phone/WhatsApp, zero fees)
  3. **Tech, Professional & Remote Contracts** (linked to X-Ray & Showcase `@handle`)
- **Showcase (Amethyst):** 3-step self-enrollment (`@handle` -> service area & links -> EXIF-stripped proof uploads), 0% commission.

---

## 4. Real Conversational AI (*Buddhi*) & Automatic Voice Talk-Back (*Vāk*)
- **Permissive Licences Verified (Zero GPL):**
  - **Reasoning SLM:** **Microsoft Phi-4-mini (`MIT`, 3.8B, 200k vocab, tool-calling)** + **Qwen 1.5B/1.7B / SmolLM2 (`Apache-2.0`)** for ultra-light phones.
  - **Dual Runtime:** **WebLLM (`Apache-2.0` WebGPU in-browser)** cached in IndexedDB (`$0` server cost!) + **`llama.cpp` (`MIT`)** sidecar (`services/ai-worker`) for low-RAM devices & batch scraping extraction.
  - **Two-Way Voice:** **`whisper.cpp` / `faster-whisper` (`MIT`, 99+ languages)** + **Kokoro-82M (`Apache-2.0`, 54+ voices, `<2 GB`, CPU `RTF ~0.50`)**. (**Piper TTS excluded** due to GPLv3 `espeak-ng` dependencies.)
- **Hands-Free Talk-Back Loop:** Automatic Voice Activity Detection -> local transcription -> multi-turn tool-calling over `/omni`, `/search`, `/xray`, `/gurukul`, `/jobs` -> **automatic spoken answer + rich interactive visual cards**.
- **QLoRA Fine-Tuning Pipeline (`services/ai-worker/training/`):** Trains compact adapters on multi-country business address/category normalization, Hinglish/Arabic aliases, and `robots.txt`-compliant `JSON-LD / Schema.org / DOM` factual extraction (never copyrighted text).

---

## 5. Cross-Device Speed (`< 65 KB` Initial Load) & Phased Execution
- **Phase 1:** Route-level `React.lazy()` code splitting (cut initial JS from ~390 KB gzipped to `< 65 KB`), 6-Theme Engine, Zen Compact Mode & Glance Previews, full Pillar/Job-Lane/Student SVGs, and strict 4-universe visual separation.
- **Phase 2:** Multi-turn *Buddhi* AI Drawer (`WebLLM` + `llama.cpp` sidecar + QLoRA business/scraping trainer), automatic hands-free *Vāk* voice talk-back (`Kokoro-82M` + `whisper.cpp`), **Patra** Typst ATS Resume Studio, **Sattva** Reader + **Kosha** notes, **Ekāgratā** PIN Focus Timer.
- **Phase 3:** Overture/OSM importer + Splink dedupe + live registry APIs + Markets/RSS workers + **Tauri v2 (`apps/shell`)** multi-tab native shell (with Electron MIT desktop fallback) + Rust **Kavacha** DNS sinkhole, hosted on the `$0–$15/mo` Cloudflare + VPS ladder.
