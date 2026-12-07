"""Karma jobs API: post, browse, read, apply.

Anyone may post and anyone may apply without an account. Verification raises the
badge and the ordering; it never gates posting. Nothing here accepts a paid slot.
"""

from __future__ import annotations

import math
import re

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from .jobs import (
    JOB_TYPES,
    JobError,
    clean_channel,
    clean_optional,
    clean_remote,
    clean_salary,
    clean_text,
    clean_url,
    is_expired,
    lane_for_job,
    screen,
    summary_line,
)

router = APIRouter(tags=["jobs"])

PAGE_MAX = 50


class JobInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=3, max_length=140)
    employer_name: str = Field(min_length=2, max_length=120)
    category_id: str | None = Field(default=None, max_length=120)
    description: str = Field(min_length=20, max_length=4000)
    country: str = Field(min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=80)
    postcode: str | None = Field(default=None, max_length=16)
    is_remote: bool = False
    job_type: str = "full_time"
    salary_min: int | None = Field(default=None, ge=0, le=1_000_000_000)
    salary_max: int | None = Field(default=None, ge=0, le=1_000_000_000)
    salary_currency: str | None = Field(default=None, max_length=3)
    salary_period: str | None = Field(default=None, max_length=8)
    experience_min: int | None = Field(default=None, ge=0, le=60)
    apply_channel: str = "in_app"
    apply_value: str | None = Field(default=None, max_length=400)
    poster_phone: str | None = Field(default=None, max_length=20)


class ApplyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    applicant_name: str = Field(min_length=2, max_length=120)
    contact: str = Field(min_length=5, max_length=200)
    message: str = Field(min_length=10, max_length=3000)
    portfolio_url: str | None = Field(default=None, max_length=300)


def _job_row(row) -> dict:
    data = dict(row)
    for key in ("location", "distance_m"):
        data.pop(key, None)
    data["expires_at"] = data["expires_at"].isoformat() if data.get("expires_at") else None
    data["created_at"] = data["created_at"].isoformat() if data.get("created_at") else None
    data["summary"] = summary_line(data)
    data["expired"] = is_expired(data)
    data["lane"] = lane_for_job(data)
    return data


@router.get("/jobs")
async def list_jobs(
    request: Request,
    q: str | None = Query(default=None, max_length=120),
    country: str | None = Query(default=None, max_length=2),
    city: str | None = Query(default=None, max_length=80),
    category: str | None = Query(default=None, max_length=120),
    job_type: str | None = Query(default=None, max_length=20),
    lane: str | None = Query(default=None, pattern="^(student|trades|pro)$"),
    remote: bool | None = None,
    limit: int = Query(default=20, ge=1, le=PAGE_MAX),
    offset: int = Query(default=0, ge=0),
) -> dict:
    if job_type and job_type not in JOB_TYPES:
        raise HTTPException(status_code=422, detail="unknown job type")
    rows, total = await request.app.state.repository.list_jobs(
        q=q,
        country=country.upper() if country else None,
        city=city,
        category=category,
        job_type=job_type,
        remote=remote,
        limit=PAGE_MAX if lane else limit,
        offset=0 if lane else offset,
    )
    items = [_job_row(row) for row in rows]
    if lane:
        items = [item for item in items if item["lane"] == lane][offset : offset + limit]
        total = len(items)
    return {
        "total": total,
        "count": len(items),
        "limit": limit,
        "offset": offset,
        "jobs": items,
        "detail": "Newest first. Verification and completeness order ties; position is never sold.",
    }


@router.get("/jobs/{job_id}")
async def get_job(job_id: str, request: Request) -> dict:
    row = await request.app.state.repository.job(job_id)
    if row is None:
        raise HTTPException(status_code=404, detail="no such job")
    return _job_row(row)


