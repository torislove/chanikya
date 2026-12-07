# CHANIKYA — Sacred Medallion SVGs, Ancient Heritage Themes & Theme-Aware Conversational *Buddhi* Plan

> **Vision:** Unify Chanikya around the exact visual DNA of `brand/chanikya-emblem.svg` — bespoke multi-gradient gold Sacred Medallion SVGs for every mode and pillar. Clicking any Medallion transforms the browser's theme, renders an ancient-times procedural SVG backdrop (Tapoloka, Pāṭaliputra, Nālandā, Karmakshetra, Vikramāditya, Vajra), and switches *Buddhi* AI's persona, voice, knowledge scope, interactive forms, and ATS resume builder.

---

## 1. Sacred Medallion SVG System (`brand/medallions/` + React Components)
- Multi-layer `512×512` scalable gold-on-navy/heritage SVGs (`#FFF9DC` -> `#DFB64B` -> `#7D560E`, concentric astrolabe degree dials, mandala lattices, `prefers-reduced-motion` safe):
  1. **Dhyāna (`ध्यान`):** 8-petal Lotus & Astrolabe -> activates **Tapoloka Cosmic Obsidian** theme + star-chart mandala backdrop.
  2. **Artha (`अर्थ`):** Mauryan Coin & Trade Compass -> activates **Pāṭaliputra Royal Sandstone & Gold** theme + trade-meridian stone backdrop.
  3. **Gurukul (`गुरुकुल`):** Palm-Leaf Manuscript (*Tālapatra*) & Brass Diya -> activates **Nālandā Heritage Parchment** theme + manuscript filigree backdrop.
  4. **Kārya & Patra (`कार्य & पत्र`):** Vedic Bow & Wax-Sealed Royal Scroll -> activates **Karmakshetra Emerald & Bronze** theme + charter seal backdrop.
  5. **Showcase (`प्रतिष्ठा`):** Hexagonal Guild Crest (*Śreṇī*) -> activates **Vikramāditya Royal Amethyst** theme + temple-arch mandala backdrop.
  6. **Kavacha (`कवच`):** Layered *Vajra* Diamond Shield -> activates **Vajra Slate & Cyan** theme + protective lattice backdrop.
  7. **Buddhi AI (`बुद्धि`):** Celestial Star & *Sarasvatī Vīṇā* Resonance Wave -> opens full theme-aware AI + Voice + Form + Resume studio.

---

## 2. Theme-Aware *Buddhi* AI + *Vāk* Voice + Generative Forms & Resumes
- **Theme-Scoped Intelligence:**
  - `Dhyāna`: Calm, concise assistant for focus & page summaries.
  - `Artha`: Commercial/trade advisor comparing suppliers, WhatsApp/phone trust, GSTIN/registry facts, and rendering an **inline Add/Claim Business Form** (`POST /submissions`).
  - `Gurukul`: Academic guru explaining concepts, citing free OpenAlex/arXiv/OpenStax resources, and saving **Kosha Markdown notes** directly from chat.
  - `Kārya & Patra`: Career mentor filtering the 3 Job Lanes, building **editable Patra ATS Resumes (Print/PDF + JSON Resume export)** conversationally, and rendering **inline Post Job / Apply Forms** (`POST /jobs`).
  - `Showcase`: Guides self-enrollment and renders an **inline `@handle` Showcase Builder Form** (`POST /showcase`).
- **Voice (*Vāk*):** Hands-free multi-turn conversation (`whisper.cpp` MIT + `Kokoro-82M` Apache-2.0 + Web Speech fallback) with theme-tuned speaking cadence and `Bhāṣā` language matching.
- **Local SLM Stack:** `Phi-4-mini` (`MIT`) / `Qwen` (`Apache-2.0`) via in-browser **WebLLM (`Apache-2.0`)** + **`llama.cpp` (`MIT`)** sidecar + QLoRA training pipeline extended for resume JSON & form extraction.

---

## 3. Execution Steps
1. **Step 1:** Craft all 7 Sacred Medallion SVGs + `<HeritageBackdrop />` ancient-times SVG textures + couple Mode selection to Theme + Backdrop automatically.
2. **Step 2:** Upgrade `/api/v1/buddhi/ask` for strict `active_mode` scoping and structured `action_widget` responses (`patra_resume`, `business_form`, `job_form`, `showcase_form`, `kosha_note`) + extend `services/ai-worker` QLoRA training examples.
3. **Step 3:** Build inline generative UI widgets (Patra Resume PDF/JSON card + inline interactive forms) + enhanced Voice Talk-Back in `BuddhiDrawer`, verify live in browser across every medallion/theme/form/resume flow, and push to `torislove/chanikya`.
