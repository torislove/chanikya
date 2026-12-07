# VIŚVARŪPA RESEARCH & CHANIKYA ADOPTION PLAN

> **Research Target:** [`visvarupa.vercel.app/explore/mahabharata?sel=mbh%3Aperson%2Fvyasa`](https://visvarupa.vercel.app/explore/mahabharata?sel=mbh%3Aperson%2Fvyasa) (open-source MIT code / CC BY 4.0 data by `HimanshuMohanty-Git24`)
> **Chanikya Goal:** Adopt Viśvarūpa's calm archival typography, `1px` hairline visual restraint, masked atmospheric art plates, pre-computed **60fps Canvas 2D Knowledge & Commerce Explorer**, **3D Cosmos View** (lazy MIT Three.js), and **Resizable `?sel=` Proof-First Inspector Drawer** across *Artha* (Supply Chains & Companies), *Gurukul* (Papers & Concepts), *Kārya* (Skill Threads), and *Showcase* (Verified Guilds).

---

## 1. How Viśvarūpa Was Built (Verified Live Audit Findings)

1. **Frontend Core & Bundle Restraint:**
   - Vite + React + lightweight motion helpers + pure CSS custom-property tokens (`--bg`, `--surface`, `--line`, `--gilt`) — zero heavy UI component libraries (`radixCount: 0`, zero unnecessary runtime chrome).
   - **4-Font Editorial Discipline:**
     - **Display (`--f-display`)**: *Cormorant Garamond* (`96px` hero titles, `44px` selected entity headings)
     - **Editorial Serif (`--f-serif`)**: *Source Serif 4* (thesis lines, usage hints)
     - **UI Sans (`--f-sans`)**: *Inter* (controls, body `14px`)
     - **Monospace (`--f-mono`)**: *IBM Plex Mono* / *JetBrains Mono* (IDs, citations, counts)
   - **Devanagari (`--f-deva`)**: *Tiro Devanagari Sanskrit* / *Noto Serif Devanagari*
2. **Two-Tier Architectural Layout & Aesthetic Restraint:**
   - **Obsidian & Parchment Palettes:** `#0b0a08` obsidian / `#15130f` surface / `#ece4d1` ink / `#c9a45c` gilt gold accents paired with warm `#f1ebdf` parchment light mode.
   - **Hairline Separation Only:** Relies on `1px` hairlines (`rgba(232,221,196,0.075–0.14)`), tight `2px` architectural corners, frosted blur tab rails, and CSS `mask-composite: intersect` masked right-hand hero art plates instead of heavy box shadows.
   - **Metrics Ledger Strip:** Blurred translucent horizontal strip of 7 hairline-divided summary counters (`PEOPLE & IDEAS`, `VERSE-CITED LINKS`, `VERSES`, etc.).
3. **Bespoke High-Speed 2D Canvas Engine + Lazy 3D Observatory:**
   - **Pre-Computed Layout Shards:** Nodes and edges have build-time positions loaded statically per corpus (`fullgraph.json`, `ego/<id>.json`) — zero CPU-burning force simulation jank on load.
   - **HTML5 `<canvas>` 2D Performance Tricks:**
     - High-DPI scaled cleanly (`<= 2x`, `1.75x` on touch/small screens).
     - **`60px`-cell spatial hash grid** for instant pointer hover/click hit-testing across 1,750+ nodes.
     - **`Path2D` edge batching** grouped by `color|dashed|alpha` + viewport culling (`+40px`) for 60fps zoom/pan.
     - **`64px`-cell collision-free label grid** with cached `measureText` bounds + `3px` `--bg` halo stroke under label text.
     - **Ego-Network Focus Isolation:** Clicking any node dims unrelated nodes (`0.22` alpha) & edges (`0.3×` alpha) while illuminating 1-hop direct connections in gilt gold (`#c9a45c`), with `?sel=` URL deep-linking.
   - **Lazy 3D View (MIT Three.js):** Loaded only via dynamic `import()` when the user enters `3D view`, keeping main bundle footprint & RAM under strict mobile/desktop budgets.
4. **Source-First Resizable Right Inspector (`aside.inspector`):**
   - `8px` draggable resize grip, quick actions (`See all links`, `Read source`, `Show in 3D`), cross-domain bridge links, bidirectional directional relation pills (`← GRANTED BY`, `→ CONNECTS`), causal chain threads, and clickable primary proof citations (`mbh:1.1.15`).
5. **Keyless AI / MCP Bridge:**
   - Deterministic GraphRAG answering grounded strictly in source citations + read-only `/api/mcp` endpoint.

---

## 2. Exact Plan to Adopt & Adapt Into Chanikya (100% Permissive Stack)

> **IP & License Discipline:** Zero GPL/LGPL/AGPL dependencies. Adopt using native HTML5 `<canvas>` 2D + MIT `@fontsource/cormorant-garamond` & `@fontsource/source-serif-4` + optional lazy MIT `three` + FastAPI JSON/Graph shards inside our proprietary codebase.

### Phase 1 — Editorial Heritage Typography, Masked Art Plates & Hairline Tokens
1. **Install Permissive Self-Hosted Fonts (`OFL-1.1`):** Add `@fontsource/cormorant-garamond`, `@fontsource/source-serif-4`, and `@fontsource/tiro-devanagari-sanskrit` locally in `apps/web` (zero Google Fonts tracking calls — full Kavacha offline privacy!).
2. **Obsidian & Parchment Architectural Polish:** Refine our `tapoloka`, `pataliputra`, and `nalanda` CSS tokens (`index.css`) with hairline dividers (`1px rgba(..., 0.12)`), frosted sticky sub-navigation, a blurred **Metrics Ledger** strip on **Artha / Gurukul / Kārya / Showcase** hubs, and masked Sacred Medallion/Heritage plate headers.

### Phase 2 — Chanikya **Viśva-Canvas**: 60fps 2D Knowledge & Commerce Graph Explorer (`/explore`)
1. **Four Living Domains Inside One Explorer Engine:**
   - **Artha Supply & Registry Constellation:** Connect companies, shared directors/parent-subsidiary `GLEIF` trees, trade categories, verified phone/domain nodes, and cities.
   - **Gurukul Concept & Citation Web:** Connect OpenAlex/arXiv papers, OpenStax chapters, authors, and core concepts with clickable DOI/arXiv citations.
   - **Kārya Career & Skill Chains:** Trace skill $\rightarrow$ apprenticeship/internship $\rightarrow$ skilled trade $\rightarrow$ senior role pathways (zero candidate fee).
   - **Pratiṣṭhā Showcase Guilds:** Map verified `@handle` freelancers, domain proofs, and shared client specialties.
2. **Bespoke `<GraphCanvas2D />` Architecture (`<= 450` lines):**
   - Server/build pre-computed coordinates (`/api/v1/explore/graph?domain=...`) + `60px` spatial hit grid + `Path2D` edge batching + `64px` collision-free label placement + ego-network gilt isolation (`0.22` dim) + zoom `+`/`-`/`0` keyboard controls.
   - Floating translucent HUD pills (`Kind Filters` with `shift-click` solo toggle, Edge Legend, Live node/edge tally).

### Phase 3 — Resizable `?sel=` Proof-First Inspector + Lazy 3D View + Buddhi GraphRAG / MCP
1. **Resizable Right Inspector (`aside.inspector` with `?sel=` URL sync):**
   - Shows selected entity heading in *Cormorant Garamond*, `Primary Proof & Registry Facts` (`Direct Verified` phone, `GLEIF / GSTIN / DOI` citation links, `See all links`, `Show in 3D`, `Ask Buddhi`), **Directional Relationships** (`← SUPPLIED BY`, `FOUNDED AT →`, `CITES →`), and **Cross-Domain Bridges** (e.g. a company on Artha linked to its open research papers in Gurukul and open roles in Kārya!).
2. **Lazy 3D Cosmos Observatory (`import('three')`, MIT):** Dynamically imported 3D star-map tab only loaded when clicked so idle RAM stays `< 80–120 MB`.
3. **Read-Only Chanikya MCP + GraphRAG Tooling (`/api/mcp`):** Expose our verified public directory, open study index, and fee-free jobs graph via clean read-only JSON-RPC MCP tools (`search_businesses`, `xray_domain`, `search_gurukul`, `search_jobs`) alongside **Buddhi AI**, keeping scraper logic & secrets strictly private.
