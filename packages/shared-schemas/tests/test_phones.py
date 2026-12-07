from shared_schemas.phones import is_mobile, mask_phone, normalize_phone, phone_kind


def test_national_number_with_market():
    assert normalize_phone("98765 43210", "IN") == "+919876543210"
    assert normalize_phone("(415) 267-1000", "US") == "+14152671000"
    assert normalize_phone("020 7222 1234", "GB") == "+442072221234"
    assert normalize_phone("02 9374 4000", "AU") == "+61293744000"
    assert normalize_phone("050 123 4567", "AE") == "+971501234567"


def test_international_number_needs_no_market():
    assert normalize_phone("+971 50 123 4567") == "+971501234567"
    assert normalize_phone("+49 30 901820") == "+4930901820"
    assert normalize_phone("+81 90 1234 5678") == "+819012345678"


def test_national_number_without_market_is_refused():
    assert normalize_phone("9876543210") is None


def test_garbage_is_refused():
    for value in ["", "   ", "abc", "12345", "+999999999999999", None]:
        assert normalize_phone(value, "IN") is None


def test_mobile_detection_and_masking():
    assert is_mobile("+919876543210") is True
    assert phone_kind("+442072221234") == "landline"
    assert mask_phone("+919876543210") == "+91****3210"
    assert mask_phone(None) == "unknown"
    assert mask_phone("+123") == "+**"
