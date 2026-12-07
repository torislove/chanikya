# CHANIKYA — Viśvarūpa Carved Torana Backdrops, 3D Liquid Glass & Individual Mode Art Plan

> **Visual North Star:** Directly adopts the dramatic museum-grade aesthetic of `visvarupa.vercel.app` (deep cosmic obsidian `#0b0a08` void framed by intricately carved ancient Indian stone Torana archways & pillars, illuminated orbital mandala geometry + comet starbursts, oversized **Cormorant Garamond** serif wordmark, **Tiro Devanagari** subtitle, clean 4-column tabular metrics row, and seamless **`☼ Parchment`** daylight reading toggle).

---

## 1. Bespoke Architectural Backdrops for Every Individual Mode & Page (`brand/backdrops/`)
Rather than one generic wallpaper, each of Chanikya's 7 modes and primary pages receives its **own distinct architectural archway frame & atmosphere**:
1. **Dhyāna (`dhyana.png` / Torana Cosmic Sanctuary):** Carved Hoysala/ancient stone *Torana* archway framing deep cosmic indigo stars, celestial orbital rings, and delicate golden comet arcs behind the hero.
2. **Artha Commerce (`artha.png` / Mauryan Trade Pavilion):** Carved sandstone harbour pillars & punch-marked medallion arch framing golden merchant caravan constellations.
3. **Gurukul Study (`gurukul.png` / Nālandā Illuminated Library):** Carved Nalanda university stone courtyard arches with warm oil-lamp Diya light along the inner colonnade, seamlessly transitioning to calm `☼ Parchment` mode for long-form paper reading.
4. **Kārya & Patra (`karya.png` / Karmakshetra Guild Hall):** Deep emerald-lit carved craft mandapa pillars with gilded guild seal medallions.
5. **Pratiṣṭhā Showcase (`showcase.png` / Vikramāditya Temple Court):** Ornate stone *Mandapa* capitals and floral *Torana* garlands illuminated by soft twilight violet-gold aura.
6. **Kavacha Shield (`kavacha.png` / Vajra Citadel Gate):** Stepped ancient fortress basalt gateway arches with crisp crystalline ward lines.
7. **Buddhi AI (`buddhi.png` / Sarasvatī Astronomical Observatory):** Cosmic golden harmonic wave constellations weaving between carved stone observatory arcs.

*(Assets generated via backend image pipeline when capacity allows + crisp architectural carved-stone SVG/PNG fallbacks stored in `brand/backdrops/` and `apps/web/public/brand/backdrops/` so every route works offline and in standalone Tauri builds.)*

---

## 2. 3D Liquid Glass Surfaces (`.liquid-glass` UI Layer)
- Apply tactile multi-layer **3D Liquid Glass** styling to the hero Search Bar, Symmetrical Medallion Dock pills, Floating Graph HUDs, Guided Discovery Trail cards, and Drawer Chrome:
  - Translucent frosted backdrop (`backdrop-filter: blur(18px) saturate(1.45)`)
  - Specular top-edge liquid light catch (`linear-gradient` top highlight + `inset 0 1px 0 rgba(255,249,220,0.22)`)
  - `1px` burnished gilt hairline rim (`rgba(201,164,92,0.38)`) and crisp outer depth shadow so controls float cleanly in front of the quiet cosmic archway center without obscuring the carved pillars.

---

## 3. Exact Home Screen Composition & Dual-Stage Theme Rhythm
1. **Default Hero Void (`☾ Cosmic Ink`, `#0b0a08`):** Opens straight into the serene carved-Torana archway + giant **Cormorant Garamond** `Chanikya` + Devanagari `चाणक्य` + 3D Liquid Glass Symmetrical Medallion Dock + 3D Liquid Glass Fearless Search Bar + 4-column **Archival Metrics Ledger** + **Guided Discovery Trails**.
2. **`☼ Parchment` Daylight Toggle:** 1-click switch in the sticky top bar transforms cards and study surfaces into warm `#f1ebdf` / `#f8f4ec` Nālandā manuscript parchment, while `/explore` retains the dark Cosmic Obsidian graph stage so gold nodes/edges always glow.
3. **Diacritic-Free Search + `/llms.txt` + Verified URL Inspector (`?sel=`):** Every page, search result, graph node, and citation links cleanly via `?sel=` into the source-first inspector drawer and `/llms.txt` index.

---

## 4. Sequential Implementation Steps (After Approval)
1. **Step 1 — Generate & Wire Individual Archway Backdrop Artworks:** Generate all 7 high-craft architectural Torana/courtyard backdrops into `brand/backdrops/` & `apps/web/public/brand/backdrops/` (with automatic retry handling & high-detail vector architectural fallbacks if image capacity is busy), mapped individually per `searchScope` and route (`/explore`, `/study`, `/jobs`, `/showcase`, `/blocking`).
2. **Step 2 — 3D Liquid Glass Tokens & Exact Hero Home Refactor:** Add `.liquid-glass`, `.liquid-glass-pill`, and `.torana-vignette` utilities in `index.css`; set default stage to `☾ Cosmic Ink` (`#0b0a08`) matching the uploaded reference; elevate `ModeBarAboveSearch.tsx` and `HomePage.tsx` to the exact Viśvarūpa composition (carved archway framing, orbital star mandala behind typography, 3D liquid glass search + symmetrical dock, 4-column metrics row, Guided Trails).
3. **Step 3 — Complete Backend Endpoint Verification (`/llms.txt`, `/api/v1/explore/graph`, `/api/mcp`) + Full Live Walkthrough:** Add `/llms.txt`, force clean restart of `uvicorn` + Vite on `127.0.0.1`, run full `pytest`, `ruff`, `tsc + vite build`, and visually verify every mode background, 3D liquid glass control, 2D Graph + `?sel=` Inspector, 3D Cosmos, and `☼ Parchment` toggle in live browser before final push.
