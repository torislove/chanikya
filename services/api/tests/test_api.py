from __future__ import annotations

from api.main import create_app
from fakes import AllowAllLimiter, DenyAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


def client(repository=None, limiter=None) -> TestClient:
    return TestClient(
        create_app(
            repository=repository or FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=limiter or AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_health() -> None:
    assert client().get("/health").json() == {"status": "ok"}


def test_search_returns_cards_with_distance() -> None:
    response = client().get("/search", params={"q": "diagnostic", "country": "IN"})
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert body["total"] == 2
    assert body["cards"][0]["distance_m"] == 1200.0


def test_search_rejects_bad_country_length() -> None:
    assert client().get("/search", params={"country": "IND"}).status_code == 422


def test_search_rejects_bad_mode() -> None:
    assert client().get("/search", params={"mode": "sponsored"}).status_code == 422


def test_search_rate_limited() -> None:
    assert client(limiter=DenyAllLimiter()).get("/search").status_code == 429


def test_business_not_found() -> None:
    assert client().get("/businesses/nope").status_code == 404


def test_business_found() -> None:
    from fakes import CARD_ROW

    response = client().get(f"/businesses/{CARD_ROW['id']}")
    assert response.status_code == 200
    assert response.json()["name"] == "Koramangala Diagnostics"


def test_csv_export_has_content_disposition() -> None:
    response = client().get("/export/csv", params={"q": "diagnostic"})
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    assert response.text.startswith("name,")


def test_vcf_export() -> None:
    response = client().get("/export/vcf")
    assert response.status_code == 200
    assert "BEGIN:VCARD" in response.text


def test_submission_requires_attestation() -> None:
    payload = {"name": "New Clinic", "country": "IN", "owner_attested": False}
    assert client().post("/submissions", json=payload).status_code == 422


def test_submission_refuses_identity_key() -> None:
    payload = {
        "name": "New Clinic",
        "country": "IN",
        "owner_attested": True,
        "pan_number": "ABCDE1234F",
    }
    response = client().post("/submissions", json=payload)
    assert response.status_code == 422


def test_submission_refuses_identity_number_in_text() -> None:
    payload = {
        "name": "New Clinic",
        "country": "IN",
        "owner_attested": True,
        "about": "My Aadhaar is 1234 5678 9012",
    }
    assert client().post("/submissions", json=payload).status_code == 422


def test_submission_accepts_valid_payload() -> None:
    repository = FakeRepository()
    payload = {
        "name": "New Clinic",
        "country": "IN",
        "city": "Pune",
        "owner_attested": True,
        "contacts": [{"type": "phone", "value": "+919800000009"}],
    }
    response = client(repository=repository).post("/submissions", json=payload)
    assert response.status_code == 202
    assert response.json()["state"] == "submitted"
    assert repository.submissions[0][1] == "+919800000009"


def test_submission_rejects_bad_phone() -> None:
    payload = {
        "name": "New Clinic",
        "country": "IN",
        "owner_attested": True,
        "contacts": [{"type": "phone", "value": "12345"}],
    }
    assert client().post("/submissions", json=payload).status_code == 422


def test_submission_daily_limit() -> None:
    repository = FakeRepository()
    repository.phone_counts["+919800000009"] = 5
    payload = {
        "name": "New Clinic",
        "country": "IN",
        "owner_attested": True,
        "contacts": [{"type": "phone", "value": "+919800000009"}],
    }
    assert client(repository=repository).post("/submissions", json=payload).status_code == 429


def test_markets_is_labelled_simulated() -> None:
    body = client().get("/markets").json()
    assert body["simulated"] is True
    assert "NIFTY50" in body["tickers"]
    assert "USDINR" in body["tickers"]


def test_markets_are_deterministic_for_the_same_bucket() -> None:
    from api.markets import build_snapshot

    first = build_snapshot()
    second = build_snapshot()
    assert first.tickers == second.tickers


def test_news_endpoint() -> None:
    body = client().get("/news", params={"country": "IN"}).json()
    assert body[0]["headline"].startswith("Sensex")


def test_pulse_endpoint() -> None:
    body = client().get("/pulse").json()
    assert body["businesses"] == 2
    assert body["top_cities"][0]["city"] == "Bengaluru"


def test_stream_emits_start_card_and_done() -> None:
    with client().stream("GET", "/stream", params={"q": "diagnostic"}) as response:
        assert response.status_code == 200
        text = "".join(response.iter_text())
    assert "event: start" in text
    assert "event: card" in text
    assert "event: done" in text
    assert '"source": "demo"' in text


def test_xray_finds_domain_and_rejects_private_host() -> None:
    ok = client().get("/xray", params={"host": "https://koramangala.example/about"})
    assert ok.status_code == 200
    assert ok.json()["found"] is True
    assert ok.json()["business"]["name"] == "Koramangala Diagnostics"
    assert client().get("/xray", params={"host": "127.0.0.1"}).status_code == 422


def test_business_detail_returns_contacts_and_registries() -> None:
    from fakes import CARD_ROW

    response = client().get(f"/businesses/{CARD_ROW['id']}/detail")
    assert response.status_code == 200
    body = response.json()
    assert body["card"]["id"] == CARD_ROW["id"]
    assert len(body["contacts"]) == 1
    assert body["registries"][0]["authority"] == "gstin"


def test_categories_include_all_pillars() -> None:
    body = client().get("/categories").json()
    assert body["count"] >= 80
    assert len(body["pillars"]) >= 14
