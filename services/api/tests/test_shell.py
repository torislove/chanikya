"""The single server must serve the app shell as well as the API."""

from __future__ import annotations

from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_index_is_served() -> None:
    response = client().get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Chanikya" in response.text


def test_app_js_is_served() -> None:
    response = client().get("/static/js/app.js")
    assert response.status_code == 200
    assert "javascript" in response.headers["content-type"]


def test_every_page_module_exists() -> None:
    for page in ("home", "search", "detail", "study", "news", "add", "settings"):
        assert client().get(f"/static/js/pages/{page}.js").status_code == 200


def test_brand_emblem_is_served() -> None:
    response = client().get("/brand/chanikya-emblem.svg")
    assert response.status_code == 200
    assert response.text.lstrip().startswith("<svg")


def test_api_is_still_reachable_alongside_the_shell() -> None:
    assert client().get("/health").json() == {"status": "ok"}
