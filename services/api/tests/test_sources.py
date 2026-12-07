"""The source catalogue must never encode an unusable licence policy."""

from __future__ import annotations

from api.main import create_app
from api.sources import SOURCES
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient

ALLOWED_POLICIES = {"metadata", "link_out", "public_domain"}


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_every_source_declares_a_policy_and_licence() -> None:
    for source in SOURCES:
        assert source["policy"] in ALLOWED_POLICIES, source["id"]
        assert source["license"], source["id"]
        assert source["url"].startswith("https://"), source["id"]


def test_no_copyleft_source_is_in_the_catalogue() -> None:
    joined = " ".join(source["license"] for source in SOURCES).upper()
    assert "GPL" not in joined


def test_non_commercial_sources_are_link_out_only() -> None:
    by_id = {source["id"]: source for source in SOURCES}
    for source_id in ("openstax", "mit-ocw"):
        assert by_id[source_id]["policy"] == "link_out"
        assert "NC" in by_id[source_id]["license"]


def test_video_sources_are_never_embedded_with_stripped_ads() -> None:
    youtube = next(source for source in SOURCES if source["id"] == "youtube")
    assert youtube["policy"] == "link_out"
    assert "prohibited" in youtube["note"]


def test_sources_endpoint() -> None:
    body = client().get("/sources").json()
    assert len(body["sources"]) == len(SOURCES)
    assert set(body["policies"]) == ALLOWED_POLICIES
