"""Application factory.

Bindings live on `app.state` so tests can swap them for fakes without a
database, a Redis server or a live scraper.
"""

from __future__ import annotations

import logging
import os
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
    routes_admin,
    routes_admin_social,
    routes_auth,
    routes_blocking,
    routes_business_media,
    routes_business_site,
    routes_catalog,
    routes_circles,
    routes_dashboard,
    routes_discovery,
    routes_discovery_prefill,
    routes_domains,
    routes_downloads_contact,
    routes_geo,
    routes_groups,
    routes_investors_pitches,
    routes_jobs,
    routes_moderation,
    routes_omni,
    routes_pods_bounties,
    routes_programmatic_seo,
    routes_rtc,
    routes_sabha_seo,
    routes_sabha_social,
    routes_search,
    routes_showcase,
    routes_social,
    routes_submit,
    routes_varta,
    routes_varta_seo,
    routes_verify,
)
from .blocking import DEFAULT_BLOCKER
from .config import settings as load_settings
from .ratelimit import RateLimiter
from .repository import PostgresRepository
from .search_index import MeilisearchIndex, NullSearchIndex
from .sse import DemoBridge, HttpScraperBridge

logger = logging.getLogger(__name__)

# services/api/src/api/main.py -> services/api -> services -> repo root
SERVICE_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = Path(__file__).resolve().parents[4]
STATIC_DIR = SERVICE_ROOT / "static"
WEB_DIST_DIR = REPO_ROOT / "apps" / "web" / "dist"
ADMIN_DIST_DIR = REPO_ROOT / "admin" / "dist"
BRAND_DIR = REPO_ROOT / "brand"

# Same-origin + local MapLibre / OSM tile hosts only. No CDN scripts, no remote fonts.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "img-src 'self' data: blob: https:; "
    "media-src 'self' blob:; "
    "style-src 'self' 'unsafe-inline' https://accounts.google.com; "
    "script-src 'self' https://accounts.google.com; "
    "worker-src 'self' blob:; "
    "connect-src 'self' ws: wss: https://accounts.google.com https://tiles.openfreemap.org https://*.openfreemap.org https://tile.openstreetmap.org https://*.tile.openstreetmap.org; "
    "font-src 'self' data:; "
    "frame-src 'self' https://accounts.google.com https://www.youtube-nocookie.com https://www.youtube.com https://www.instagram.com; "
    "object-src 'none'; "
    "base-uri 'none'; "
    "form-action 'self'; "
    "frame-ancestors 'none'"
)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
}


class FreshStaticFiles(StaticFiles):
    """Revalidate every asset so local builds never serve stale bundles."""

    async def get_response(self, path: str, scope):  # type: ignore[override]
        response = await super().get_response(path, scope)
        response.headers["cache-control"] = "no-cache"
        return response


