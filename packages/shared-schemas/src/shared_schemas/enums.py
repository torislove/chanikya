"""Canonical enums and country handling.

Country is an ISO 3166-1 alpha-2 code, not a five-value enum: the product works
worldwide. The five launch markets have deeper modules — metro boxes, postcode
rules, registry validators — and every other ISO country uses generic rules.
"""

from __future__ import annotations

import re
from enum import StrEnum

ISO_COUNTRY_RE = re.compile(r"^[A-Z]{2}$")

#: Countries with deep Phase 1 modules. GB is labelled "UK" in the UI.
LAUNCH_MARKETS: frozenset[str] = frozenset({"IN", "US", "GB", "AU", "AE"})

MARKET_LABELS: dict[str, str] = {
    "IN": "India",
    "US": "United States",
    "GB": "United Kingdom",
    "AU": "Australia",
    "AE": "UAE",
}

#: Display currency per launch market; elsewhere the currency comes from the market config.
CURRENCY_BY_LAUNCH_MARKET: dict[str, str] = {
    "IN": "INR",
    "US": "USD",
    "GB": "GBP",
    "AU": "AUD",
    "AE": "AED",
}

#: Input aliases accepted from users and legacy records.
COUNTRY_ALIASES: dict[str, str] = {"UK": "GB", "UAE": "AE"}


def normalize_country(value: str | None) -> str | None:
    """Return an ISO 3166-1 alpha-2 code, or None when the shape is wrong.

    Accepts "UK" as a user-facing alias for "GB". The full ISO membership list is
    enforced at the API boundary in Phase 2; this checks shape so every code path
    accepts any country rather than a fixed five.
    """
    if value is None:
        return None
    text = value.strip().upper()
    if not text:
        return None
    text = COUNTRY_ALIASES.get(text, text)
    return text if ISO_COUNTRY_RE.match(text) else None


def is_launch_market(country: str) -> bool:
    """True when deeper localisation modules exist for this country."""
    normalized = normalize_country(country)
    return normalized in LAUNCH_MARKETS


class ContactTrust(StrEnum):
    DIRECT_VERIFIED = "direct_verified"
    PROXY = "proxy"
    UNVERIFIED = "unverified"


class VerificationLevel(StrEnum):
    INDEXED = "indexed"
    SELF_LISTED = "self_listed"
    CONTACT_VERIFIED = "contact_verified"
    DOCUMENT_CHECKED = "document_checked"
    REGISTRY_MATCHED = "registry_matched"


class EntityKind(StrEnum):
    BUSINESS = "business"
    PRACTITIONER = "practitioner"
    BRANCH = "branch"


class RegistryStatus(StrEnum):
    ACTIVE = "active"
    DISSOLVED = "dissolved"
    STRUCK_OFF = "struck_off"
    SUSPENDED = "suspended"
    NOT_FOUND = "not_found"
    UNAVAILABLE = "unavailable"
    UNKNOWN = "unknown"


class SubmissionState(StrEnum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    IN_REVIEW = "in_review"
    NEEDS_INFO = "needs_info"
    DUPLICATE = "duplicate"
    CONTACT_VERIFIED = "contact_verified"
    DOCUMENT_CHECKED = "document_checked"
    REGISTRY_MATCHED = "registry_matched"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class ModerationState(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    ESCALATED = "escalated"


class MediaState(StrEnum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    PENDING_REVIEW = "pending_review"
    PUBLISHED = "published"
    REJECTED = "rejected"
    DELETED = "deleted"


class ClaimState(StrEnum):
    OPEN = "open"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    DISPUTED = "disputed"
    TRANSFERRED = "transferred"


class ProofClass(StrEnum):
    CONTACT_OTP = "contact_otp"
    DOMAIN_CONTROL = "domain_control"
    REGISTRY_DOCUMENT = "registry_document"
    STOREFRONT_PHOTO = "storefront_photo"
    PROFESSIONAL_MEMBERSHIP = "professional_membership"


#: Higher is stronger. Ranking and display read this, never string comparison.
VERIFICATION_ORDER: dict[VerificationLevel, int] = {
    VerificationLevel.INDEXED: 0,
    VerificationLevel.SELF_LISTED: 1,
    VerificationLevel.CONTACT_VERIFIED: 2,
    VerificationLevel.DOCUMENT_CHECKED: 3,
    VerificationLevel.REGISTRY_MATCHED: 4,
}

#: Trust ordering for choosing a primary contact (lower is better).
TRUST_ORDER: dict[ContactTrust, int] = {
    ContactTrust.DIRECT_VERIFIED: 0,
    ContactTrust.PROXY: 1,
    ContactTrust.UNVERIFIED: 2,
}
