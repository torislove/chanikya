"""Owner submission intake (Phase 4 entry point)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from shared_schemas.enums import EntityKind, normalize_country
from shared_schemas.refusals import assert_no_identity_numbers, forbidden_path

router = APIRouter(tags=["submissions"])

MAX_PER_PHONE_PER_DAY = 5


class ContactInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: str = Field(pattern="^(phone|whatsapp|email|website)$")
    value: str = Field(min_length=3, max_length=320)


class SubmissionInput(BaseModel):
    """Strict: unknown keys are refused outright, so no refused field can be stored.

    `business_id` marks a claim of an existing indexed listing rather than a new
    business. `category_id` is free text: an owner is never blocked from listing
    because their category is not in our tree yet.
    """

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=200)
    kind: EntityKind = EntityKind.BUSINESS
    country: str = Field(min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=80)
    category_id: str | None = Field(default=None, max_length=120)
    about: str | None = Field(default=None, max_length=2000)
    contacts: list[ContactInput] = Field(default_factory=list, max_length=10)
    owner_attested: bool = False
    business_id: str | None = Field(
        default=None, pattern=r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    )

    @field_validator("country")
    @classmethod
    def _iso_country(cls, value: str) -> str:
        normalized = normalize_country(value)
        if normalized is None:
            raise ValueError("country must be an ISO 3166-1 alpha-2 code")
        return normalized


@router.post("/submissions", status_code=202)
async def submit(payload: SubmissionInput, request: Request) -> dict[str, Any]:
    if not payload.owner_attested:
        raise HTTPException(status_code=422, detail="owner attestation is required")

    dump = payload.model_dump(mode="json")

    # Defence in depth: the strict model already rejects unknown keys, and this
    # catches a forbidden field class that ever becomes an accepted field.
    refused = forbidden_path(dump)
    if refused is not None:
        raise HTTPException(
            status_code=422,
            detail=f"refused field class present at {refused!r}: never collected or stored",
        )
    for text in (payload.about, payload.name):
        try:
            assert_no_identity_numbers(text)
        except ValueError:
            raise HTTPException(
                status_code=422, detail="submission text contains an identity number"
            ) from None

    phone = None
    for contact in payload.contacts:
        if contact.type in {"phone", "whatsapp"}:
            phone = normalize_phone_or_422(contact.value, payload.country)
            break

    if phone:
        used = await request.app.state.repository.submissions_for_phone(phone)
        if used >= MAX_PER_PHONE_PER_DAY:
            raise HTTPException(
                status_code=429, detail="too many submissions from this number today"
            )

    business_id = payload.business_id
    if business_id and not await request.app.state.repository.business_exists(business_id):
        raise HTTPException(status_code=404, detail="that listing is not in the index")

    submission_id, state = await request.app.state.repository.create_submission(
        dump, phone, business_id
    )
    detail = (
        "Claim received against the existing listing. Review is manual and time-ordered."
        if business_id
        else "Received. Verification is manual and time-ordered; no badge is granted yet."
    )
    return {"id": submission_id, "state": state, "detail": detail}


def normalize_phone_or_422(value: str, country: str) -> str | None:
    from shared_schemas.phones import normalize_phone

    normalized = normalize_phone(value, country)
    if normalized is None:
        raise HTTPException(status_code=422, detail="contact phone is not valid")
    return normalized