def create_app(**overrides: Any) -> FastAPI:
    config = load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        owns_pool = getattr(app.state, "repository", None) is None
        owns_redis = getattr(app.state, "redis", None) is None

        if owns_pool:
            pool_min = max(1, int(os.environ.get("DB_POOL_MIN", "1")))
            pool_max = max(pool_min, int(os.environ.get("DB_POOL_MAX", "8")))
            pool_kwargs: dict[str, Any] = {"min_size": pool_min, "max_size": pool_max}
            if ":6543" in config.database_url or os.environ.get("PG_BOUNCER", "") == "1":
                # Required for Supabase Transaction Pooler / PgBouncer with multiple K8s pods
                pool_kwargs["statement_cache_size"] = 0
            app.state.pool = await asyncpg.create_pool(config.database_url, **pool_kwargs)
            app.state.repository = PostgresRepository(app.state.pool)
        if owns_redis:
            app.state.redis = redis.from_url(config.redis_url, decode_responses=True)
        if getattr(app.state, "ratelimiter", None) is None:
            app.state.ratelimiter = RateLimiter(app.state.redis, config.search_rate_per_minute)
        if getattr(app.state, "search_index", None) is None:
            if config.meilisearch_url:
                app.state.search_index = MeilisearchIndex(config.meilisearch_url, config.meilisearch_key)
                if owns_pool and await app.state.search_index.health():
                    try:
                        await app.state.search_index.ensure_index()
                        docs = await app.state.repository.index_documents(limit=2000)
                        await app.state.search_index.index(docs)
                    except Exception as exc:  # noqa: BLE001
                        logger.info("startup search sync skipped: %s", exc)
            else:
                app.state.search_index = NullSearchIndex()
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

    app = FastAPI(title="Chanikya API", version="0.2.0", lifespan=lifespan, docs_url="/docs")
    app.state.settings = config
    app.state.blocker = DEFAULT_BLOCKER
    for key, value in overrides.items():
        setattr(app.state, key, value)

    extra_origins = [
        o.strip() for o in os.environ.get("CHANIKYA_CORS_ORIGINS", "").split(",") if o.strip()
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://127.0.0.1:5173",
            "http://localhost:5173",
            "http://127.0.0.1:5174",
            "http://localhost:5174",
            "http://127.0.0.1:5179",
            "http://localhost:5179",
            "https://chanikya.co.in",
            "https://www.chanikya.co.in",
            "https://admin.chanikya.co.in",
            "tauri://localhost",
            "http://tauri.localhost",
            "https://tauri.localhost",
            "capacitor://localhost",
            *extra_origins,
        ],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["authorization", "content-type", "x-admin-token", "x-admin-email"],
    )

    @app.middleware("http")
    async def secure_headers(request: Request, call_next):
        response = await call_next(request)
        for header, value in SECURITY_HEADERS.items():
            response.headers.setdefault(header, value)
        if request.url.path.startswith(("/search", "/pulse", "/stream", "/xray", "/omni", "/api/v1/")):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.exception_handler(ValueError)
    async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    @app.get("/health", tags=["meta"])
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(routes_omni.router)
    app.include_router(routes_discovery.router)
    app.include_router(routes_discovery_prefill.router)
    app.include_router(routes_downloads_contact.router)
    app.include_router(routes_investors_pitches.router)
    app.include_router(routes_admin.router)
    app.include_router(routes_admin_social.router)
    app.include_router(routes_business_site.router)
    app.include_router(routes_business_media.router)
    app.include_router(routes_auth.router)
    app.include_router(routes_verify.router)
    app.include_router(routes_geo.router)
    app.include_router(routes_domains.router)
    app.include_router(routes_circles.router)
    app.include_router(routes_rtc.router)
    app.include_router(routes_sabha_social.router)
    app.include_router(routes_sabha_seo.router)
    app.include_router(routes_social.router)
    app.include_router(routes_varta.router)
    app.include_router(routes_varta_seo.router)
    app.include_router(routes_groups.router)
    app.include_router(routes_search.router)
    app.include_router(routes_submit.router)
    app.include_router(routes_dashboard.router)
    app.include_router(routes_showcase.router)
    app.include_router(routes_pods_bounties.router)
    app.include_router(routes_blocking.router)
    app.include_router(routes_moderation.router)
    app.include_router(routes_catalog.router)
    app.include_router(routes_jobs.router)

    if BRAND_DIR.is_dir():
        app.mount("/brand", FreshStaticFiles(directory=BRAND_DIR), name="brand")

    media_dir = SERVICE_ROOT / "media"
    media_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=media_dir), name="media")

    if (WEB_DIST_DIR / "assets").is_dir():
        app.mount("/assets", FreshStaticFiles(directory=WEB_DIST_DIR / "assets"), name="assets")

    if ADMIN_DIST_DIR.is_dir():
        app.mount("/admin", FreshStaticFiles(directory=ADMIN_DIST_DIR, html=True), name="admin")

    if STATIC_DIR.is_dir():
        app.mount("/static", FreshStaticFiles(directory=STATIC_DIR), name="static")

    app.include_router(routes_programmatic_seo.router)

    @app.get("/", include_in_schema=False)
    async def index(request: Request) -> Any:
        from .slug_guard import extract_subdomain_from_host

        sub = extract_subdomain_from_host(request.headers.get("host"), request.query_params.get("subdomain"))
        if sub.get("mode") == "subdomain" and sub.get("slug"):
            pool = getattr(app.state, "pool", None)
            if pool is not None:
                try:
                    return await routes_programmatic_seo.render_business_ssr(
                        pool,
                        str(sub["slug"]),
                        routes_programmatic_seo._base_url(request),
                    )
                except Exception as exc:  # noqa: BLE001
                    logger.debug("subdomain SSR fallback: %s", exc)
        if (WEB_DIST_DIR / "index.html").is_file():
            return FileResponse(WEB_DIST_DIR / "index.html", media_type="text/html")
        return FileResponse(STATIC_DIR / "index.html", media_type="text/html")

    return app


app = create_app()
