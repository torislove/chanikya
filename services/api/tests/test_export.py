from __future__ import annotations

from api.export import card_to_vcard, cards_to_csv, cards_to_vcards, safe_filename
from api.schemas import Card
from fakes import CARD_ROW, CARD_ROW_2


def _card(row: dict) -> Card:
    return Card(
        id=row["id"],
        name=row["name"],
        kind=row["kind"],
        category_id=row["category_id"],
        country=row["country"],
        city=row["city"],
        suburb=row["suburb"],
        postcode=row["postcode"],
        verification_level=row["verification_level"],
        primary_contact_type=row["primary_contact_type"],
        primary_contact=row["primary_contact"],
        primary_contact_trust=row["primary_contact_trust"],
        registry_status=row["registry_status"],
        freshness_days=row["freshness_days"],
    )


def test_csv_header_and_row_count() -> None:
    body = cards_to_csv([_card(CARD_ROW), _card(CARD_ROW_2)])
    lines = body.splitlines()
    assert lines[0].startswith("name,category,country")
    assert len(lines) == 3


def test_csv_neutralises_formula_names() -> None:
    body = cards_to_csv([_card(CARD_ROW_2)])
    assert "'=HYPERLINK" in body
    assert "\n=HYPERLINK" not in body


def test_csv_neutralises_leading_plus_phone() -> None:
    body = cards_to_csv([_card(CARD_ROW)])
    assert "'+919800000001" in body


def test_vcard_is_wellformed() -> None:
    card = _card(CARD_ROW)
    vcf = card_to_vcard(card)
    assert vcf.startswith("BEGIN:VCARD\r\n")
    assert vcf.endswith("END:VCARD\r\n")
    assert "TEL;TYPE=WORK:+919800000001" in vcf
    # Commas are escaped per RFC 6350, so a value cannot break the field.
    assert "ADR;TYPE=WORK:;;Bengaluru\\, Koramangala\\, 560034\\, IN;;;;" in vcf


def test_vcard_escapes_separators() -> None:
    card = _card({**CARD_ROW, "name": "Sharma; Sons, Ltd"})
    vcf = card_to_vcard(card)
    assert "FN:Sharma\\; Sons\\, Ltd" in vcf


def test_vcard_folds_long_lines() -> None:
    card = _card({**CARD_ROW, "name": "A" * 200})
    for line in card_to_vcard(card).split("\r\n"):
        assert len(line.encode("utf-8")) <= 76


def test_multiple_vcards() -> None:
    body = cards_to_vcards([_card(CARD_ROW), _card(CARD_ROW_2)])
    assert body.count("BEGIN:VCARD") == 2


def test_filename_is_sanitised() -> None:
    assert safe_filename("../../etc/passwd", "csv") == "chanikya-etc-passwd.csv"
    assert safe_filename(None, "vcf") == "chanikya-export.vcf"
