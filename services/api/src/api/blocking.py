"""Domain blocking policy engine.

This is the part of the blocker that can ship today: a category-aware domain
matcher with presets, an SSRF-safe URL parser and honest coverage reporting.
The DNS sinkhole that consumes it lives in the shell (Phase E); without it this
engine is still usable for request interception in the webview.

Licence rules (verified 2026-12-07):
  * bundled seeds are written here from public facts, so they carry no third-party
    licence obligation;
  * GPL filter lists (EasyList, uBlock, AdGuard, HaGeZi) are never bundled — the
    shell fetches them from their authors at runtime and attributes them;
  * non-commercial lists (Peter Lowe, Dan Pollock) are excluded entirely.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import urlsplit

# Categories, cheapest first. "adult" is deliberately separate so a family preset
# can block it without blocking a site's harmless first-party analytics.
SEED_RULES: dict[str, tuple[str, ...]] = {
    "adult": (
        "pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com",
        "youporn.com", "spankbang.com", "brazzers.com", "livejasmin.com", "chaturbate.com",
        "stripchat.com", "onlyfans.com", "fansly.com", "hqporner.com", "eporner.com",
        "beeg.com", "txxx.com", "drtuber.com", "tube8.com", "porn.com",
        "sex.com", "adultfriendfinder.com", "ashleymadison.com", "bongacams.com",
        "cam4.com", "jerkmate.com", "nudevista.com", "porntrex.com", "hclips.com",
        "motherless.com", "heavy-r.com", "empflix.com", "gotporn.com", "sexvid.xxx",
        "pornhd.com", "porndig.com", "vjav.com", "javhd.com", "hentai.com",
        "sextvx.com", "milfzr.com", "xcafe.com", "nuvid.com", "porn300.com",
        "anysex.com", "tubegalore.com", "pornoxo.com", "alphaporno.com", "definebabe.com",
        "private.com", "realitykings.com", "naughtyamerica.com", "bangbros.com",
        "mofos.com", "brazzersnetwork.com", "digitalplayground.com", "vivid.com",
    ),
    "gambling": (
        "bet365.com", "1xbet.com", "betway.com", "draftkings.com", "fanduel.com",
        "pokerstars.com", "888casino.com", "betfair.com", "williamhill.com", "unibet.com",
        "bovada.lv", "betmgm.com", "caesars.com", "leovegas.com", "22bet.com",
    ),
    "ads": (
        "doubleclick.net", "googlesyndication.com", "googleadservices.com", "adservice.google.com",
        "amazon-adsystem.com", "taboola.com", "outbrain.com", "criteo.com", "criteo.net",
        "pubmatic.com", "rubiconproject.com", "openx.net", "adnxs.com", "adsrvr.org",
        "smartadserver.com", "casalemedia.com", "media.net", "moatads.com", "sharethrough.com",
        "teads.tv", "spotxchange.com", "yieldmo.com", "sovrn.com", "indexww.com",
    ),
    "trackers": (
        "google-analytics.com", "googletagmanager.com", "analytics.google.com",
        "hotjar.com", "mixpanel.com", "segment.io", "segment.com", "amplitude.com",
        "fullstory.com", "mouseflow.com", "clarity.ms", "bat.bing.com",
        "facebook.net", "connect.facebook.net", "scorecardresearch.com", "quantserve.com",
        "branch.io", "adjust.com", "appsflyer.com", "kochava.com", "newrelic.com",
        "sentry.io", "bugsnag.com", "optimizely.com", "vwo.com", "heap.io",
    ),
    "malware": (
        "coinhive.com", "cryptoloot.pro", "coin-hive.com", "webminepool.com",
        "jsecoin.com", "minero.cc", "crypto-loot.com", "deepminer.net",
    ),
}

PRESETS: dict[str, frozenset[str]] = {
    "off": frozenset(),
    "family": frozenset({"adult", "gambling", "ads", "trackers", "malware"}),
    "strict": frozenset({"adult", "gambling", "ads", "trackers", "malware", "unknown"}),
}

CATEGORY_LABELS = {
    "adult": "Adult content",
    "gambling": "Gambling",
    "ads": "Advertising",
    "trackers": "Trackers",
    "malware": "Malware / crypto-mining",
    "unknown": "Unclassified domains (strict only)",
}

# Private ranges and odd schemes are refused so the checker cannot be used as an
# SSRF probe against the local network or the API itself.
_BLOCKED_HOSTS = re.compile(
    r"^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|169\.254\.|\[::1\])"
)


@dataclass(frozen=True)
class Decision:
    blocked: bool
    category: str | None
    matched_rule: str | None
    host: str | None
    reason: str | None = None

    def as_dict(self) -> dict[str, object]:
        return {
            "blocked": self.blocked,
            "category": self.category,
            "matched_rule": self.matched_rule,
            "host": self.host,
            "reason": self.reason,
        }


def host_of(url: str) -> str | None:
    """Return a normalised hostname, or None when the input is not a public http(s) URL."""
    text = (url or "").strip()
    if not text:
        return None
    if "://" not in text:
        text = "https://" + text
    try:
        parts = urlsplit(text)
    except ValueError:
        return None
    if parts.scheme not in {"http", "https"}:
        return None
    host = (parts.hostname or "").lower().rstrip(".")
    if not host or "." not in host:
        return None
    if _BLOCKED_HOSTS.match(host):
        return None
    return host


def _matches(host: str, rule: str) -> bool:
    return host == rule or host.endswith("." + rule)


class Blocker:
    def __init__(self, rules: dict[str, tuple[str, ...]] | None = None) -> None:
        self._rules = {category: tuple(domains) for category, domains in (rules or SEED_RULES).items()}
        self._index: list[tuple[str, str]] = sorted(
            ((rule, category) for category, domains in self._rules.items() for rule in domains),
            key=lambda pair: len(pair[0]),
            reverse=True,
        )

    def check(self, url: str, preset: str = "family") -> Decision:
        if preset not in PRESETS:
            return Decision(False, None, None, None, "unknown preset")
        host = host_of(url)
        if host is None:
            return Decision(False, None, None, None, "not a public http(s) URL")

        active = PRESETS[preset]
        for rule, category in self._index:
            if category in active and _matches(host, rule):
                return Decision(True, category, rule, host)
        return Decision(False, None, None, host)

    def status(self, preset: str = "family") -> dict[str, object]:
        active = PRESETS.get(preset, frozenset())
        categories = [
            {
                "category": category,
                "label": CATEGORY_LABELS[category],
                "domains": len(self._rules.get(category, ())),
                "active": category in active,
            }
            for category in CATEGORY_LABELS
        ]
        return {
            "preset": preset if preset in PRESETS else "family",
            "presets": list(PRESETS),
            "categories": categories,
            "bundled_domains": sum(len(domains) for domains in self._rules.values()),
            "adult_domains": len(self._rules.get("adult", ())),
            "coverage": "curated seed set; not a complete list of adult sites",
            "list_policy": (
                "Bundled seeds are public facts we maintain. GPL lists (EasyList, uBlock, AdGuard) "
                "are fetched from their authors at runtime by the shell and never redistributed. "
                "Non-commercial lists are excluded."
            ),
            "dns_sinkhole": {
                "shipped": False,
                "detail": (
                    "This build enforces policy for webview requests. The local DNS resolver "
                    "that blocks before the request is made ships with the desktop shell."
                ),
            },
            "fail_open": True,
        }


DEFAULT_BLOCKER = Blocker()
