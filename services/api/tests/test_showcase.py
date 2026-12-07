"""Showcase validation: handles, domains, links, refusals and image cleaning."""

from __future__ import annotations

import io

import pytest
from api.showcase import (
    ShowcaseError,
    clean_domain,
    clean_handle,
    document_like,
    fingerprint,
    refusal_in_text,
    safe_public_url,
    storage_key,
)
from PIL import Image


def test_handle_normalisation() -> None:
    assert clean_handle("@Aditya_Rao") == "aditya_rao"


@pytest.mark.parametrize("bad", ["ab", "-bad", "has space", "x" * 41])
def test_bad_handles_refused(bad: str) -> None:
    with pytest.raises(ShowcaseError):
        clean_handle(bad)


def test_domain_from_url() -> None:
    assert clean_domain("https://AdityaRao.photo/portfolio") == "adityarao.photo"


def test_internal_domains_refused() -> None:
    for value in ("router.local", "svc.internal", "x.localhost"):
        with pytest.raises(ShowcaseError):
            clean_domain(value)


def test_link_must_be_https() -> None:
    assert safe_public_url("https://linkedin.com/in/ada") == "https://linkedin.com/in/ada"
    with pytest.raises(ShowcaseError):
        safe_public_url("http://linkedin.com/in/ada")


def test_link_to_private_address_refused() -> None:
    with pytest.raises(ShowcaseError):
        safe_public_url("https://192.168.0.10/profile")


def test_refusal_detects_aadhaar() -> None:
    assert refusal_in_text("my id is 1234 5678 9012") is not None
    assert refusal_in_text("Industrial photography, 14 years") is None


def test_document_filenames_are_refused() -> None:
    assert document_like("Aadhaar-card.pdf") == "aadhaar"
    assert document_like("my_passport_scan.jpg") == "passport"
    assert document_like("bank statement march.pdf") == "bank document"
    assert document_like("steel-plant-01.jpg") is None
    assert document_like("portfolio.pdf") is None


def test_fingerprint_and_key_are_content_addressed() -> None:
    data = b"hello"
    digest = fingerprint(data)
    assert len(digest) == 64
    assert storage_key(digest, "webp") == f"{digest[:2]}/{digest}.webp"


def test_image_reencode_strips_exif() -> None:
    """Re-encoding is the mechanism that removes EXIF, so prove it end to end."""
    buffer = io.BytesIO()
    image = Image.new("RGB", (40, 30), (20, 30, 40))
    exif = image.getexif()
    exif[0x0112] = 3  # Orientation
    image.save(buffer, format="JPEG", exif=exif)
    original = buffer.getvalue()

    from api.routes_showcase import _encode_image

    cleaned, width, height = _encode_image(original)
    assert (width, height) == (40, 30)
    with Image.open(io.BytesIO(cleaned)) as result:
        assert dict(result.getexif()) == {}
        assert result.format == "WEBP"
