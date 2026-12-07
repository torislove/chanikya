"""Entity matching signals and decisions.

A merge needs strong agreement, and a wrong merge is worse than two visible
records, so the thresholds are deliberately conservative: below REVIEW the two
records stay separate and are not hidden from the user.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import urlsplit

from .geo import haversine_km

MERGE_THRESHOLD = 0.85
REVIEW_THRESHOLD = 0.50

#: Second-level labels that need three labels for the registrable domain.
SECOND_LEVEL = frozenset(
    {
        "co.in", "net.in", "org.in", "co.uk", "org.uk", "ac.uk", "com.au",
        "net.au", "org.au", "co.ae", "com.ae", "org.ae", "co.nz",
    }
)

LEGAL_TOKENS = frozenset(
    {
        "pvt", "ltd", "private", "limited", "llp", "inc", "llc", "corp",
        "corporation", "co", "company", "plc", "pty", "gmbh", "fze", "fzco",
        "est", "establishment",
    }
)


@dataclass(frozen=True)
class Candidate:
    """The fields available for one side of a comparison."""

    phone_e164: str | None = None
    domain_root: str | None = None
    name: str = ""
    city: str | None = None
    lat: float | None = None
    lon: float | None = None


@dataclass(frozen=True)
class Decision:
    score: float
    action: str  # merge | review | separate
    reasons: tuple[str, ...]

    def explain(self) -> str:
        joined = "; ".join(self.reasons) if self.reasons else "no shared signal"
        return f"{self.action} ({self.score:.3f}): {joined}"


def domain_root(value: str | None) -> str | None:
    """Reduce a URL or host to its registrable domain, without a public suffix list."""
    if not value:
        return None
    text = value.strip().lower()
    if "://" not in text:
        text = "//" + text
    host = urlsplit(text).hostname
    if not host:
        return None
    host = host.removeprefix("www.")
    if not re.fullmatch(r"[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+", host):
        return None
    parts = host.split(".")
    if len(parts) < 2:
        return host
    if len(parts) >= 3 and ".".join(parts[-2:]) in SECOND_LEVEL:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def normalize_name(name: str) -> str:
    """Lowercase, drop punctuation and legal suffixes, collapse whitespace."""
    tokens = re.findall(r"[^\W_]+", name.lower(), flags=re.UNICODE)
    kept = [token for token in tokens if token not in LEGAL_TOKENS]
    return " ".join(kept) if kept else " ".join(tokens)


def name_similarity(left: str, right: str) -> float:
    """Token Jaccard similarity on normalised names."""
    a = set(normalize_name(left).split())
    b = set(normalize_name(right).split())
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def evaluate(left: Candidate, right: Candidate) -> Decision:
    signals: list[tuple[float, str]] = []
    same_domain = False
    distance_km: float | None = None

    if left.phone_e164 and left.phone_e164 == right.phone_e164:
        signals.append((0.90, f"same phone {left.phone_e164}"))

    if left.domain_root and left.domain_root == right.domain_root:
        same_domain = True
        signals.append((0.85, f"same domain {left.domain_root}"))

    similarity = name_similarity(left.name, right.name)
    if similarity > 0:
        signals.append((0.60 * similarity, f"name similarity {similarity:.2f}"))

    if None not in (left.lat, left.lon, right.lat, right.lon):
        distance_km = haversine_km(left.lat, left.lon, right.lat, right.lon)
        if distance_km <= 0.15:
            signals.append((0.35, f"{distance_km * 1000:.0f} m apart"))
        elif distance_km <= 1.0:
            signals.append((0.15, f"{distance_km:.1f} km apart"))

    if left.city and right.city and left.city.strip().lower() == right.city.strip().lower():
        signals.append((0.10, f"same city {left.city}"))

    score = 1.0
    for weight, _ in signals:
        score *= 1.0 - weight
    score = round(1.0 - score, 3)

    # A chain shares a domain across cities: same site, different business.
    if same_domain and distance_km is not None and distance_km > 50:
        return Decision(
            score=min(score, 0.6),
            action="review",
            reasons=tuple(reason for _, reason in signals)
            + ("shared domain too far apart to be one site",),
        )

    if score >= MERGE_THRESHOLD:
        action = "merge"
    elif score >= REVIEW_THRESHOLD:
        action = "review"
    else:
        action = "separate"
    return Decision(score=score, action=action, reasons=tuple(reason for _, reason in signals))
