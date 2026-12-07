"""Registry identifier validation.

Checks format and, where a published algorithm exists, a checksum. They do NOT
prove that a business exists or is in good standing: that needs a lookup against
the authority, and the result must carry the source and a date.

Coverage is worldwide in the sense that any country can be stored; registry
validators currently exist for the five launch markets' national identifiers.
Adding a country means adding its authorities here, not loosening these rules.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .enums import normalize_country

GSTIN_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$")
#: 01-38 are states and union territories; 97 is "Other Territory"; 99 is the Centre.
GSTIN_STATE_CODES = {f"{n:02d}" for n in range(1, 39)} | {"97", "99"}
#: Character 6 of a GSTIN is the PAN holder type.
GSTIN_HOLDER_TYPES = frozenset("ABCFGHJLPT")

EIN_RE = re.compile(r"^[0-9]{2}-?[0-9]{7}$")
#: IRS campus prefixes. Partial list; extend from the official publication.
EIN_PREFIXES = frozenset(
    {
        "01", "02", "03", "04", "05", "06", "10", "11", "12", "13", "14", "15", "16",
        "20", "21", "22", "23", "24", "25", "26", "27", "30", "31", "32", "33", "34",
        "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47",
        "48", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "60", "61",
        "62", "63", "64", "65", "66", "67", "68", "69", "70", "71", "72", "73", "74",
        "75", "76", "77", "78", "79", "80", "81", "82", "83", "84", "85", "86", "87",
        "88", "90", "91", "92", "93", "94", "95", "98", "99",
    }
)

CH_RE = re.compile(r"^([A-Z]{2}[0-9]{6}|[0-9]{8})$")
#: Partial Companies House prefix list. Extend from the official register.
CH_PREFIXES = frozenset(
    {
        "SC", "NI", "OC", "SO", "NC", "FC", "IP", "RS", "SP", "NP", "AC", "OE",
        "RC", "SA", "SF", "SL", "SZ", "ZC", "GE", "NF", "LP", "SI", "IC", "ED",
        "FE", "DK", "CK", "PK",
    }
)

ABN_WEIGHTS = (10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19)
ACN_WEIGHTS = (8, 7, 6, 5, 4, 3, 2, 1)

UAE_JURISDICTIONS = {"mainland", "free_zone"}
UAE_LICENCE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9/-]{3,23}$")
UAE_TRN_RE = re.compile(r"^[0-9]{15}$")

#: Authorities we can currently validate, and the countries they belong to.
AUTHORITY_COUNTRIES: dict[str, str] = {
    "gstin": "IN",
    "ein": "US",
    "companies_house": "GB",
    "abn": "AU",
    "acn": "AU",
    "uae_trade_licence": "AE",
    "uae_trn": "AE",
}


@dataclass(frozen=True)
class RegistryCheck:
    valid: bool
    normalized: str | None
    reason: str


def gstin_checksum(prefix14: str) -> str:
    """Compute the 15th character of a GSTIN from its first fourteen."""
    total = 0
    for index, char in enumerate(prefix14):
        value = GSTIN_ALPHABET.index(char)
        factor = 1 if index % 2 == 0 else 2
        product = value * factor
        total += product // 36 + product % 36
    return GSTIN_ALPHABET[(36 - total % 36) % 36]


def validate_gstin(value: str) -> RegistryCheck:
    text = value.strip().upper()
    if not GSTIN_RE.match(text):
        return RegistryCheck(False, None, "must be 15 characters: state + PAN + entity + Z + check")
    if text[:2] not in GSTIN_STATE_CODES:
        return RegistryCheck(False, text, f"unknown state code {text[:2]}")
    if text[5] not in GSTIN_HOLDER_TYPES:
        return RegistryCheck(False, text, f"unknown PAN holder type {text[5]}")
    expected = gstin_checksum(text[:14])
    if text[14] != expected:
        return RegistryCheck(False, text, f"checksum mismatch, expected {expected}")
    return RegistryCheck(True, text, "format and checksum valid; portal lookup still required")


def abn_is_valid(digits: str) -> bool:
    """ABN: 11 digits, first digit minus one, weighted sum divisible by 89."""
    if not re.fullmatch(r"[0-9]{11}", digits):
        return False
    values = [int(char) for char in digits]
    values[0] -= 1
    return sum(value * weight for value, weight in zip(values, ABN_WEIGHTS)) % 89 == 0


def validate_abn(value: str) -> RegistryCheck:
    digits = re.sub(r"\D", "", value)
    if len(digits) != 11:
        return RegistryCheck(False, None, "must be 11 digits")
    normalized = f"{digits[:2]} {digits[2:5]} {digits[5:8]} {digits[8:]}"
    if not abn_is_valid(digits):
        return RegistryCheck(False, normalized, "checksum failed")
    return RegistryCheck(True, normalized, "format and checksum valid; ABN Lookup still required")


def acn_is_valid(digits: str) -> bool:
    """ACN: 9 digits, weighted checksum on the first eight."""
    if not re.fullmatch(r"[0-9]{9}", digits):
        return False
    total = sum(int(char) * weight for char, weight in zip(digits[:8], ACN_WEIGHTS))
    expected = (10 - total % 10) % 10
    return int(digits[8]) == expected


def validate_acn(value: str) -> RegistryCheck:
    digits = re.sub(r"\D", "", value)
    if len(digits) != 9:
        return RegistryCheck(False, None, "must be 9 digits")
    normalized = f"{digits[:3]} {digits[3:6]} {digits[6:]}"
    if not acn_is_valid(digits):
        return RegistryCheck(False, normalized, "checksum failed")
    return RegistryCheck(True, normalized, "format and checksum valid")


def validate_ein(value: str) -> RegistryCheck:
    text = value.strip()
    if not EIN_RE.match(text):
        return RegistryCheck(False, None, "must be 2 digits, a hyphen and 7 digits")
    digits = re.sub(r"\D", "", text)
    normalized = f"{digits[:2]}-{digits[2:]}"
    if digits[:2] not in EIN_PREFIXES:
        return RegistryCheck(False, normalized, f"unknown campus prefix {digits[:2]}")
    return RegistryCheck(True, normalized, "format valid; there is no public EIN lookup")


def validate_companies_house(value: str) -> RegistryCheck:
    text = re.sub(r"\s+", "", value).upper()
    if not CH_RE.match(text):
        return RegistryCheck(False, None, "must be 8 digits, or 2 letters and 6 digits")
    if len(text) == 8 and text[:2].isalpha() and text[:2] not in CH_PREFIXES:
        return RegistryCheck(False, text, f"unrecognised prefix {text[:2]}")
    return RegistryCheck(True, text, "format valid; Companies House lookup still required")


def validate_uae_trade_licence(value: str, jurisdiction: str | None = None) -> RegistryCheck:
    text = value.strip()
    if jurisdiction is not None and jurisdiction not in UAE_JURISDICTIONS:
        return RegistryCheck(False, None, "jurisdiction must be mainland or free_zone")
    if not UAE_LICENCE_RE.match(text):
        return RegistryCheck(False, None, "4-24 characters: letters, digits, '-' or '/'")
    return RegistryCheck(
        True,
        text.upper(),
        "format valid; the issuing authority (Mainland or Free Zone) must be named",
    )


def validate_uae_trn(value: str) -> RegistryCheck:
    text = re.sub(r"\D", "", value)
    if not UAE_TRN_RE.match(text):
        return RegistryCheck(False, None, "must be 15 digits")
    return RegistryCheck(True, text, "format valid; FTA lookup still required")


def validate_registry_id(country: str, authority: str, value: str) -> RegistryCheck:
    """Dispatch by authority. A country mismatch is refused rather than guessed."""
    normalized = normalize_country(country)
    if normalized is None:
        return RegistryCheck(False, None, f"country must be ISO 3166-1 alpha-2, got {country!r}")
    if authority not in AUTHORITY_COUNTRIES:
        return RegistryCheck(
            False,
            None,
            f"no validator for authority {authority!r} in {normalized}; "
            "add it rather than accepting unverified identifiers",
        )
    if normalized != AUTHORITY_COUNTRIES[authority]:
        return RegistryCheck(
            False,
            None,
            f"{authority} belongs to {AUTHORITY_COUNTRIES[authority]}, not {normalized}",
        )
    validators = {
        "gstin": validate_gstin,
        "ein": validate_ein,
        "companies_house": validate_companies_house,
        "abn": validate_abn,
        "acn": validate_acn,
        "uae_trade_licence": validate_uae_trade_licence,
        "uae_trn": validate_uae_trn,
    }
    return validators[authority](value)
