"""CSV and vCard export.

CSV cells that begin with = + - @ are prefixed with an apostrophe: a business
name must never execute as a spreadsheet formula.
"""

from __future__ import annotations

import csv
import io
import re

from .schemas import Card

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe(value: object) -> str:
    text = "" if value is None else str(value)
    if text.startswith(_FORMULA_PREFIXES):
        return "'" + text
    return text


def cards_to_csv(cards: list[Card]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(
        [
            "name",
            "category",
            "country",
            "city",
            "suburb",
            "postcode",
            "phone",
            "contact_type",
            "contact_trust",
            "registry_status",
            "verification",
            "freshness_days",
            "id",
        ]
    )
    for card in cards:
        writer.writerow(
            [
                _safe(card.name),
                _safe(card.category_id),
                _safe(card.country),
                _safe(card.city),
                _safe(card.suburb),
                _safe(card.postcode),
                _safe(card.primary_contact),
                _safe(card.primary_contact_type),
                _safe(card.primary_contact_trust),
                _safe(card.registry_status),
                _safe(card.verification_level),
                _safe(card.freshness_days),
                _safe(card.id),
            ]
        )
    return buffer.getvalue()


def _vcard_escape(value: str | None) -> str:
    text = "" if value is None else str(value)
    return (
        text.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\n", "\\n")
    )


def _fold(line: str) -> str:
    """Fold long vCard lines at 75 octets, per RFC 6350."""
    if len(line.encode("utf-8")) <= 75:
        return line
    parts: list[str] = []
    current = ""
    for char in line:
        if len((current + char).encode("utf-8")) > 74:
            parts.append(current)
            current = char
        else:
            current += char
    parts.append(current)
    return "\r\n ".join(parts)


def card_to_vcard(card: Card, email: str | None = None) -> str:
    lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        f"FN:{_vcard_escape(card.name)}",
        f"N:{_vcard_escape(card.name)};;;;",
    ]
    if card.primary_contact_type in {"phone", "whatsapp"} and card.primary_contact:
        lines.append(f"TEL;TYPE=WORK:{_vcard_escape(card.primary_contact)}")
    if email:
        lines.append(f"EMAIL;TYPE=WORK:{_vcard_escape(email)}")
    location = ", ".join(
        part for part in [card.city, card.suburb, card.postcode, card.country] if part
    )
    if location:
        lines.append(f"ADR;TYPE=WORK:;;{_vcard_escape(location)};;;;")
    lines.append(f"NOTE:Chanikya {_vcard_escape(card.id)}")
    lines.append("END:VCARD")
    return "\r\n".join(_fold(line) for line in lines) + "\r\n"


def cards_to_vcards(cards: list[Card]) -> str:
    return "".join(card_to_vcard(card) for card in cards)


def safe_filename(query: str | None, extension: str) -> str:
    """Never trust a query string in a Content-Disposition filename."""
    stem = re.sub(r"[^a-zA-Z0-9_-]+", "-", query or "").strip("-")[:40]
    return f"chanikya-{stem or 'export'}.{extension}"
