# Stage 1: Build Dark-First Chanikya Web PWA & Executive Admin UI (discarded from runtime image)
FROM node:22-alpine AS frontend-builder
WORKDIR /src

COPY apps/web/package.json apps/web/package-lock.json ./apps/web/
COPY admin/package.json admin/package-lock.json ./admin/
RUN npm --prefix apps/web ci --no-audit --no-fund \
 && npm --prefix admin ci --no-audit --no-fund

COPY apps/web ./apps/web
COPY admin ./admin
RUN npm --prefix apps/web run build \
 && npm --prefix admin run build

# Stage 2: Lean Python FastAPI Runtime (~240 MB, zero Chromium or Node overhead)
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_CACHE_DIR=/tmp/uv-cache \
    PORT=8000 \
    WEB_CONCURRENCY=2

WORKDIR /app

RUN pip install --no-cache-dir uv \
 && useradd --create-home --shell /bin/bash chanikya

COPY pyproject.toml uv.lock ./
COPY packages ./packages
COPY services ./services
COPY db ./db
COPY scripts ./scripts
COPY brand ./brand
COPY --from=frontend-builder /src/apps/web/dist ./apps/web/dist
COPY --from=frontend-builder /src/admin/dist ./admin/dist

RUN uv sync --frozen --no-dev --package chanikya-api \
 && rm -rf /tmp/uv-cache \
 && mkdir -p /app/services/api/media \
 && chown -R chanikya:chanikya /app

USER chanikya
EXPOSE 8000

HEALTHCHECK --interval=20s --timeout=5s --start-period=25s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8000\")}/health')"

CMD ["sh", "-c", "uv run --no-dev python scripts/migrate_all.py && uv run --no-dev uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers ${WEB_CONCURRENCY:-2} --proxy-headers --forwarded-allow-ips='*'"]
