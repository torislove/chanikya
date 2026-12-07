import pytest
from shared_schemas.refusals import (
    assert_clean,
    assert_no_identity_numbers,
    forbidden_path,
    identity_value_in_text,
)


@pytest.mark.parametrize(
    "payload,expected",
    [
        ({"pan": "ABCDE1234F"}, "pan"),
        ({"company_pan": "ABCDE1234F"}, "company_pan"),
        ({"owner": {"aadhaar": "1234 5678 9012"}}, "owner.aadhaar"),
        ({"docs": [{"ssn": "123-45-6789"}]}, "docs[0].ssn"),
        ({"bank_account": "123"}, "bank_account"),
        ({"emirates_id": "784-1980-1234567-1"}, "emirates_id"),
        ({"passport_number": "X1234567"}, "passport_number"),
    ],
)
def test_forbidden_fields_are_found(payload, expected):
    assert forbidden_path(payload) == expected
    with pytest.raises(ValueError):
        assert_clean(payload)


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "Acme"},
        {"company": "Acme", "description": "packaging supplier"},
        {"panel": "north wall"},
        {"contact": {"phone": "+919876543210"}},
    ],
)
def test_allowed_fields_are_not_refused(payload):
    assert forbidden_path(payload) is None
    assert_clean(payload)


def test_identity_numbers_in_free_text_are_refused():
    assert identity_value_in_text("my pan is ABCDE1234F") == "a PAN-shaped value"
    assert identity_value_in_text("call 1234 5678 9012") == "an Aadhaar-shaped value"
    assert identity_value_in_text("ssn 123-45-6789") == "an SSN-shaped value"
    assert identity_value_in_text("we make corrugated boxes since 1998") is None
    with pytest.raises(ValueError):
        assert_no_identity_numbers("PAN ABCDE1234F")


def test_clean_text_passes():
    assert_no_identity_numbers("Family-run packaging unit in Pune")
    assert_no_identity_numbers(None)
