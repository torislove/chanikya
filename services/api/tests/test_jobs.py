"""Karma jobs: scam screening, validation, posting and applying."""

from __future__ import annotations

import pytest
from api.jobs import (
    JobError,
    clean_channel,
    clean_remote,
    clean_salary,
    clean_text,
    screen,
    summary_line,
)
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient

BASE = {
    "title": "Site supervisor",
    "employer_name": "Nexa Industrial Films",
    "description": "Two-day shoot supervision at a plant in Peenya. Safety induction provided.",
    "country": "IN",
    "city": "Bengaluru",
}


def test_fee_to_apply_is_refused() -> None:
    with pytest.raises(JobError, match="charges a fee"):
        screen("Great role. A refundable deposit of 2000 is required before joining.")


def test_identity_number_is_refused() -> None:
    with pytest.raises(JobError, match="never collected"):
        screen("Send your Aadhaar 1234 5678 9012 to the employer")


def test_mlm_bait_is_refused() -> None:
    with pytest.raises(JobError, match="recruitment scheme"):
        screen("Unlimited earning with passive income, build your downline from home")


def test_an_ordinary_post_passes() -> None:
    screen("We need a welder for a fabrication unit. 3 years experience, day shift.")


def test_salary_range_must_be_ordered() -> None:
    with pytest.raises(JobError, match="maximum"):
        clean_salary(90000, 60000, "INR", "month")


def test_salary_needs_currency_and_period() -> None:
    with pytest.raises(JobError, match="currency"):
        clean_salary(50000, None, None, None)
    with pytest.raises(JobError, match="period"):
        clean_salary(50000, None, "INR", None)


def test_salary_absent_is_allowed() -> None:
    salary = clean_salary(None, None, None, None)
    assert salary.minimum is None and salary.currency is None


def test_channel_validation() -> None:
    assert clean_channel("in_app", None) == ("in_app", None)
    assert clean_channel("email", "hr@nexa.test") == ("email", "hr@nexa.test")
    with pytest.raises(JobError):
        clean_channel("email", "not-an-email")
    # Spaces are normalised, not refused: people type numbers with spaces.
    assert clean_channel("whatsapp", "+91 98800 11223") == ("whatsapp", "+919880011223")
    with pytest.raises(JobError):
        clean_channel("whatsapp", "9880011223")
    with pytest.raises(JobError):
        clean_channel("link", "javascript:alert(1)")


def test_remote_needs_country_and_onsite_needs_city() -> None:
    assert clean_remote(True, None, "IN") is True
    with pytest.raises(JobError, match="city"):
        clean_remote(False, None, "IN")


def test_title_bounds() -> None:
    assert clean_text("  Welder  ", "title", 3, 140) == "Welder"
    with pytest.raises(JobError):
        clean_text("ab", "title", 3, 140)


def test_summary_line_is_plain() -> None:
    line = summary_line(
        {
            "title": "Welder",
            "employer_name": "Nexa",
            "city": "Pune",
            "is_remote": False,
            "salary_min": 25000,
            "salary_currency": "INR",
            "salary_period": "month",
        }
    )
    assert line == "Welder at Nexa · Pune · from INR 25,000/month"


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_post_then_list_then_apply() -> None:
    api = client()
    created = api.post("/jobs", json=BASE)
    assert created.status_code == 201
    job_id = created.json()["id"]

    listing = api.get("/jobs", params={"country": "IN", "q": "supervisor"}).json()
    assert listing["total"] == 1
    assert listing["jobs"][0]["id"] == job_id
    assert listing["jobs"][0]["expired"] is False

    applied = api.post(
        f"/jobs/{job_id}/apply",
        json={"applicant_name": "Asha K", "contact": "+919880011223", "message": "I have five years on plant sites."},
    )
    assert applied.status_code == 201
    assert applied.json()["state"] == "received"


def test_fee_post_is_refused_by_the_api() -> None:
    api = client()
    payload = {**BASE, "description": "Apply now. A processing fee of 500 applies for interview slots."}
    response = api.post("/jobs", json=payload)
    assert response.status_code == 422
    assert "fee" in response.json()["detail"]


def test_unknown_field_is_refused() -> None:
    response = client().post("/jobs", json={**BASE, "pan": "ABCDE1234F"})
    assert response.status_code == 422


def test_apply_to_missing_job() -> None:
    response = client().post(
        "/jobs/00000000-0000-0000-0000-000000000000/apply",
        json={"applicant_name": "Asha", "contact": "asha@example.test", "message": "Hello there, interested."},
    )
    assert response.status_code == 404


def test_email_channel_routes_out_of_app() -> None:
    api = client()
    payload = {**BASE, "apply_channel": "email", "apply_value": "hr@nexa.test"}
    job_id = api.post("/jobs", json=payload).json()["id"]
    response = api.post(
        f"/jobs/{job_id}/apply",
        json={"applicant_name": "Asha", "contact": "asha@example.test", "message": "Long enough message."},
    )
    assert response.status_code == 409
    assert "email" in response.json()["detail"]
