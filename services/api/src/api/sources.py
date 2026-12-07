"""Catalogue of open material sources and what we are allowed to do with each.

`policy` values:
  metadata      store the metadata (title, authors, date, link) in the index
  link_out      metadata plus a link to the publisher's own page; never a copy
  public_domain store the full text where the source confirms public domain status

Nothing here may bypass a paywall, a login wall or a licence. Non-commercial
licences (OpenStax, MIT OCW) are link-out only, because this product may not
bundle or adapt NC material.
"""

from __future__ import annotations

from typing import Any

SOURCES: list[dict[str, Any]] = [
    {
        "id": "openalex",
        "name": "OpenAlex",
        "pillar": "research",
        "license": "CC0 1.0",
        "policy": "metadata",
        "url": "https://openalex.org",
        "note": "Full metadata reuse, commercial included. Attribution welcome, not required.",
    },
    {
        "id": "arxiv",
        "name": "arXiv",
        "pillar": "research",
        "license": "Metadata CC0; e-prints author/publisher",
        "policy": "link_out",
        "url": "https://arxiv.org",
        "note": "Metadata is CC0. Full texts keep the author's licence: link to arXiv, never rehost.",
    },
    {
        "id": "pubmed",
        "name": "PubMed / PMC",
        "pillar": "research",
        "license": "Per article (CC BY, CC BY-NC, or publisher)",
        "policy": "link_out",
        "url": "https://pubmed.ncbi.nlm.nih.gov",
        "note": "Licence is per record. Only redistribute where that record says CC BY.",
    },
    {
        "id": "core",
        "name": "CORE",
        "pillar": "research",
        "license": "API licence (registration required)",
        "policy": "metadata",
        "url": "https://core.ac.uk",
        "note": "Commercial use allowed under their terms; an API key and licence are required.",
    },
    {
        "id": "openstax",
        "name": "OpenStax",
        "pillar": "study",
        "license": "CC BY-NC-SA 4.0",
        "policy": "link_out",
        "url": "https://openstax.org",
        "note": "Non-commercial. We link and attribute; we never bundle, adapt or sell it.",
    },
    {
        "id": "mit-ocw",
        "name": "MIT OpenCourseWare",
        "pillar": "study",
        "license": "CC BY-NC-SA 4.0",
        "policy": "link_out",
        "url": "https://ocw.mit.edu",
        "note": "Non-commercial. Link out with attribution; no rehosting, no adaptation.",
    },
    {
        "id": "gutenberg",
        "name": "Project Gutenberg",
        "pillar": "study",
        "license": "Public domain (US) per title",
        "policy": "public_domain",
        "url": "https://gutenberg.org",
        "note": "Host only titles confirmed public domain in the user's jurisdiction; keep the header.",
    },
    {
        "id": "wikidata",
        "name": "Wikidata",
        "pillar": "reference",
        "license": "CC0 1.0",
        "policy": "metadata",
        "url": "https://wikidata.org",
        "note": "Facts only, no attribution required. Safe to index.",
    },
    {
        "id": "wikipedia",
        "name": "Wikipedia",
        "pillar": "reference",
        "license": "CC BY-SA 4.0",
        "policy": "link_out",
        "url": "https://wikipedia.org",
        "note": "Share-alike: show short attributed excerpts with a link, never bulk-copy text.",
    },
    {
        "id": "oer-commons",
        "name": "OER Commons",
        "pillar": "study",
        "license": "Per resource",
        "policy": "metadata",
        "url": "https://oercommons.org",
        "note": "Aggregator: each resource carries its own licence. Record it per row.",
    },
    {
        "id": "youtube",
        "name": "YouTube (education)",
        "pillar": "study",
        "license": "YouTube Terms of Service",
        "policy": "link_out",
        "url": "https://youtube.com",
        "note": "Official embeds or links only. Stripping ads or downloading is prohibited.",
    },
    {
        "id": "github",
        "name": "GitHub",
        "pillar": "code",
        "license": "Per repository",
        "policy": "metadata",
        "url": "https://github.com",
        "note": "Read the repo licence before caching anything beyond metadata.",
    },
]

POLICIES = {
    "metadata": "Index the metadata; open the publisher's page for the content.",
    "link_out": "Index the metadata and link out; never copy the content.",
    "public_domain": "Host only when the source confirms public-domain status.",
}


def catalogue() -> dict[str, Any]:
    return {"policies": POLICIES, "sources": SOURCES}
