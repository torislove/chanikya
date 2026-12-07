import pytest
from shared_schemas.registry import (
    abn_is_valid,
    acn_is_valid,
    gstin_checksum,
    validate_abn,
    validate_acn,
    validate_companies_house,
    validate_ein,
    validate_gstin,
    validate_registry_id,
    validate_uae_trade_licence,
)


def test_gstin_checksum_matches_published_example():
    assert gstin_checksum("27AAPFU0939F1Z") == "V"
    assert validate_gstin("27AAPFU0939F1ZV").valid is True


def test_gstin_bad_state_and_checksum():
    assert validate_gstin("27AAPFU0939F1ZA").valid is False
    assert validate_gstin("00AAPFU0939F1ZV").valid is False
    assert validate_gstin("27AAPFU0939F1ZV ").normalized == "27AAPFU0939F1ZV"


def test_gstin_shape_is_enforced():
    assert validate_gstin("not-a-gstin").valid is False


def test_abn_checksum():
    # ABN 51 824 753 556 is the standard worked example.
    assert abn_is_valid("51824753556") is True
    assert abn_is_valid("51824753557") is False
    result = validate_abn("51 824 753 556")
    assert result.valid and result.normalized == "51 824 753 556"


def test_acn_checksum():
    # ACN 004 085 616 (BHP) is a published valid example.
    assert acn_is_valid("004085616") is True
    assert acn_is_valid("004085617") is False
    assert validate_acn("004 085 616").valid is True


def test_ein_format_and_prefix():
    assert validate_ein("12-3456789").valid is True
    assert validate_ein("123456789").valid is True
    assert validate_ein("19-3456789").valid is False
    assert validate_ein("12-345678").valid is False


def test_companies_house():
    assert validate_companies_house("12345678").valid is True
    assert validate_companies_house("SC123456").valid is True
    assert validate_companies_house("ZZ123456").valid is False
    assert validate_companies_house("1234").valid is False


def test_uae_licence_and_jurisdiction():
    assert validate_uae_trade_licence("123456", "free_zone").valid is True
    assert validate_uae_trade_licence("123456", "onshore").valid is False


@pytest.mark.parametrize(
    "country,authority,value",
    [
        ("IN", "gstin", "27AAPFU0939F1ZV"),
        ("US", "ein", "12-3456789"),
        ("GB", "companies_house", "12345678"),
        ("AU", "abn", "51824753556"),
        ("AE", "uae_trade_licence", "123456"),
    ],
)
def test_dispatch_accepts_matching_country(country, authority, value):
    assert validate_registry_id(country, authority, value).valid is True


def test_authority_from_another_country_is_refused():
    result = validate_registry_id("IN", "ein", "12-3456789")
    assert result.valid is False
    assert "belongs to US" in result.reason


def test_unknown_authority_is_refused_not_guessed():
    result = validate_registry_id("DE", "handelsregister", "HRB 12345")
    assert result.valid is False
    assert "no validator" in result.reason


def test_uk_alias_is_accepted_for_companies_house():
    assert validate_registry_id("UK", "companies_house", "12345678").valid is True
