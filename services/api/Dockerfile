# Multi-stage Production Container: Builds apps/web + admin + runs Zero-AI FastAPI
FROM node:22-alpine AS frontend-builder
WORKDIR /src
COPY apps/web/package.json apps/web/package-lock.json ./apps/web/
RUN npm --prefix apps/web ci --no-audit --no-fund
COPY admin/package.json admin/package-lock.json ./admin/
RUN npm --prefix admin ci --no-audit --no-fund
COPY apps/web ./apps/web
COPY admin ./admin
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm --prefix apps/web run build && npm --prefix admin run build

FROM python:3.12-slim AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy

RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock ./
COPY packages ./packages
COPY services/api ./services/api
COPY db ./db
COPY scripts ./scripts
COPY brand ./brand
COPY --from=frontend-builder /src/apps/web/dist ./apps/web/dist
COPY --from=frontend-builder /src/admin/dist ./admin/dist

RUN uv sync --frozen --no-dev
RUN mkdir -p /app/services/api/media/downloads

EXPOSE 8000
CMD ["sh", "-c", "uv run python scripts/migrate_all.py && uv run uvicorn api.main:app --host 0.0.0.0 --port 8000 --workers 2"]
