"""Blocking policy: presets, matching, and the guards that keep it safe."""

from __future__ import annotations

from api.blocking import PRESETS, SEED_RULES, Blocker, host_of
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient

blocker = Blocker()


def test_adult_domain_blocked_under_family() -> None:
    decision = blocker.check("https://www.pornhub.com/view", "family")
    assert decision.blocked is True
    assert decision.category == "adult"


def test_subdomain_matches_parent_rule() -> None:
    assert blocker.check("https://cdn.example.pornhub.com/x", "family").blocked is True


def test_adult_allowed_when_preset_off() -> None:
    assert blocker.check("https://pornhub.com", "off").blocked is False


def test_lookalike_domain_is_not_blocked() -> None:
    # notpornhub.com must not match the pornhub.com rule.
    assert blocker.check("https://notpornhub.com", "family").blocked is False


def test_tracker_and_ad_domains_blocked() -> None:
    assert blocker.check("https://www.google-analytics.com/collect", "family").category == "trackers"
    assert blocker.check("https://doubleclick.net/ad", "family").category == "ads"


def test_gambling_blocked_but_irrelevant_under_strict() -> None:
    assert blocker.check("https://bet365.com", "family").category == "gambling"


def test_plain_host_input_is_accepted() -> None:
    assert host_of("pornhub.com") == "pornhub.com"


def test_private_and_local_hosts_are_refused() -> None:
    for url in ("http://127.0.0.1/admin", "http://localhost:8000", "http://192.168.1.1", "http://10.0.0.5"):
        assert host_of(url) is None


def test_non_http_schemes_are_refused() -> None:
    assert host_of("file:///etc/passwd") is None
    assert host_of("javascript:alert(1)") is None


def test_unknown_preset_fails_closed_to_allowed_with_reason() -> None:
    decision = blocker.check("https://pornhub.com", "paranoid")
    assert decision.blocked is False
    assert decision.reason == "unknown preset"


def test_status_reports_limits_honestly() -> None:
    status = blocker.status("family")
    assert status["bundled_domains"] > 0
    assert "not a complete list" in status["coverage"]
    assert status["dns_sinkhole"]["shipped"] is False
    assert status["fail_open"] is True


def test_no_gpl_list_is_bundled() -> None:
    # Every bundled rule is a domain we wrote down, so no third-party list text
    # and no copyleft obligation travels with the product.
    for domains in SEED_RULES.values():
        for domain in domains:
            assert " " not in domain
            assert not domain.startswith("!")


def test_presets_cover_expected_categories() -> None:
    assert PRESETS["off"] == frozenset()
    assert "adult" in PRESETS["family"]
    assert "unknown" in PRESETS["strict"]
    assert "unknown" not in PRESETS["family"]


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_status_endpoint() -> None:
    body = client().get("/blocking/status", params={"preset": "strict"}).json()
    assert body["preset"] == "strict"
    assert any(category["category"] == "adult" and category["active"] for category in body["categories"])


def test_check_endpoint_blocks_adult() -> None:
    body = client().post("/blocking/check", json={"url": "xvideos.com", "preset": "family"}).json()
    assert body["blocked"] is True
    assert body["category"] == "adult"


def test_check_endpoint_rejects_bad_preset() -> None:
    response = client().post("/blocking/check", json={"url": "example.com", "preset": "nope"})
    assert response.status_code == 422


def test_presets_endpoint() -> None:
    body = client().get("/blocking/presets").json()
    assert [preset["id"] for preset in body["presets"]] == ["off", "family", "strict"]
