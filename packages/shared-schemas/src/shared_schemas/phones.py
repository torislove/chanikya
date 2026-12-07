"""E.164 normalisation and phone classification, for every country.

Rules:
  * A national number is only accepted with a region, so a bare 10-digit string
    is never guessed.
  * `country` is an ISO 3166-1 alpha-2 code (a leading `+` makes it optional).
  * International numbers are accepted: a business may legitimately list a
    number from another country, so the calling code is not policed.
  * Stored phone values are always E.164; display formatting is a UI concern.
"""

from __future__ import annotations

import phonenumbers
from phonenumbers import NumberParseException, PhoneNumberFormat, PhoneNumberType

from .enums import normalize_country

_KIND = {
    PhoneNumberType.MOBILE: "mobile",
    PhoneNumberType.FIXED_LINE: "landline",
    PhoneNumberType.FIXED_LINE_OR_MOBILE: "mixed",
    PhoneNumberType.TOLL_FREE: "toll_free",
    PhoneNumberType.VOIP: "voip",
}


def normalize_phone(raw: str | None, country: str | None = None) -> str | None:
    """Return E.164, or None when the value cannot be validated."""
    text = (raw or "").strip()
    if not text:
        return None

    region = normalize_country(country)

    if text.startswith("+"):
        regions: tuple[str | None, ...] = (None,)
    elif region is not None:
        regions = (region,)
    else:
        return None

    for candidate in regions:
        try:
            parsed = phonenumbers.parse(text, candidate)
        except NumberParseException:
            continue
        if not (phonenumbers.is_possible_number(parsed) and phonenumbers.is_valid_number(parsed)):
            continue
        return phonenumbers.format_number(parsed, PhoneNumberFormat.E164)
    return None


def phone_kind(e164: str) -> str:
    """Classify an E.164 value as mobile, landline, mixed, toll_free, voip or unknown."""
    try:
        parsed = phonenumbers.parse(e164, None)
    except NumberParseException:
        return "unknown"
    return _KIND.get(phonenumbers.number_type(parsed), "unknown")


def is_mobile(e164: str) -> bool:
    """True when the line is a mobile, which is what WhatsApp-first markets expect."""
    return phone_kind(e164) in {"mobile", "mixed"}


def mask_phone(value: str | None) -> str:
    """Masked phone for logs and evidence. Never log a full number."""
    if not value:
        return "unknown"
    digits = value.lstrip("+")
    if len(digits) < 7:
        return "+" + "*" * max(len(digits) - 1, 1)
    return f"+{digits[:2]}****{digits[-4:]}"
