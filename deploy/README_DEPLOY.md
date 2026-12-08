# Chanikya Production Website & Server Deployment Guide

## 1. One-Command Production Server Launch (Ubuntu 24.04 VPS)

1. Point DNS `A` records for `chanikya.co.in`, `www.chanikya.co.in`, and `*.chanikya.co.in` to your VPS IPv4.
2. Open firewall ports `22`, `80`, `443` only (`ufw allow 22 80 443 && ufw enable`).
3. Create secrets file and boot the full stack:
   ```bash
   cp deploy/.env.prod.example deploy/.env
   nano deploy/.env
   docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
   ```
4. What boots automatically:
   - `postgres` (PostGIS 16) + `scripts/migrate_all.py` applying all `0001..0031` migrations + syncing all `34` Umbrellas / `434` Categories automatically.
   - `redis:7-alpine`, `meilisearch:v1.10`, and `services/discovery-engine` (`:5002`).
   - `api` (FastAPI serving Web UI, Admin Workbench at `/admin/`, Vārtā SSR/Google News, Sabha feeds, `/downloads`, `/api/v1/updates/*`).
   - `caddy` providing automatic HTTPS TLS 1.3 for `chanikya.co.in` and wildcard business subdomains.

## 2. Simultaneous Native Apps (Android, iOS, Windows, Linux) + OTA Updates

- All 4 client apps live inside `apps/shell/` (Tauri v2 wrapping `apps/web/dist` with `VITE_API_BASE_URL=https://chanikya.co.in`).
- Push a git version tag (`git tag v2.6.0 && git push origin v2.6.0`) to trigger `.github/workflows/build-all.yml`, building `.exe`/`.msi`, `.AppImage`/`.deb`/`.rpm`, `.apk`/`.aab`, and `.ipa` in parallel.
- Push anytime updates directly inside `/admin/` -> **Downloads & Builds** (`Force Update`, `Release Notes`, file uploads, or instant Rollback).