@router.post("/jobs", status_code=201)
async def create_job(payload: JobInput, request: Request) -> dict:
    try:
        title = clean_text(payload.title, "title", 3, 140)
        employer = clean_text(payload.employer_name, "employer name", 2, 120)
        description = clean_text(payload.description, "description", 20, 4000)
        country = payload.country.strip().upper()
        if not re.fullmatch(r"[A-Z]{2}", country):
            raise JobError("country must be a two-letter ISO code")
        city = clean_optional(payload.city, 80)
        remote = clean_remote(payload.is_remote, city, country)
        if payload.job_type not in JOB_TYPES:
            raise JobError("job type must be full_time, part_time, contract, internship or gig")
        salary = clean_salary(
            payload.salary_min, payload.salary_max, payload.salary_currency, payload.salary_period
        )
        channel, value = clean_channel(payload.apply_channel, payload.apply_value)
        # Screen the whole post, not each field: a fee in the description is the same scam.
        screen(" ".join(filter(None, [title, employer, description, payload.apply_value])))
    except JobError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    phone = (payload.poster_phone or "").strip() or None
    if phone and not re.fullmatch(r"\+[1-9][0-9]{6,14}", phone):
        raise HTTPException(status_code=422, detail="poster phone must be in international format")

    job_id = await request.app.state.repository.create_job(
        {
            "title": title,
            "employer_name": employer,
            "category_id": clean_optional(payload.category_id, 120),
            "description": description,
            "country": country,
            "city": city,
            "postcode": clean_optional(payload.postcode, 16),
            "is_remote": remote,
            "job_type": payload.job_type,
            "salary_min": salary.minimum,
            "salary_max": salary.maximum,
            "salary_currency": salary.currency,
            "salary_period": salary.period,
            "experience_min": payload.experience_min,
            "apply_channel": channel,
            "apply_value": value,
            "poster_phone": phone,
        }
    )
    return {
        "id": job_id,
        "state": "unverified",
        "detail": (
            "Live now. Verify your phone to raise the badge; verification changes the badge, "
            "never the ability to post."
        ),
    }


@router.post("/jobs/{job_id}/apply", status_code=201)
async def apply(job_id: str, payload: ApplyInput, request: Request) -> dict:
    job = await request.app.state.repository.job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="no such job")
    if is_expired(job) or not job.get("is_live"):
        raise HTTPException(status_code=410, detail="this job has closed")
    if job["apply_channel"] != "in_app":
        raise HTTPException(
            status_code=409,
            detail=f"this employer takes applications by {job['apply_channel']}: {job['apply_value']}",
        )
    try:
        name = clean_text(payload.applicant_name, "name", 2, 120)
        contact = clean_text(payload.contact, "contact", 5, 200)
        message = clean_text(payload.message, "message", 10, 3000)
        portfolio = clean_url(payload.portfolio_url)
        screen(message)
    except JobError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    application_id = await request.app.state.repository.create_application(
        job_id, {"applicant_name": name, "contact": contact, "message": message, "portfolio_url": portfolio}
    )
    return {
        "id": application_id,
        "state": "received",
        "detail": "Sent to the employer. Chanikya keeps no copy for resale and takes no commission.",
    }


@router.get("/jobs/meta/filters")
async def filters() -> dict:
    return {
        "job_types": [
            {"id": "full_time", "label": "Full time"},
            {"id": "part_time", "label": "Part time"},
            {"id": "contract", "label": "Contract"},
            {"id": "internship", "label": "Internship"},
            {"id": "gig", "label": "Gig / one-off"},
        ],
        "verification": [
            {"id": "unverified", "label": "New poster", "detail": "Posted, not yet verified."},
            {"id": "contact_verified", "label": "Contact verified", "detail": "Phone confirmed by OTP."},
            {"id": "employer_verified", "label": "Employer verified", "detail": "Domain or registry confirmed."},
        ],
        "rules": [
            "A job that charges a fee to apply cannot be posted.",
            "No PAN, Aadhaar, SSN, passport or bank details, anywhere.",
            "Every post expires; renew to keep it listed.",
            "Position is never sold. Ordering is verification, completeness and recency.",
        ],
        "radius_km": [1, 3, 10, 25],
        "page_max": PAGE_MAX,
        "pages": math.ceil(1),
    }
