"""Business-only news ingestion and ranking (Phase 3).

Metadata only. We store the headline, the source, the timestamp, the canonical
link and our own tags. We never store article bodies, never rewrite a publisher
description as if it were ours, and never touch paywalled content.
"""

from __future__ import annotations

import logging
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime

import httpx

logger = logging.getLogger(__name__)

ATOM = "{http://www.w3.org/2005/Atom}"

# Headlines that are not business news. Filtering happens before storage, so the
# dashboard cannot be polluted by sport, celebrity or crime feeds.
_BLOCKED = re.compile(
    r"\b(celebrity|movie|bollywood|hollywood|cricket score|football transfer|"
    r"horoscope|astrology|lottery|obituary)\b",
    re.IGNORECASE,
)
_BUSINESS = re.compile(
    r"\b(market|markets|stocks?|shares?|equit(y|ies)|earnings|revenue|profit|loss|"
    r"merger|acquisition|ipo|listing|funding|valuation|gdp|inflation|deflation|"
    r"interest rate|rate cut|rate hike|tariff|export|import|trade|supply chain|"
    r"startup|hiring|layoffs?|retail|manufactur|factory|logistic|warehous|"
    r"real estate|property|bank|banking|fintech|insur|credit|lending|"
    r"sensex|nifty|nasdaq|ftse|dow jones|bse|nse|index|indices|"
    r"rally|slump|selloff|sell-off|surge|plunge|gains?|declines?|points|"
    r"econom(y|ic)|budget|policy rate|tax|subsid(y|ies)|quarter|q[1-4])\b",
    re.IGNORECASE,
)


SECTORS: dict[str, tuple[str, ...]] = {
    "finance": ("bank", "stocks", "shares", "ipo", "market", "nifty", "sensex", "inflation", "interest rate", "fintech"),
    "tech": ("tech", "software", "semiconductor", "chip", "ai", "startup", "cloud", "data centre", "data center"),
    "manufacturing": ("factory", "manufactur", "plant", "steel", "cement", "auto", "ev ", "battery"),
    "retail": ("retail", "consumer", "e-commerce", "ecommerce", "fmcg", "sales", "store"),
    "real_estate": ("real estate", "property", "housing", "rent", "office space", "builder"),
    "logistics": ("logistic", "shipping", "port", "freight", "supply chain", "warehouse", "airline"),
    "energy": ("oil", "gas", "energy", "solar", "renewable", "power", "coal"),
    "policy": ("tariff", "gdp", "budget", "tax", "policy", "rbi", "fed", "regulation", "export", "import"),
}


def sector_for(headline: str) -> tuple[str | None, float]:
    """Rule-based sector tag with a confidence that reflects how many cues matched.

    Keywords are curated, not learned, so the tag is auditable and cheap. A single
    cue yields 0.6; each further cue adds 0.1 up to 0.9.
    """
    text = headline.lower()
    scores: dict[str, int] = {}
    for sector, cues in SECTORS.items():
        hits = sum(1 for cue in cues if cue in text)
        if hits:
            scores[sector] = hits
    if not scores:
        return None, 0.0
    sector, hits = max(scores.items(), key=lambda pair: pair[1])
    return sector, min(0.9, 0.5 + 0.1 * hits)


@dataclass(frozen=True)
class FeedItem:
    headline: str
    canonical_url: str
    source_name: str
    # A real datetime: asyncpg binds timestamptz, it will not accept an ISO string.
    published_at: datetime | None
    country_tag: str | None
    sector_tag: str | None


def _clean(text: str | None) -> str:
    if not text:
        return ""
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", text)).strip()


def _published(entry: ET.Element) -> datetime | None:
    raw = entry.findtext(f"{ATOM}published") or entry.findtext(f"{ATOM}updated") or entry.findtext("pubDate")
    if not raw:
        return None
    try:
        moment = parsedate_to_datetime(raw)
    except (TypeError, ValueError):
        try:
            moment = datetime.fromisoformat(raw)
        except ValueError:
            return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC).replace(microsecond=0)


def _link(entry: ET.Element) -> str | None:
    for node in entry.findall(f"{ATOM}link"):
        href = node.get("href")
        if href and node.get("rel", "alternate") == "alternate":
            return href
    plain = entry.findtext("link")
    if plain:
        return plain.strip()
    guid = entry.findtext("guid")
    return guid.strip() if guid and guid.startswith("http") else None


def classify(headline: str) -> bool:
    """True when a headline is business-relevant and not off-topic noise.

    Curated cues only: an index name, a price move or a commercial noun. A feed
    labelled "business" still carries sport and celebrity stories, so filtering
    happens here rather than trusting the feed.
    """
    return bool(_BUSINESS.search(headline)) and not _BLOCKED.search(headline)


def parse_feed(body: bytes, source_name: str, country_tag: str | None = None) -> list[FeedItem]:
    root = ET.fromstring(body)
    entries = root.findall(f"{ATOM}entry") or root.findall("./channel/item")
    items: list[FeedItem] = []
    for entry in entries:
        headline = _clean(entry.findtext(f"{ATOM}title") or entry.findtext("title"))
        url = _link(entry)
        if not headline or not url or not classify(headline):
            continue
        items.append(
            FeedItem(
                headline=headline[:400],
                canonical_url=url,
                source_name=source_name,
                published_at=_published(entry),
                country_tag=country_tag,
                sector_tag=sector_for(headline)[0],
            )
        )
    return items


async def fetch_feed(url: str, source_name: str, country_tag: str | None = None) -> list[FeedItem]:
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
        response = await client.get(url, headers={"User-Agent": "Chanikya/0.1 (+news metadata)"})
        response.raise_for_status()
        return parse_feed(response.content, source_name, country_tag)


def dedupe(items: list[FeedItem]) -> list[FeedItem]:
    """Same URL twice is one story; same headline from two feeds keeps the first."""
    seen_urls: set[str] = set()
    seen_titles: set[str] = set()
    unique: list[FeedItem] = []
    for item in items:
        title_key = re.sub(r"[^a-z0-9 ]", "", item.headline.lower())[:80]
        if item.canonical_url in seen_urls or title_key in seen_titles:
            continue
        seen_urls.add(item.canonical_url)
        seen_titles.add(title_key)
        unique.append(item)
    return unique
