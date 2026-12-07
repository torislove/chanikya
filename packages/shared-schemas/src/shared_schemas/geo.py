"""Geography normalisation, worldwide.

Metro boxes and a suburb index exist only for the launch markets. Any other
country still ingests: `check_point` returns `unbounded` instead of rejecting,
because we have no boundary seed to judge by. That keeps "works worldwide" honest
without pretending we validate places we do not yet know.
"""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass
from functools import lru_cache
from importlib.resources import files
from typing import Any

from .enums import normalize_country

#: Country-specific postcode rules for the launch markets. Keyed by ISO code.
POSTCODE_PATTERNS: dict[str, re.Pattern[str] | None] = {
    "IN": re.compile(r"^[1-9][0-9]{5}$"),
    "US": re.compile(r"^[0-9]{5}(-[0-9]{4})?$"),
    "GB": re.compile(r"^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$"),
    "AU": re.compile(r"^[0-9]{4}$"),
    # The UAE has no postal-code system; a P.O. Box is not a postcode.
    "AE": None,
}

#: Fallback shape for countries without a dedicated rule. Deliberately loose:
#: a wrong rejection is worse than an unvalidated value we label as such.
GENERIC_POSTCODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9 -]{1,11}$")


@dataclass(frozen=True)
class Metro:
    """One metro with an approximate bounding box (min_lon, min_lat, max_lon, max_lat)."""

    country: str
    city: str
    admin_area: str | None
    bbox: tuple[float, float, float, float]
    centroid: tuple[float, float]  # (lon, lat)
    aliases: tuple[str, ...]
    suburbs: tuple[tuple[str, tuple[str, ...]], ...]

    def contains(self, lat: float, lon: float) -> bool:
        min_lon, min_lat, max_lon, max_lat = self.bbox
        return min_lon <= lon <= max_lon and min_lat <= lat <= max_lat

    def canonical_suburb(self, text: str | None) -> str | None:
        key = _key(text or "")
        if not key:
            return None
        for name, aliases in self.suburbs:
            if key == _key(name) or key in {_key(a) for a in aliases}:
                return name
        return None


@dataclass(frozen=True)
class NormalizedLocation:
    country: str
    city: str | None
    suburb: str | None
    admin_area: str | None
    postcode: str | None
    corrections: tuple[str, ...]


@dataclass(frozen=True)
class GeoCheck:
    status: str  # in_metro | out_of_metro | unbounded
    metro: str | None
    distance_km: float | None
    note: str | None = None


def _key(text: str) -> str:
    """Normalise for alias comparison, keeping non-Latin scripts intact."""
    return re.sub(r"[^\w]+", " ", text.lower()).strip()


def _clean(text: str | None) -> str | None:
    if text is None:
        return None
    value = " ".join(text.split())
    return value or None


@lru_cache(maxsize=1)
def _raw() -> dict[str, Any]:
    text = files("shared_schemas").joinpath("data/metros.json").read_text(encoding="utf-8")
    return json.loads(text)


def metro_seed_note() -> str:
    """Provenance of the box data, surfaced in the data-sources screen."""
    return str(_raw().get("note", ""))


@lru_cache(maxsize=1)
def metros() -> dict[str, tuple[Metro, ...]]:
    """Metros by ISO country. Countries absent from the seed have no boundaries yet."""
    out: dict[str, list[Metro]] = {}
    for market, rows in _raw()["markets"].items():
        country = normalize_country(market) or market
        bucket = out.setdefault(country, [])
        for row in rows:
            bucket.append(
                Metro(
                    country=country,
                    city=row["city"],
                    admin_area=row.get("admin_area"),
                    bbox=tuple(row["bbox"]),  # type: ignore[arg-type]
                    centroid=tuple(row["centroid"]),  # type: ignore[arg-type]
                    aliases=tuple(alias.lower() for alias in row.get("aliases", [])),
                    suburbs=tuple(
                        (sub["name"], tuple(a.lower() for a in sub.get("aliases", [])))
                        for sub in row.get("suburbs", [])
                    ),
                )
            )
    return {country: tuple(rows) for country, rows in out.items()}


def has_boundaries(country: str) -> bool:
    """True when a country has any metro box in the seed."""
    normalized = normalize_country(country)
    return bool(normalized and metros().get(normalized))


def resolve_metro(country: str, city_text: str | None) -> Metro | None:
    """Resolve a city name, alias or metro label to a metro record."""
    normalized = normalize_country(country)
    key = _key(city_text or "")
    if normalized is None or not key:
        return None
    for metro in metros().get(normalized, ()):
        if key == _key(metro.city) or key in {_key(alias) for alias in metro.aliases}:
            return metro
    return None


