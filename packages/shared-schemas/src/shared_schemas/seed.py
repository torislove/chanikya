"""Synthetic seed rows for Phase 1.

Deliberately synthetic: no real business, phone number or person appears here.
Every row exercises a rule from the plan — worldwide country, area-in-city
correction, a proxy number, a merged duplicate, a stale record, a chain, an
unvalidated postcode, and a category alias.
"""

from __future__ import annotations

from dataclasses import dataclass

from .categories import resolve_category
from .geo import check_point, normalize_location
from .phones import normalize_phone


@dataclass(frozen=True)
class SeedRow:
    name: str
    country: str
    city: str
    suburb: str | None
    postcode: str | None
    lat: float
    lon: float
    category: str
    sector: str
    phone_raw: str
    trust: str
    source: str
    hours_verified: bool = True


SEED_ROWS: tuple[SeedRow, ...] = (
    SeedRow("Koramangala Dental", "IN", "Koramangala", "Koramangala", "560034",
            12.9352, 77.6245, "dentist", "health", "98765 43210", "direct_verified", "osm"),
    SeedRow("Bangalore Box Works", "IN", "Bengaluru", "Indiranagar", "560038",
            12.9719, 77.6412, "packaging supplier", "manufacturing", "98800 11223", "unverified", "overture"),
    SeedRow("Pune Precision CNC", "IN", "Pune", None, "411001",
            18.5204, 73.8567, "cnc job work", "manufacturing", "020 2612 3456", "unverified", "overture"),
    # A deliberately mislabelled source row: filed under Bengaluru, located in Surat.
    # Ingest must catch this, which is what `out_of_metro` is for.
    SeedRow("Gujarat Fabric Mill", "IN", "Bengaluru", None, "395003",
            21.1702, 72.8311, "textile mill", "manufacturing", "0261 234 5678", "unverified", "scraper"),
    SeedRow("Shoreditch Coffee", "UK", "Shoreditch", "Shoreditch", "EC2A 4NE",
            51.5255, -0.0815, "coffee shop", "food", "020 7222 1234", "direct_verified", "osm"),
    SeedRow("Manchester Freight", "GB", "Manchester", "Ancoats", "M4 5JD",
            53.4844, -2.2294, "forwarder", "logistics", "0161 496 0000", "unverified", "scraper"),
    SeedRow("Bondi Dental Care", "AU", "Bondi", "Bondi", "2026",
            -33.8915, 151.2767, "dentist", "health", "02 9374 4000", "direct_verified", "osm"),
    SeedRow("Brooklyn Bodega", "US", "Brooklyn", "Brooklyn", "11211",
            40.7128, -73.9500, "bodega", "retail", "(718) 555 0142", "proxy", "scraper"),
    SeedRow("Mission Street Books", "US", "San Francisco", "Mission District", "94110",
            37.7599, -122.4148, "printer", "manufacturing", "(415) 267 1000", "unverified", "overture"),
    SeedRow("Deira Textiles", "AE", "Deira", "Deira", None,
            25.2697, 55.3095, "textile mill", "manufacturing", "050 123 4567", "direct_verified", "osm"),
    SeedRow("Marina Fit Studio", "AE", "Dubai", "Dubai Marina", None,
            25.0805, 55.1403, "gym", "personal-care", "04 555 0199", "unverified", "scraper"),
    SeedRow("Berlin Box Co", "DE", "Berlin", None, "10115",
            52.5200, 13.4050, "packaging supplier", "manufacturing", "+49 30 901820", "unverified", "overture"),
    SeedRow("Tokyo Print House", "JP", "Tokyo", None, "100-0001",
            35.6812, 139.7671, "print shop", "manufacturing", "+81 90 1234 5678", "unverified", "osm"),
    SeedRow("Nairobi Legal Aid", "KE", "Nairobi", None, "00100",
            -1.2921, 36.8219, "advocate", "professional", "+254 20 222 1234", "unverified", "scraper"),
    SeedRow("São Paulo Packaging", "BR", "São Paulo", None, "01310-100",
            -23.5505, -46.6333, "packaging supplier", "manufacturing", "+55 11 3251 4000", "unverified", "overture"),
)


@dataclass(frozen=True)
class PreparedRow:
    row: SeedRow
    country: str
    city: str | None
    suburb: str | None
    postcode: str | None
    phone_e164: str
    category_id: str | None
    geo_status: str
    corrections: tuple[str, ...]


def prepare(row: SeedRow) -> PreparedRow:
    """Run one row through the normalizers, exactly as ingest would."""
    location = normalize_location(
        row.country, city=row.city, suburb=row.suburb, postcode=row.postcode
    )
    phone = normalize_phone(row.phone_raw, row.country)
    if phone is None:
        raise ValueError(f"{row.name}: phone {row.phone_raw!r} is not valid for {row.country}")
    # Validate the point against the *corrected* city, not the raw input: an area
    # entered in the city box must not be judged against itself.
    geo = check_point(location.country, location.city, row.lat, row.lon)
    return PreparedRow(
        row=row,
        country=location.country,
        city=location.city,
        suburb=location.suburb,
        postcode=location.postcode,
        phone_e164=phone,
        category_id=resolve_category(row.category, location.country),
        geo_status=geo.status,
        corrections=location.corrections,
    )


def prepare_all() -> list[PreparedRow]:
    return [prepare(row) for row in SEED_ROWS]
