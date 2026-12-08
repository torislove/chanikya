"""Tests for Zero-AI Subdomain Slug Guard, Subdomain Resolution & Admin Ops API."""

from __future__ import annotations

from api.main import create_app
from api.slug_guard import (
    RESERVED_SLUGS,
    deterministic_editorial_clean,
    extract_subdomain_from_host,
    validate_subdomain_slug,
)
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


def _client() -> TestClient:
    app = create_app(
        repository=FakeRepository(),
        bridge=FakeBridge(),
        ratelimiter=AllowAllLimiter(),
        redis=FakeRedis(),
        pool=None,
    )
    return TestClient(app)


def test_slug_guard_blocks_reserved_and_bad_slugs() -> None:
    for r in ("www", "api", "app", "admin", "sabha", "static", "cdn"):
        assert r in RESERVED_SLUGS
        ok, _, reason = validate_subdomain_slug(r)
        assert not ok and reason

    assert validate_subdomain_slug("ab")[0] is False
    assert validate_subdomain_slug("-bad")[0] is False
    ok, slug, _ = validate_subdomain_slug("Deccan-Roasters.chanikya.co.in")
    assert ok and slug == "deccan-roasters"

    assert extract_subdomain_from_host("www.chanikya.co.in")["mode"] == "apex"
    assert extract_subdomain_from_host("admin.chanikya.co.in")["mode"] == "reserved"
    sub = extract_subdomain_from_host("arjun-coffee.chanikya.co.in")
    assert sub["mode"] == "subdomain" and sub["slug"] == "arjun-coffee"


def test_deterministic_clean_and_admin_zero_ai_endpoints() -> None:
    cleaned = deterministic_editorial_clean("Sri Balaji Mill", "agri_trade", "Guntur", "IN", "   ")
    assert "Sri Balaji Mill" in cleaned
    assert "Guntur, IN" in cleaned

    c = _client()
    me = c.get("/api/v1/admin/me")
    assert me.status_code == 200
    assert me.json()["server"]["localAiRemoved"] is True

    ov = c.get("/api/v1/admin/overview")
    assert ov.status_code == 200
    assert "reservedSlugs" in ov.json()["subdomains"]

    bad = c.post(
        "/api/v1/admin/ingest",
        json={
            "name": "Bad Aadhaar Shop 1234 5678 9012",
            "category": "retail",
            "city": "Pune",
            "country_code": "IN",
        },
    )
    assert bad.status_code == 422

    sub_reserved = c.get("/api/v1/subdomains/resolve/admin")
    assert sub_reserved.status_code == 200
    assert sub_reserved.json()["reserved"] is True