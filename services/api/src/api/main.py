"""Application factory.

Bindings live on `app.state` so tests can swap them for fakes without a
database, a Redis server or a live scraper.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import asyncpg
import redis.asyncio as redis
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import (
    routes_blocking,
    routes_catalog,
    routes_dashboard,
    routes_gurukul,
    routes_jobs,
    routes_moderation,
    routes_search,
    routes_showcase,
    routes_sources,
    routes_submit,
)
from .blocking import DEFAULT_BLOCKER

# services/api/src/api/main.py -> services/api -> services -> repo root
SERVICE_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = Path(__file__).resolve().parents[4]
STATIC_DIR = SERVICE_ROOT / "static"
BRAND_DIR = REPO_ROOT / "brand"
from .config import settings as load_settings
from .ratelimit import RateLimiter
from .repository import PostgresRepository
from .sse import DemoBridge, HttpScraperBridge

# The app is same-origin only: no CDN, no third-party script, no remote font.
# 'unsafe-inline' is limited to style attributes, which the shell uses for layout.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "img-src 'self' data:; "
    "style-src 'self' 'unsafe-inline'; "
    "script-src 'self'; "
    "connect-src 'self'; "
    "font-src 'self'; "
    "object-src 'none'; "
    "base-uri 'none'; "
    "form-action 'self'; "
    "frame-ancestors 'none'"
)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
}


class FreshStaticFiles(StaticFiles):
    """Revalidate every asset.

    A local build replaces JS in place, and Chromium will happily keep serving
    the previous module from cache without a reload — which once showed users an
    old screen after a visible rename. `no-cache` keeps the ETag benefit while
    forcing the check.
    """

    async def get_response(self, path: str, scope):  # type: ignore[override]
        response = await super().get_response(path, scope)
        response.headers["cache-control"] = "no-cache"
        return response


def create_app(**overrides: Any) -> FastAPI:
    config = load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Overrides win: tests inject fakes and no real connection is opened.
        owns_pool = getattr(app.state, "repository", None) is None
        owns_redis = getattr(app.state, "redis", None) is None

        if owns_pool:
            app.state.pool = await asyncpg.create_pool(config.database_url, min_size=1, max_size=8)
            app.state.repository = PostgresRepository(app.state.pool)
        if owns_redis:
            app.state.redis = redis.from_url(config.redis_url, decode_responses=True)
        if getattr(app.state, "ratelimiter", None) is None:
            app.state.ratelimiter = RateLimiter(app.state.redis, config.search_rate_per_minute)
        if getattr(app.state, "bridge", None) is None:
            app.state.bridge = (
                HttpScraperBridge(config.scraper_url)
                if config.scraper_url
                else DemoBridge(app.state.repository)
            )
        try:
            yield
        finally:
            if owns_redis and getattr(app.state, "redis", None) is not None:
                await app.state.redis.aclose()
            if owns_pool and getattr(app.state, "pool", None) is not None:
                await app.state.pool.close()

    app = FastAPI(title="Chanikya API", version="0.1.0", lifespan=lifespan, docs_url="/docs")
    app.state.settings = config
    app.state.blocker = DEFAULT_BLOCKER
    for key, value in overrides.items():
        setattr(app.state, key, value)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "tauri://localhost"],
        allow_methods=["GET", "POST"],
        allow_headers=["content-type"],
    )

    @app.middleware("http")
    async def secure_headers(request: Request, call_next):
        response = await call_next(request)
        for header, value in SECURITY_HEADERS.items():
            response.headers.setdefault(header, value)
        if request.url.path.startswith(("/search", "/news", "/pulse", "/stream")):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.exception_handler(ValueError)
    async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    @app.get("/health", tags=["meta"])
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(routes_search.router)
    app.include_router(routes_submit.router)
    app.include_router(routes_dashboard.router)
    app.include_router(routes_sources.router)
    app.include_router(routes_showcase.router)
    app.include_router(routes_blocking.router)
    app.include_router(routes_moderation.router)
    app.include_router(routes_catalog.router)
    app.include_router(routes_gurukul.router)
    app.include_router(routes_jobs.router)

    if STATIC_DIR.is_dir():
        app.mount("/static", FreshStaticFiles(directory=STATIC_DIR), name="static")

    if BRAND_DIR.is_dir():
        app.mount("/brand", FreshStaticFiles(directory=BRAND_DIR), name="brand")

    media_dir = SERVICE_ROOT / "media"
    media_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=media_dir), name="media")

    if STATIC_DIR.is_dir():

        @app.get("/", include_in_schema=False)
        async def index() -> FileResponse:
            return FileResponse(STATIC_DIR / "index.html", media_type="text/html")

    return app


app = create_app()
