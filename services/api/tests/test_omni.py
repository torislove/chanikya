"""Tests for /api/v1/omni intelligent parsing and Buddhi grounded AI responses."""

from __future__ import annotations

from api.main import create_app
from api.omni import parse_omni_query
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


def test_parse_omni_extracts_city_country_and_category() -> None:
    parsed = parse_omni_query("cnc job work pune")
    assert parsed.city == "Pune"
    assert parsed.country == "IN"
    assert parsed.category_id == "cnc-machining"
    assert parsed.clean_query is None
    assert "business" in parsed.intents


def test_parse_omni_extracts_area_swap_and_domain_xray() -> None:
    area = parse_omni_query("dentist near koramangala")
    assert area.city == "Bengaluru"
    assert area.country == "IN"
    assert area.category_id == "dentists"

    domain = parse_omni_query("koramangala.example")
    assert domain.host == "koramangala.example"
    assert "xray" in domain.intents


def test_omni_endpoint_returns_parallel_intelligence() -> None:
    response = client().get("/api/v1/omni", params={"q": "koramangala.example"})
    assert response.status_code == 200
    body = response.json()
    assert body["parsed"]["host"] == "koramangala.example"
    assert body["xray"]["found"] is True
    assert body["businesses"]["total"] == 2


def test_buddhi_status_and_ask_grounded() -> None:
    c = client()
    status = c.get("/api/v1/buddhi/status")
    assert status.status_code == 200
    assert status.json()["grounded_backend"] == "ready"

    ask = c.post("/api/v1/buddhi/ask", json={"q": "dentist in koramangala"})
    assert ask.status_code == 200
    body = ask.json()
    assert "Koramangala Diagnostics" in body["summary"]
    assert body["speech_text"]
    assert len(body["followups"]) >= 1

    followup = c.post(
        "/api/v1/buddhi/ask",
        json={
            "q": "Which ones have WhatsApp?",
            "history": [
                {"role": "user", "content": "dentist in koramangala"},
                {"role": "assistant", "content": body["summary"]},
            ],
        },
    )
    assert followup.status_code == 200
    assert "+919800000001" in followup.json()["summary"]


def test_job_lane_classification() -> None:
    from api.jobs import lane_for_job

    assert lane_for_job({"title": "Summer Software Intern", "job_type": "internship", "description": "Learn Python"}) == "student"
    assert lane_for_job({"title": "CNC Machine Operator", "job_type": "full_time", "description": "Day shift factory"}) == "trades"
    assert lane_for_job({"title": "Senior Structural Engineer", "job_type": "contract", "is_remote": True, "description": "CAD audit"}) == "pro"


def test_buddhi_theme_scoping_action_widgets_and_refusal() -> None:
    c = client()

    # 1. Karya mode Patra ATS Resume widget
    patra = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Build my Patra ATS resume for React intern", "active_mode": "karya", "theme": "karmakshetra"},
    )
    assert patra.status_code == 200
    pb = patra.json()
    assert pb["active_mode"] == "karya"
    assert pb["persona_label"].startswith("Kārya")
    assert pb["action_widget"]["type"] == "patra_resume"
    assert "React" in pb["action_widget"]["data"]["skills"]

    # 2. Artha mode inline Add Business widget ("Add my shop <Name> in <City>")
    biz = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Add my shop Narmada Ceramics in Indore", "active_mode": "artha", "theme": "pataliputra"},
    )
    assert biz.status_code == 200
    bb = biz.json()
    assert bb["action_widget"]["type"] == "business_form"
    assert bb["action_widget"]["data"]["name"] == "Narmada Ceramics"
    assert bb["action_widget"]["data"]["city"] == "Indore"

    # 3. Kavacha refusal guard on forbidden IDs
    refused = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Check my Aadhaar card and PAN card details", "active_mode": "kavacha", "theme": "vajra"},
    )
    assert refused.status_code == 200
    rb = refused.json()
    assert rb["model"] == "buddhi-kavacha-guard"
    assert rb["action_widget"] is None

