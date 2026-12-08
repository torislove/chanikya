# Production FastAPI container for Railway (Plan A) or Coolify / Hetzner VPS (Plan B)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    PORT=8000

WORKDIR /app

RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock ./
COPY packages ./packages
COPY services ./services
COPY db ./db
COPY scripts ./scripts

RUN uv sync --frozen --no-dev --package chanikya-api

EXPOSE 8000

CMD ["sh", "-c", "uv run --no-dev python scripts/migrate_all.py && uv run --no-dev uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 2"]
