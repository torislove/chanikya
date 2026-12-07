"""Showcase validation and small helpers.

Pure functions so they can be tested without a database.
"""

from __future__ import annotations

import hashlib
import ipaddress
import re
from urllib.parse import urlsplit

from shared_schemas.refusals import identity_value_in_text

HANDLE_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{2,39}$")
DOMAIN_RE = re.compile(r"^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$")

LINK_KINDS = frozenset(
    {"linkedin", "github", "behance", "dribbble", "x", "orcid", "website", "youtube", "other"}
)
ALLOWED_IMAGE_TYPES = frozenset({"image/jpeg", "image/png", "image/webp", "image/gif"})
MAX_UPLOAD_BYTES = 20 * 1024 * 1024


class ShowcaseError(ValueError):
    """A user-facing validation failure."""


def clean_handle(value: str) -> str:
    handle = (value or "").strip().lower().lstrip("@")
    if not HANDLE_RE.match(handle):
        raise ShowcaseError("handle must be 3-40 characters: lowercase letters, digits, - or _")
    return handle


def clean_domain(value: str) -> str:
    domain = (value or "").strip().lower().rstrip(".")
    if domain.startswith(("http://", "https://")):
        domain = urlsplit(domain).hostname or ""
    if not DOMAIN_RE.match(domain) or "." not in domain:
        raise ShowcaseError("that is not a valid domain")
    if domain.endswith((".local", ".internal", ".localhost")):
        raise ShowcaseError("internal domains cannot be claimed")
    return domain


def safe_public_url(value: str) -> str:
    """Only https links to public hosts, so a profile cannot point at a LAN address."""
    text = (value or "").strip()
    parts = urlsplit(text)
    if parts.scheme != "https":
        raise ShowcaseError("links must start with https://")
    host = parts.hostname or ""
    if not host or "." not in host:
        raise ShowcaseError("link host is not valid")
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return text
    if address.is_private or address.is_loopback or address.is_link_local:
        raise ShowcaseError("links cannot point at private addresses")
    return text


def refusal_in_text(*values: str | None) -> str | None:
    """Return the identity-number class found in user text, if any."""
    for value in values:
        hit = identity_value_in_text(value)
        if hit:
            return hit
    return None


# Filename screening. Content detection is impossible for an arbitrary PDF, so the
# upload boundary refuses obvious document classes by name and routes the rest to
# review. Nothing unapproved is ever public.
DOCUMENT_TOKENS: dict[str, tuple[str, ...]] = {
    "aadhaar": ("aadhaar", "aadhar", "uidai"),
    "pan card": ("pan card", "pancard", "pan-card"),
    "passport": ("passport",),
    "national id": ("national id", "emirates id", "ssn", "social security", "tfn"),
    "bank document": ("bank statement", "cheque", "check book", "ifsc", "iban", "cvv"),
    "identity document": ("id card", "identity card", "voter id", "driving licence", "driver license"),
}


def document_like(filename: str | None) -> str | None:
    """Return the document class a filename claims to be, or None."""
    text = (filename or "").lower().replace("_", " ")
    for label, tokens in DOCUMENT_TOKENS.items():
        if any(token in text for token in tokens):
            return label
    return None


def fingerprint(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def storage_key(digest: str, extension: str) -> str:
    return f"{digest[:2]}/{digest}.{extension}"
