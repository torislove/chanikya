"""Pydantic models for the unified B2B/B2C entity.

`extra="forbid"` is deliberate: an unexpected key is refused rather than stored,
which is how the refusal list is enforced at the API boundary.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from . import refusals
from .enums import ContactTrust, EntityKind, VerificationLevel, normalize_country


class GeoPoint(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Location(BaseModel):
    model_config = ConfigDict(extra="forbid")

    country: str
    city: str | None = None
    metro: str | None = None
    suburb: str | None = None
    admin_area: str | None = None
    postcode: str | None = None
    address_line: str | None = None
    landmark: str | None = None
    point: GeoPoint

    @field_validator("country")
    @classmethod
    def _iso_country(cls, value: str) -> str:
        normalized = normalize_country(value)
        if normalized is None:
            raise ValueError("country must be an ISO 3166-1 alpha-2 code")
        return normalized


class ContactChannel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: str = Field(pattern="^(phone|whatsapp|email|website)$")
    value: str = Field(min_length=3, max_length=320)
    trust: ContactTrust = ContactTrust.UNVERIFIED
    source: str = "owner"
    is_primary: bool = False


class RegistryRef(BaseModel):
    model_config = ConfigDict(extra="forbid")

    authority: str
    identifier: str
    identifier_class: str | None = None
    status: str = "unknown"
    checked_at: datetime | None = None
    lookup_url: str | None = None


class BusinessRecord(BaseModel):
    """One submitted or seeded business, validated before it reaches the database."""

    model_config = ConfigDict(extra="forbid")

    kind: EntityKind = EntityKind.BUSINESS
    name: str = Field(min_length=1, max_length=200)
    name_local: str | None = None
    description_owner: str | None = Field(default=None, max_length=2000)
    category_id: str | None = None
    location: Location
    contacts: list[ContactChannel] = Field(default_factory=list)
    registry: list[RegistryRef] = Field(default_factory=list)
    verification_level: VerificationLevel = VerificationLevel.SELF_LISTED

    @model_validator(mode="after")
    def _refuse_identity_numbers(self) -> BusinessRecord:
        refusals.assert_no_identity_numbers(self.description_owner)
        for contact in self.contacts:
            if contact.type == "email":
                refusals.assert_no_identity_numbers(contact.value)
        return self

    def primary_contact(self) -> ContactChannel | None:
        for contact in self.contacts:
            if contact.is_primary:
                return contact
        return self.contacts[0] if self.contacts else None


class ProofRecord(BaseModel):
    """Evidence metadata only. Never the document itself."""

    model_config = ConfigDict(extra="forbid")

    proof_class: str
    identifier_class: str | None = None
    evidence_hash: str = Field(min_length=16, max_length=128)
    outcome: str = Field(pattern="^(passed|failed|unavailable)$")
    checker: str | None = None
    checked_at: datetime | None = None
