# CHANIKYA — Deployment & Cost Architecture (Zero-Waste Global Scaling)

> **Reality Check (`PROJECT_BRIEF.md`):** *"Free to use is not free to run."* Because Chanikya has **zero ads, zero paid search slots, and zero lead selling**, keeping infrastructure costs tiny per 10,000 users is a core architectural requirement — not an afterthought.

---

## 1. Where to Deploy Each Piece (And Why)

| Component | Recommended Host | Monthly Cost (Launch) | Why Here |
|---|---|---|---|
| **Web / PWA (`apps/web/dist`)** | **Cloudflare Pages** | **$0** | Unlimited bandwidth, 300+ global edge PoPs, automatic HTTPS, zero server maintenance. |
| **Private Backend (`FastAPI`, `PostGIS`, `Meilisearch CE`, `Redis 7`, Workers)** | **1× VPS via Docker Compose** (Hetzner Cloud `CAX21` ARM or `CPX31` x86; or Oracle Cloud Always Free ARM for `$0` beta) | **$0 – $15/mo** | All 4 services run comfortably inside 3–4 GB RAM (`docker-compose.yml` + Caddy TLS). Zero managed-DB markups or per-query billing. |
| **Desktop & Mobile Binaries (`.exe`, `.AppImage`, `.apk`, `.ipa`)** | **Cloudflare R2** (public downloads bucket) | **$0 – $1/mo** | **Zero egress fees** even if 50,000 users download a 60 MB installer. (Never leak source code from release buckets.) |
| **Owner Showcase Media (WebP ≤50 KB avg)** | **Local VPS Disk / MinIO** -> **Cloudflare R2** | **$0 – $1/mo** | 100,000 WebP photos ≈ 5 GB (`$0.075/mo` on R2). Signed/opaque keys, zero hotlinking. |
| **Small Local LLM (*Buddhi*) + Voice (*Vāk*)** | **User's Own Device** (`apps/shell` via `llama.cpp` MIT + `whisper.cpp` MIT + `Kokoro` / WebGPU) + grounded backend fallback | **$0 / query** | Running quantized 1.5B–3B models on the user's device means **zero GPU cloud bills** and 100% private queries/voice. |
| **Offline QLoRA Training & Batch Scraping Extractor** | **On-Demand GPU** (RunPod / Modal / local workstation) | **~$2 – $10 per training run** | Train/extract offline in short bursts; ship compact LoRA weights (`<50 MB`) to private `services/ai-worker`. |
| **DNS & Reverse Proxy / Rate-Limit Shield** | **Cloudflare DNS + Proxy + Caddy** | **$0** | Absorbs DDoS, caches static assets, enforces TLS 1.3 before traffic hits the VPS. |

---

## 2. Exact Monthly Cost Ladder (Launch -> Global Scale)

### Stage 0: Beta / First 5,000 Users (**$0 – $10 / month**)
- **Frontend:** Cloudflare Pages (`$0`)
- **Backend + DB + Search + Redis:** Oracle Cloud Always Free ARM (`4 vCPU / 24 GB RAM` = `$0`) OR 1× Hetzner `CAX21` (`4 vCPU ARM / 8 GB RAM / 80 GB NVMe` = `~$7.50/mo`)
- **Domain:** `.app` / `.in` / `.org` (`~$12–$15/year` ≈ `$1.25/mo`)
- **AI & Voice:** Grounded backend synthesizer (`$0`) + client Web Speech / WebGPU (`$0`)
- **Total:** **~$1.25 – $9/month**

### Stage 1: Launch Across 5 Markets (`IN`, `US`, `GB`, `AU`, `AE` — 50,000 Monthly Active Users, **~$35 – $55 / month**)
- **Frontend & Installers:** Cloudflare Pages + R2 (`~$1/mo`)
- **Primary Core VPS (`eu-central` / `ap-south`):** Hetzner `CPX41` (`8 vCPU / 16 GB RAM / 240 GB NVMe` ≈ `$30/mo`) hosting Postgres/PostGIS, Meilisearch CE, Redis 7, FastAPI (`4 workers`), and `news`/`markets`/`pipeline` workers.
- **Automated Backups:** Daily encrypted `pg_dump` -> Cloudflare R2 (`~$1/mo`)
- **Optional Dedicated AI CPU/GPU Sidecar:** Run only if offering server-side `Buddhi` Qwen-3B for low-end phones (`~$15–$25/mo` or `$0` if client-side/grounded).

### Stage 2: Worldwide Scale (500,000+ MAU — **~$150 – $250 / month**)
- **Multi-Region Read Replicas + Edge API:**
  - `Mumbai / Singapore` node (serves `IN`, `AE`, `AU`, Asia)
  - `Frankfurt / Virginia` node (serves `GB`, `EU`, `US`, Americas)
  - Read-heavy `/search`, `/omni`, `/markets`, `/news` hit regional Redis + Meilisearch; writes/claims route to primary Postgres.
- **Total cost per user:** **< $0.0005 / user / month** (sustainable via grants, optional privacy-respecting donations, or a single flat-fee disclosed verified-listing tier *never* shown in Dhyāna mode).

### Non-Server Store & Signing Costs (Budget Separately)
- **Day-1 Free Channels (`$0`):** Web/PWA, Linux `.AppImage` / `.deb`, Android direct `.apk`, Windows portable `.exe`.
- **When Ready for Store Distribution:** Google Play (`$25 one-time`), Apple Developer (`$99/yr`), Windows Azure Trusted Signing (`~$10/mo`).

---

## 3. Step-by-Step Deployment How-To (Zero Vendor Lock-In)

1. **Provision 1 Ubuntu 24.04 VPS** (Hetzner / DigitalOcean / Oracle) with UFW firewall allowing only ports `22`, `80`, `443` (`5432`, `7700`, `6379` stay bound to `127.0.0.1`).
2. **Clone private repo on server**, copy `.env.example` -> `.env` with strong generated secrets (`POSTGRES_PASSWORD`, `MEILI_MASTER_KEY`, `CHANIKYA_REVIEWER_TOKEN`), and build `apps/web`:
   ```bash
   npm --prefix apps/web ci && npm --prefix apps/web run build
   ```
3. **Start infrastructure & run migrations + initial index sync:**
   ```bash
   docker compose up -d
   uv sync
   uv run python -m shared_schemas.cli migrate
   uv run python -m shared_schemas.cli seed
   ```
4. **Run API + Background Workers behind `systemd` + `Caddy`:**
   - `chanikya-api.service`: `uv run uvicorn api.main:app --host 127.0.0.1 --port 8000 --workers 2`
   - `chanikya-news.timer`: runs `uv run python -m api.ingest_news --once` every 10 minutes
   - `Caddyfile`: reverse-proxies `api.yourdomain.com` -> `127.0.0.1:8000` with automatic TLS and rate limits.
5. **Deploy `apps/web/dist` to Cloudflare Pages** (setting `VITE_API_BASE` or proxying `/api/*` via Cloudflare Workers/Routes to your VPS) so global static loads happen in `<40ms` anywhere on Earth.
6. **Encrypt & Schedule Backups:** Nightly `pg_dump` compressed + encrypted -> uploaded to Cloudflare R2.
