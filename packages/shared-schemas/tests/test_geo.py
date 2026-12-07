import pytest
from shared_schemas.geo import (
    check_point,
    find_suburb,
    has_boundaries,
    metro_seed_note,
    normalize_location,
    normalize_postcode,
    resolve_metro,
)

# Real centroids, used as points inside each metro box.
POINTS = {
    "IN": (12.9352, 77.6245),   # Koramangala, Bengaluru
    "US": (40.7306, -73.9866),  # Manhattan, New York
    "GB": (51.5072, -0.1276),   # London
    "AU": (-33.8688, 151.2093),  # Sydney
    "AE": (25.2048, 55.2708),    # Dubai
}


def test_area_in_city_box_is_corrected():
    loc = normalize_location("IN", city="Koramangala", postcode="560034")
    assert loc.city == "Bengaluru"
    assert loc.suburb == "Koramangala"
    assert loc.admin_area == "Karnataka"
    assert any("suburb of Bengaluru" in note for note in loc.corrections)


def test_suburb_alias_is_normalised():
    loc = normalize_location("IN", city="Bangalore", suburb="koramangla")
    assert loc.city == "Bengaluru"
    assert loc.suburb == "Koramangala"


def test_suburb_from_another_city_is_dropped():
    loc = normalize_location("GB", city="Manchester", suburb="Shoreditch")
    assert loc.suburb is None
    assert any("belongs to London" in note for note in loc.corrections)


@pytest.mark.parametrize("country,city", [("IN", "Bengaluru"), ("US", "New York"), ("GB", "London"), ("AU", "Sydney"), ("AE", "Dubai")])
def test_every_launch_market_resolves_its_capital_of_discovery(country, city):
    metro = resolve_metro(country, city)
    assert metro is not None and metro.city == city
    lat, lon = POINTS[country]
    assert check_point(country, city, lat, lon).status == "in_metro"


def test_out_of_metro_is_detected():
    # Pune is ~840 km from Bengaluru's box.
    result = check_point("IN", "Bengaluru", 18.5204, 73.8567)
    assert result.status == "out_of_metro"
    assert result.distance_km and result.distance_km > 500


def test_any_other_country_is_accepted_unbounded():
    assert has_boundaries("DE") is False
    result = check_point("DE", "Berlin", 52.52, 13.405)
    assert result.status == "unbounded"
    loc = normalize_location("DE", city="Berlin", postcode="10115")
    assert loc.country == "DE"
    assert loc.postcode == "10115"
    assert any("no DE postcode rule yet" in note for note in loc.corrections)


def test_postcodes_per_market():
    assert normalize_postcode("IN", "560034")[0] == "560034"
    assert normalize_postcode("IN", "0560034")[0] is None
    assert normalize_postcode("US", "94103")[0] == "94103"
    assert normalize_postcode("US", "9410")[0] is None
    assert normalize_postcode("GB", "sw1a 1aa")[0] == "SW1A 1AA"
    assert normalize_postcode("AU", "2000")[0] == "2000"
    value, note = normalize_postcode("AE", "P.O. Box 12345")
    assert value is None and "no postal-code system" in note


def test_invalid_country_is_refused():
    with pytest.raises(ValueError):
        normalize_location("INDIA")


def test_seed_note_is_present():
    assert "Approximate" in metro_seed_note()


def test_find_suburb_returns_metro():
    hit = find_suburb("AU", "bondi beach")
    assert hit is not None
    metro, canonical = hit
    assert metro.city == "Sydney"
    assert canonical == "Bondi"