def find_suburb(country: str, text: str | None) -> tuple[Metro, str] | None:
    """Find the metro and canonical suburb for a suburb name or alias."""
    normalized = normalize_country(country)
    key = _key(text or "")
    if normalized is None or not key:
        return None
    for metro in metros().get(normalized, ()):
        canonical = metro.canonical_suburb(key)
        if canonical is not None:
            return metro, canonical
    return None


def normalize_postcode(country: str, raw: str | None) -> tuple[str | None, str | None]:
    """Return (postcode, correction note)."""
    normalized = normalize_country(country)
    text = _clean(raw)
    if normalized is None or text is None:
        return None, None

    if normalized in POSTCODE_PATTERNS:
        pattern = POSTCODE_PATTERNS[normalized]
        if pattern is None:
            return None, f"{normalized} has no postal-code system; {text!r} was not stored as a postcode"
        value = text.upper().replace("  ", " ")
        if not pattern.match(value):
            return None, f"postcode {text!r} is not a valid {normalized} postcode"
        return value, None

    # No country rule yet: accept a plausible shape and label it unvalidated.
    value = text.upper()
    if not GENERIC_POSTCODE_RE.match(value):
        return None, f"postcode {text!r} was rejected as implausible"
    return value, f"no {normalized} postcode rule yet; stored as given"


def normalize_location(
    country: str,
    city: str | None = None,
    suburb: str | None = None,
    admin_area: str | None = None,
    postcode: str | None = None,
) -> NormalizedLocation:
    """Normalise the location parts and record every change made.

    Handles the two failures that make local search useless: an area entered in
    the city box, and a suburb that belongs to a different city.
    """
    normalized = normalize_country(country)
    if normalized is None:
        raise ValueError(f"country must be an ISO 3166-1 alpha-2 code, got {country!r}")

    corrections: list[str] = []
    metro = resolve_metro(normalized, city)
    resolved_city = metro.city if metro else _clean(city)
    resolved_suburb = _clean(suburb)
    resolved_admin = _clean(admin_area)

    if metro is None:
        hit = find_suburb(normalized, city)
        if hit is not None:
            metro, canonical = hit
            resolved_city = metro.city
            resolved_suburb = canonical
            corrections.append(f"{_clean(city)} is a suburb of {metro.city}, not a city")
    elif resolved_suburb is not None:
        canonical = metro.canonical_suburb(resolved_suburb)
        if canonical is not None:
            if canonical != resolved_suburb:
                corrections.append(f"suburb {resolved_suburb!r} normalised to {canonical!r}")
            resolved_suburb = canonical
        else:
            other = find_suburb(normalized, resolved_suburb)
            if other is not None and other[0].city != metro.city:
                corrections.append(
                    f"suburb {resolved_suburb!r} belongs to {other[0].city}, not {metro.city}"
                )
                resolved_suburb = None

    if metro is not None and not resolved_admin:
        resolved_admin = metro.admin_area

    resolved_postcode, postcode_note = normalize_postcode(normalized, postcode)
    if postcode_note:
        corrections.append(postcode_note)

    return NormalizedLocation(
        country=normalized,
        city=resolved_city,
        suburb=resolved_suburb,
        admin_area=resolved_admin,
        postcode=resolved_postcode,
        corrections=tuple(corrections),
    )


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometres."""
    radius = 6371.0088
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(a))


def check_point(country: str, city_text: str | None, lat: float, lon: float) -> GeoCheck:
    """Decide whether a point belongs to the metro it claims.

    Unbounded countries return `unbounded`, which is accepted at ingest. Only a
    country we have boundaries for can produce `out_of_metro`.
    """
    normalized = normalize_country(country)
    if normalized is None or not has_boundaries(normalized):
        return GeoCheck(
            status="unbounded",
            metro=None,
            distance_km=None,
            note=f"no boundary seed for {normalized or country!r}; accepted unvalidated",
        )
    metro = resolve_metro(normalized, city_text)
    if metro is None:
        notes = "unbounded metro" if not has_boundaries(normalized) else "no seed metro matches"
        return GeoCheck(
            status="unbounded",
            metro=None,
            distance_km=None,
            note=f"{notes} {city_text!r}; accepted unvalidated",
        )
    distance = haversine_km(lat, lon, metro.centroid[1], metro.centroid[0])
    if metro.contains(lat, lon):
        return GeoCheck(status="in_metro", metro=metro.city, distance_km=round(distance, 3))
    return GeoCheck(
        status="out_of_metro",
        metro=metro.city,
        distance_km=round(distance, 1),
        note=f"{round(distance, 1)} km from {metro.city} centre, outside the metro box",
    )
