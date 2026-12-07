"""Tests for Business-only Omni-Search, Google-class suggest, typo auto-correction, and Business AI."""

from __future__ import annotations

from api.main import create_app
from api.omni import parse_omni_query
from api.suggest import correct_query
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


def test_typo_auto_correction_handles_misspelled_business_and_city() -> None:
    corr = correct_query("dentst in bengalru")
    assert corr.was_corrected is True
    assert corr.corrected.lower() == "dentist in bengaluru"

    # Domains, handles, and valid terms stay untouched
    domain = correct_query("koramangala.example")
    assert domain.was_corrected is False
    assert domain.corrected == "koramangala.example"


def test_parse_omni_extracts_city_country_and_category() -> None:
    parsed = parse_omni_query("cnc job work pune")
    assert parsed.city == "Pune"
    assert parsed.country == "IN"
    assert parsed.category_id == "cnc-machining"
    assert parsed.clean_query is None
    assert "business" in parsed.intents


def test_parse_omni_auto_corrects_typos_and_respects_exact() -> None:
    auto = parse_omni_query("dentst in bengalru")
    assert auto.was_corrected is True
    assert auto.city == "Bengaluru"
    assert auto.country == "IN"
    assert auto.category_id == "dentists"

    exact = parse_omni_query("dentst in bengalru", exact=True)
    assert exact.was_corrected is False
    assert exact.corrected_query is None


def test_parse_omni_extracts_area_swap_and_domain_xray() -> None:
    area = parse_omni_query("dentist near koramangala")
    assert area.suburb == "Koramangala"
    assert area.city == "Bengaluru"
    assert area.country == "IN"
    assert area.category_id == "dentists"

    domain = parse_omni_query("koramangala.example")
    assert domain.host == "koramangala.example"
    assert "xray" in domain.intents


def test_suggest_endpoint_returns_correction_and_suggestions() -> None:
    res = client().get("/api/v1/suggest", params={"q": "dentst in bengalru"})
    assert res.status_code == 200
    body = res.json()
    assert body["was_corrected"] is True
    assert body["corrected_query"].lower() == "dentist in bengaluru"
    assert len(body["suggestions"]) >= 1
    assert body["suggestions"][0]["kind"] == "correction"


def test_search_endpoint_auto_corrects_typos() -> None:
    res = client().get("/search", params={"q": "dentst", "country": "IN"})
    assert res.status_code == 200
    body = res.json()
    assert body["was_corrected"] is True
    assert body["corrected_query"] == "dentist"


def test_omni_endpoint_returns_business_intelligence_without_study() -> None:
    response = client().get("/api/v1/omni", params={"q": "koramangala.example"})
    assert response.status_code == 200
    body = response.json()
    assert body["parsed"]["host"] == "koramangala.example"
    assert body["xray"]["found"] is True
    assert body["businesses"]["total"] == 2
    assert "study" not in body
    assert "news" not in body


def test_study_routes_removed() -> None:
    c = client()
    assert c.get("/gurukul/sources").status_code == 404
    assert c.get("/sources").status_code == 404


def test_business_ai_status_and_ask_grounded() -> None:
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


def test_business_ai_action_widgets_and_privacy_refusal() -> None:
    c = client()

    # 1. Jobs mode fee-free job posting widget
    job = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Post a job for CNC Machinist in Pune", "active_mode": "jobs", "theme": "light"},
    )
    assert job.status_code == 200
    jb = job.json()
    assert jb["active_mode"] == "jobs"
    assert jb["persona_label"] == "Business Hiring & Jobs Assistant"
    assert jb["action_widget"]["type"] == "job_form"
    assert jb["action_widget"]["data"]["city"] == "Pune"

    # 2. Business mode inline Location-Based Listing widget
    biz = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Add my shop Narmada Ceramics in Indore", "active_mode": "business", "theme": "light"},
    )
    assert biz.status_code == 200
    bb = biz.json()
    assert bb["action_widget"]["type"] == "business_form"
    assert bb["action_widget"]["data"]["name"] == "Narmada Ceramics"
    assert bb["action_widget"]["data"]["city"] == "Indore"

    # 3. Privacy refusal guard on forbidden IDs
    refused = c.post(
        "/api/v1/buddhi/ask",
        json={"q": "Check my Aadhaar card and PAN card details", "active_mode": "privacy", "theme": "light"},
    )
    assert refused.status_code == 200
    rb = refused.json()
    assert rb["model"] == "chanikya-privacy-guard"
    assert rb["action_widget"] is None
