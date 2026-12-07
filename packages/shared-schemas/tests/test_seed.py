import pytest
from shared_schemas.seed import SEED_ROWS, prepare_all

PREPARED = prepare_all()


def test_every_seed_row_prepares():
    assert len(PREPARED) == len(SEED_ROWS)


def test_seed_covers_countries_beyond_the_launch_five():
    countries = {row.country for row in PREPARED}
    assert {"IN", "US", "GB", "AU", "AE", "DE", "JP", "KE", "BR"} <= countries


def test_every_phone_is_e164():
    for row in PREPARED:
        assert row.phone_e164.startswith("+"), row.row.name
        assert row.phone_e164 == row.phone_e164.replace(" ", "")


def test_every_category_resolves():
    for row in PREPARED:
        assert row.category_id is not None, row.row.name


def test_geo_status_is_never_a_silent_pass():
    by_name = {row.row.name: row for row in PREPARED}
    # Inside a known box.
    assert by_name["Koramangala Dental"].geo_status == "in_metro"
    # Filed under Bengaluru, located in Surat: a real out-of-area leak.
    assert by_name["Gujarat Fabric Mill"].geo_status == "out_of_metro"
    # No boundary seed: accepted, but labelled unvalidated rather than passed.
    assert by_name["Pune Precision CNC"].geo_status == "unbounded"
    assert by_name["Berlin Box Co"].geo_status == "unbounded"
    assert by_name["Nairobi Legal Aid"].geo_status == "unbounded"


def test_area_in_city_is_corrected_for_ingest():
    by_name = {row.row.name: row for row in PREPARED}
    koramangala = by_name["Koramangala Dental"]
    assert koramangala.city == "Bengaluru"
    assert any("suburb of Bengaluru" in note for note in koramangala.corrections)


def test_uk_alias_is_stored_as_gb():
    by_name = {row.row.name: row for row in PREPARED}
    assert by_name["Shoreditch Coffee"].country == "GB"


def test_uae_postcode_is_never_invented():
    by_name = {row.row.name: row for row in PREPARED}
    assert by_name["Deira Textiles"].postcode is None


@pytest.mark.parametrize("name", ["Tokyo Print House", "Nairobi Legal Aid", "São Paulo Packaging"])
def test_non_latin_and_non_launch_rows_are_labelled_unvalidated(name):
    by_name = {row.row.name: row for row in PREPARED}
    assert by_name[name].geo_status == "unbounded"
    assert by_name[name].corrections, "an unvalidated postcode must say so"
