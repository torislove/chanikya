"""DNS-safe subdomain validation, reserved slug protection, and deterministic hygiene helpers."""

from __future__ import annotations

import os
import re
from typing import Any

BASE_DOMAIN = os.environ.get("CHANIKYA_BASE_DOMAIN", "chanikya.co.in").lower()

RESERVED_SLUGS: frozenset[str] = frozenset(
    {
        "www",
        "api",
        "app",
        "admin",
        "mail",
        "auth",
        "sabha",
        "static",
        "cdn",
        "status",
        "docs",
        "help",
        "support",
    }
)

SLUG_REGEX = re.compile(r"^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$")


def validate_subdomain_slug(raw: str) -> tuple[bool, str, str | None]:
    """Validate and normalize a DNS-safe business subdomain slug."""
    slug = str(raw or "").strip().lower()
    for suffix in (f".{BASE_DOMAIN}", ".chanikya.in", ".chanikya.co.in"):
        if slug.endswith(suffix):
            slug = slug[: -len(suffix)]
            break

    if len(slug) < 3 or len(slug) > 63:
        return False, slug, "Subdomain slug must be between 3 and 63 characters."
    if not SLUG_REGEX.match(slug):
        return False, slug, "Subdomain slug may only contain lowercase letters, numbers, and interior hyphens."
    if slug in RESERVED_SLUGS:
        return False, slug, f'"{slug}" is a reserved system subdomain and cannot be claimed.'
    return True, slug, None


def extract_subdomain_from_host(
    host_header: str | None,
    query_subdomain: str | None = None,
    base_domain: str = BASE_DOMAIN,
) -> dict[str, Any]:
    """Extract apex, reserved, or tenant subdomain from Host header or ?subdomain preview."""
    override = str(query_subdomain or "").strip().lower()
    if override:
        if override in RESERVED_SLUGS:
            return {"mode": "reserved", "host": override, "slug": override}
        ok, slug, _ = validate_subdomain_slug(override)
        return {"mode": "subdomain" if ok else "apex", "host": override, "slug": slug if ok else None}

    clean_host = str(host_header or "").split(":")[0].strip().lower()
    for domain in {base_domain, "chanikya.in", "chanikya.co.in"}:
        if clean_host in (domain, f"www.{domain}"):
            return {"mode": "apex", "host": clean_host}
        if clean_host.endswith(f".{domain}"):
            sub = clean_host[: -(len(domain) + 1)]
            if sub in RESERVED_SLUGS:
                return {"mode": "reserved", "host": clean_host, "slug": sub}
            ok, slug, _ = validate_subdomain_slug(sub)
            return {"mode": "subdomain" if ok else "apex", "host": clean_host, "slug": slug if ok else None}

    return {"mode": "apex", "host": clean_host}


def deterministic_editorial_clean(
    name: str,
    category: str | None,
    city: str | None,
    country: str,
    description: str | None,
) -> str:
    """Zero-AI deterministic normalization of noisy directory descriptions."""
    raw = re.sub(r"\s+", " ", (description or "").strip())
    if len(raw) >= 24:
        capped = raw[0].upper() + raw[1:]
        return capped if capped.endswith((".", "!", "?")) else f"{capped}."
    cat_label = (category or "business").replace("_", " ").lower()
    loc = ", ".join(p for p in (city, country) if p)
    return f"{name.strip()} offers {cat_label} services in {loc}." if loc else f"{name.strip()} provides {cat_label} services."
