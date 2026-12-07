"""Response models. Field names mirror `business_cards`."""

from __future__ import annotations

from pydantic import BaseModel, Field


class Card(BaseModel):
    id: str
    name: str
    kind: str
    category_id: str | None = None
    country: str
    city: str | None = None
    suburb: str | None = None
    postcode: str | None = None
    verification_level: str
    primary_contact_type: str | None = None
    primary_contact: str | None = None
    primary_contact_trust: str | None = None
    registry_status: str | None = None
    freshness_days: float | None = None
    distance_m: float | None = None
    live: bool = False
    source: str = "index"


class SearchResponse(BaseModel):
    query: str | None = None
    mode: str = "auto"
    total: int
    count: int
    cards: list[Card]


class SubmissionAccepted(BaseModel):
    id: str
    state: str
    detail: str


class NewsItem(BaseModel):
    id: str
    headline: str
    source_name: str
    canonical_url: str
    published_at: str | None = None
    country_tag: str | None = None
    sector_tag: str | None = None


class MarketsSnapshot(BaseModel):
    as_of: str
    simulated: bool
    tickers: dict[str, float]
    previous_close: dict[str, float] = Field(default_factory=dict)


class PulseResponse(BaseModel):
    businesses: int
    countries: int
    reachable_pct: float
    fresh_pct: float
    top_cities: list[dict[str, str | int]]
