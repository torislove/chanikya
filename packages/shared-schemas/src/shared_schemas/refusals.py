"""The refusal list.

These fields are never collected, stored or displayed. Matching splits a key on
non-alphanumeric characters *including underscores* and compares whole tokens,
so `company_pan` and `passport_number` are refused while `company` is not.
"""

from __future__ import annotations

import re
from typing import Any

FORBIDDEN_TOKENS = frozenset(
    {
        "pan",
        "aadhaar",
        "aadhar",
        "ssn",
        "tfn",
        "emirates_id",
        "passport",
        "iban",
        "ifsc",
        "account_number",
        "bank_account",
        "routing_number",
        "customer_list",
        "employee_mobile",
        "social_security_number",
        "tax_file_number",
    }
)

FORBIDDEN_COMPOUNDS = frozenset({"social_security_number", "tax_file_number", "emirates_id"})

#: Free-text patterns that look like an identity number in a description or note.
IDENTITY_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b"), "a PAN-shaped value"),
    (re.compile(r"\b[0-9]{4}\s[0-9]{4}\s[0-9]{4}\b"), "an Aadhaar-shaped value"),
    (re.compile(r"\b[0-9]{3}-[0-9]{2}-[0-9]{4}\b"), "an SSN-shaped value"),
    (re.compile(r"\b784-[0-9]{4}-[0-9]{7}-[0-9]\b"), "an Emirates ID-shaped value"),
)


def _tokens(key: str) -> list[str]:
    """Split on anything that is not a letter or digit, underscores included."""
    return [part for part in re.split(r"[\W_]+", key.lower()) if part]


def _join(parent: str, child: str) -> str:
    return f"{parent}.{child}" if parent else child


def forbidden_path(payload: Any, path: str = "") -> str | None:
    """Return the path of the first forbidden key, or None."""
    if isinstance(payload, dict):
        for key, value in payload.items():
            key_text = str(key)
            key_path = _join(path, key_text)
            lowered = key_text.lower()
            if lowered in FORBIDDEN_TOKENS or lowered in FORBIDDEN_COMPOUNDS:
                return key_path
            if any(token in FORBIDDEN_TOKENS for token in _tokens(key_text)):
                return key_path
            hit = forbidden_path(value, key_path)
            if hit is not None:
                return hit
    elif isinstance(payload, list):
        for index, item in enumerate(payload):
            item_path = f"{path}[{index}]" if path else f"[{index}]"
            hit = forbidden_path(item, item_path)
            if hit is not None:
                return hit
    return None


def identity_value_in_text(text: str | None) -> str | None:
    """Describe the first identity-number-shaped value in free text, if any."""
    if not text:
        return None
    for pattern, label in IDENTITY_PATTERNS:
        if pattern.search(text):
            return label
    return None


def assert_clean(payload: Any) -> None:
    """Raise ValueError when a payload would store a refused field."""
    hit = forbidden_path(payload)
    if hit is not None:
        raise ValueError(f"refused field {hit!r}: never collected or stored")


def assert_no_identity_numbers(text: str | None) -> None:
    """Refuse free text that contains an identity number."""
    hit = identity_value_in_text(text)
    if hit is not None:
        raise ValueError(f"refused text containing {hit}: never collected or stored")
