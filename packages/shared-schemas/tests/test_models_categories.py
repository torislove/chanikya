import pytest
from pydantic import ValidationError
from shared_schemas.categories import get_category, industries_for, resolve_category
from shared_schemas.models import BusinessRecord, Location


def _record(**overrides):
    base = {
        "name": "Acme Packaging",
        "location": {
            "country": "IN",
            "city": "Pune",
            "postcode": "411001",
            "point": {"lat": 18.5204, "lon": 73.8567},
        },
        "contacts": [
            {"type": "phone", "value": "+919876543210", "is_primary": True},
            {"type": "email", "value": "sales@acme.example"},
        ],
    }
    base.update(overrides)
    return base


def test_record_accepts_any_country():
    for code in ["IN", "US", "GB", "AU", "AE", "DE", "JP", "BR"]:
        record = BusinessRecord(**_record(location={"country": code, "point": {"lat": 0, "lon": 0}}))
        assert record.location.country == code


def test_uk_alias_is_stored_as_gb():
    record = BusinessRecord(**_record(location={"country": "UK", "point": {"lat": 51.5, "lon": -0.12}}))
    assert record.location.country == "GB"


def test_bad_country_is_refused():
    with pytest.raises(ValidationError):
        Location(country="INDIA", point={"lat": 0, "lon": 0})


def test_unknown_key_is_refused():
    with pytest.raises(ValidationError):
        BusinessRecord(**_record(aadhaar="1234 5678 9012"))


def test_forbidden_field_nested_in_payload_is_refused():
    with pytest.raises(ValidationError):
        BusinessRecord(**_record(registry=[{"authority": "gstin", "identifier": "x", "pan": "ABCDE1234F"}]))


def test_description_with_identity_number_is_refused():
    with pytest.raises(ValidationError):
        BusinessRecord(**_record(description_owner="our PAN is ABCDE1234F"))


def test_primary_contact_is_selected():
    record = BusinessRecord(**_record())
    contact = record.primary_contact()
    assert contact is not None and contact.value == "+919876543210"


@pytest.mark.parametrize(
    "text,country,expected",
    [
        ("kirana store", "IN", "grocery-retail"),
        ("corner shop", "GB", "grocery-retail"),
        ("bodega", "US", "grocery-retail"),
        ("mini market", "DE", "grocery-retail"),
        ("مطعم", "AE", "restaurants"),
        ("estate agent", "GB", "real-estate-agents"),
        ("realtor", "US", "real-estate-agents"),
        ("solicitor", "GB", "lawyers"),
        ("advocate", "IN", "lawyers"),
        ("unknown-category-xyz", "US", None),
    ],
)
def test_category_resolution_is_worldwide(text, country, expected):
    assert resolve_category(text, country) == expected


def test_industries_are_returned_where_verified():
    assert industries_for("restaurants")["naics"] == ("722511",)
    assert industries_for("restaurants")["anzsic"] == ()
    assert industries_for("does-not-exist") == {}
    assert get_category("restaurants") is not None
