"""Karma jobs: validation and the rules that keep the board usable.

A job board that accepts anything becomes a scam list within a week, so the
validators below refuse the patterns that define predatory postings — fees to
apply, deposits, identity numbers — without refusing unusual trades, cities or
employers. Nothing here checks whether a category is "known": it never is.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .showcase import refusal_in_text, safe_public_url

MAX_SALARY = 1_000_000_000

# Paying to get a job is the oldest job scam. These phrases are refused outright.
FEE_PATTERNS = (
    "registration fee",
    "registration fees",
    "security deposit",
    "refundable deposit",
    "pay to apply",
    "application fee",
    "training fee",
    "processing fee",
    "joining fee",
    "visa fee",
    "pay a fee",
    "deposit required",
)

MLM_PATTERNS = (
    "downline",
    "join my team",
    "passive income",
    "unlimited earning",
    "no experience needed earn",
    "work from home earn daily",
)

JOB_TYPES = {"full_time", "part_time", "contract", "internship", "gig"}
PERIODS = {"month", "year", "day", "hour"}
CHANNELS = {"in_app", "email", "whatsapp", "link"}


class JobError(ValueError):
    """A refusal with a message safe to show the poster."""


@dataclass(frozen=True)
class Salary:
    minimum: int | None
    maximum: int | None
    currency: str | None
    period: str | None


def clean_text(value: str | None, field: str, low: int, high: int) -> str:
    text = re.sub(r"\s+", " ", value or "").strip()
    if not (low <= len(text) <= high):
        raise JobError(f"{field} must be between {low} and {high} characters")
    return text


def clean_optional(value: str | None, high: int) -> str | None:
    text = (value or "").strip()
    if not text:
        return None
    if len(text) > high:
        raise JobError(f"value is longer than {high} characters")
    return text


def screen(text: str) -> None:
    """Refuse identity numbers, fees to apply and MLM bait anywhere in the post."""
    refused = refusal_in_text(text)
    if refused:
        raise JobError(f"{refused} is never collected or stored")
    lowered = text.lower()
    for phrase in FEE_PATTERNS:
        if phrase in lowered:
            raise JobError(
                "a job that charges a fee to apply cannot be posted: paying for work is a scam signal"
            )
    for phrase in MLM_PATTERNS:
        if phrase in lowered:
            raise JobError("this reads as a recruitment scheme; describe the actual role and employer")


def clean_salary(
    minimum: int | None,
    maximum: int | None,
    currency: str | None,
    period: str | None,
) -> Salary:
    if minimum is None and maximum is None:
        return Salary(None, None, None, None)
    for value in (minimum, maximum):
        if value is not None and not (0 <= value <= MAX_SALARY):
            raise JobError("salary must be a non-negative number of whole currency units")
    if minimum is not None and maximum is not None and maximum < minimum:
        raise JobError("salary maximum must be greater than or equal to the minimum")
    code = (currency or "").strip().upper()
    if len(code) != 3 or not code.isalpha():
        raise JobError("salary needs a three-letter currency code, for example INR or USD")
    if (period or "") not in PERIODS:
        raise JobError("salary period must be month, year, day or hour")
    return Salary(minimum, maximum, code, period)


def clean_channel(channel: str, value: str | None) -> tuple[str, str | None]:
    if channel not in CHANNELS:
        raise JobError("apply channel must be in_app, email, whatsapp or link")
    if channel == "in_app":
        return channel, None
    cleaned = (value or "").strip()
    if not cleaned:
        raise JobError("that apply channel needs a destination")
    if channel == "email" and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]{2,}", cleaned):
        raise JobError("enter a valid email address")
    if channel == "whatsapp":
        # People type numbers with spaces; store the wa.me form so the link works.
        compact = re.sub(r"[\s()-]", "", cleaned)
        if not re.fullmatch(r"\+[1-9][0-9]{6,14}", compact):
            raise JobError("WhatsApp needs an international number, for example +919880011223")
        cleaned = compact
    if channel == "link":
        try:
            cleaned = safe_public_url(cleaned)
        except ValueError as error:
            raise JobError(str(error)) from error
    return channel, cleaned


def clean_remote(is_remote: bool, city: str | None, country: str) -> bool:
    if is_remote and not country:
        raise JobError("remote jobs still need a country, so location filters stay honest")
    if not is_remote and not city:
        raise JobError("add a city, or mark the role as remote")
    return is_remote


def clean_url(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return safe_public_url(value)
    except ValueError as error:
        raise JobError(str(error)) from error


def summary_line(job: dict) -> str:
    """One honest line: role, employer, place, pay — never an embellishment."""
    parts = [job["title"], "at", job["employer_name"]]
    if job.get("is_remote"):
        parts.append("· Remote")
    elif job.get("city"):
        parts.extend(["·", job["city"]])
    if job.get("salary_min"):
        amount = job["salary_min"]
        parts.append(f"· from {job.get('salary_currency', '')} {amount:,}/{job.get('salary_period', '')}")
    return " ".join(str(part) for part in parts)


def is_expired(job: dict) -> bool:
    expires = job.get("expires_at")
    if not expires:
        return False
    from datetime import UTC, datetime

    moment = expires if isinstance(expires, datetime) else datetime.fromisoformat(str(expires))
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment < datetime.now(UTC)


_PRO_CUES = (
    "engineer", "developer", "software", "architect", "designer", "accountant",
    "chartered", "cpa", "lawyer", "advocate", "analyst", "consultant", "manager",
    "scientist", "researcher", "devops", "ui/ux",
)
_STUDENT_CUES = (
    "intern", "internship", "trainee", "apprentice", "fresher", "graduate",
    "student", "campus", "fellow", "junior",
)


def lane_for_job(job: dict) -> str:
    """Distinguish jobs clearly into student, trades, or pro lanes."""
    jtype = str(job.get("job_type") or "")
    text = f"{job.get('title', '')} {job.get('category_id', '')} {job.get('description', '')}".lower()
    if jtype == "internship" or any(cue in text for cue in _STUDENT_CUES):
        return "student"
    if job.get("is_remote") or jtype == "contract" or any(cue in text for cue in _PRO_CUES):
        return "pro"
    return "trades"
