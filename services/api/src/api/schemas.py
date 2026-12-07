"""Response models. Field names mirror `business_cards`."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class Card(BaseModel):
    id: str
    name: str
    name_local: str | None = None
    kind: str
    category_id: str | None = None
    country: str
    city: str | None = None
    suburb: str | None = None
    postcode: str | None = None
    lat: float | None = None
    lon: float | None = None
    verification_level: str
    primary_contact_type: str | None = None
    primary_contact: str | None = None
    primary_contact_trust: str | None = None
    website: str | None = None
    domain_root: str | None = None
    description_owner: str | None = None
    registry_authority: str | None = None
    registry_identifier: str | None = None
    registry_status: str | None = None
    registry_checked_at: str | None = None
    freshness_days: float | None = None
    distance_m: float | None = None
    live: bool = False
    source: str = "index"


class SearchResponse(BaseModel):
    query: str | None = None
    mode: str = "auto"
    engine: str = "postgres"
    total: int
    count: int
    cards: list[Card]


class BusinessDetailResponse(BaseModel):
    card: Card
    contacts: list[dict[str, Any]] = Field(default_factory=list)
    registries: list[dict[str, Any]] = Field(default_factory=list)
    hours: dict[str, Any] | None = None
    hours_verified_at: str | None = None


class XRayResponse(BaseModel):
    host: str
    found: bool
    business: Card | None = None
    contacts: list[dict[str, Any]] = Field(default_factory=list)
    registries: list[dict[str, Any]] = Field(default_factory=list)
    showcase: dict[str, Any] | None = None
    news: list[NewsItem] = Field(default_factory=list)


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
