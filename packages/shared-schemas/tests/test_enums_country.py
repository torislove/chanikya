from shared_schemas.enums import (
    LAUNCH_MARKETS,
    is_launch_market,
    normalize_country,
)


def test_accepts_any_iso_country():
    for code in ["IN", "US", "GB", "AU", "AE", "DE", "JP", "BR", "NG", "ZA", "ke"]:
        assert normalize_country(code) is not None


def test_uk_and_uae_aliases_map_to_iso():
    assert normalize_country("UK") == "GB"
    assert normalize_country("uae") == "AE"


def test_rejects_bad_shapes():
    for value in ["", "  ", "IND", "U", "1A", "GBR", None]:
        assert normalize_country(value) is None


def test_launch_markets_use_iso_codes():
    assert LAUNCH_MARKETS == frozenset({"IN", "US", "GB", "AU", "AE"})
    assert is_launch_market("UK") is True
    assert is_launch_market("gb") is True


def test_non_launch_country_is_supported_but_not_deep():
    assert is_launch_market("DE") is False
    assert is_launch_market("JP") is False
