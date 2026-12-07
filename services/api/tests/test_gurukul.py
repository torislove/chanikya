"""Gurukul adapters: parsing, merging, partial failure and the HTTP routes.

Parsers are tested against captured shapes, not the live network, so a change
upstream shows up as a failing test rather than an empty page.
"""

from __future__ import annotations

import asyncio

import httpx
import pytest
from api.gurukul import (
    Item,
    abstract_from_inverted,
    dedupe,
    parse_arxiv,
    parse_github,
    parse_gutenberg,
    parse_openalex,
    parse_openstax,
    parse_pubmed,
    search,
)
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient

ARXIV_XML = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/2401.00001v1</id>
    <title>  Sparse   Retrieval for
      Small Corpora </title>
    <summary>We study retrieval with tiny indexes.</summary>
    <published>2024-01-02T00:00:00Z</published>
    <author><name>Ada Rao</name></author>
    <author><name>K. Mehta</name></author>
  </entry>
  <entry>
    <id>http://arxiv.org/abs/2401.00002v1</id>
    <title>Typo Tolerance in Practice</title>
    <summary>Fuzzy matching at scale.</summary>
    <published>2023-11-09T00:00:00Z</published>
    <author><name>N. Shah</name></author>
  </entry>
</feed>
"""


def test_abstract_from_inverted_rebuilds_sentences() -> None:
    index = {"Retrieval": [0], "is": [1], "hard": [2], "at": [3], "scale": [4]}
    assert abstract_from_inverted(index) == "Retrieval is hard at scale"
    assert abstract_from_inverted(None) is None


def test_parse_arxiv_collapses_whitespace_and_keeps_authors() -> None:
    items = parse_arxiv(ARXIV_XML)
    assert len(items) == 2
    assert items[0].title == "Sparse Retrieval for Small Corpora"
    assert items[0].authors == "Ada Rao, K. Mehta"
    assert items[0].year == 2024
    assert items[0].open_access is True
    assert items[0].url.endswith("2401.00001v1")


def test_parse_openalex_uses_doi_and_skips_untitled() -> None:
    payload = {
        "results": [
            {
                "title": "Geo Search at Scale",
                "doi": "https://doi.org/10.1/abc",
                "publication_year": 2025,
                "authorships": [{"author": {"display_name": "R. Iyer"}}],
                "open_access": {"is_oa": True},
                "cited_by_count": 12,
                "abstract_inverted_index": {"Geo": [0], "search": [1], "works": [2]},
            },
            {"title": None, "doi": "https://doi.org/10.1/none"},
        ]
    }
    items = parse_openalex(payload)
    assert len(items) == 1
    assert items[0].url == "https://doi.org/10.1/abc"
    assert items[0].summary == "Geo search works"
    assert items[0].extra["cited_by"] == "12"


def test_parse_openalex_prefixes_a_bare_doi() -> None:
    items = parse_openalex({"results": [{"title": "Bare", "doi": "10.5/xyz"}]})
    assert items[0].url == "https://doi.org/10.5/xyz"


def test_parse_pubmed_reads_uids_order() -> None:
    payload = {
        "result": {
            "uids": ["111", "222"],
            "111": {
                "title": "A trial of things.",
                "authors": [{"name": "S. Bose"}],
                "pubdate": "2021 Mar 4",
                "source": "Lancet",
                "fulljournalname": "The Lancet",
            },
            "222": {"title": "Second paper", "authors": [], "epubdate": "2019"},
        }
    }
    items = parse_pubmed(payload)
    assert [item.url for item in items] == [
        "https://pubmed.ncbi.nlm.nih.gov/111/",
        "https://pubmed.ncbi.nlm.nih.gov/222/",
    ]
    assert items[0].title == "A trial of things"
    assert items[0].year == 2021
    assert items[1].year == 2019


def test_parse_gutenberg_links_to_ebook_page() -> None:
    items = parse_gutenberg(
        {"results": [{"id": 84, "title": "Frankenstein", "authors": ["Shelley, Mary"], "subjects": ["Gothic"]}]}
    )
    assert items[0].url == "https://www.gutenberg.org/ebooks/84"
    assert items[0].kind == "book"


def test_parse_openstax_accepts_a_list() -> None:
    items = parse_openstax([{"title": "University Physics", "slug": "university-physics-2e", "authors": ["Ling"]}])
    assert items[0].url == "https://openstax.org/details/books/university-physics-2e"
    assert items[0].kind == "textbook"


def test_parse_github_reports_the_repo_licence() -> None:
    items = parse_github(
        {"items": [{"full_name": "o/r", "html_url": "https://github.com/o/r", "license": {"spdx_id": "MIT"}, "stargazers_count": 7}]}
    )
    assert items[0].extra == {"stars": "7", "licence": "MIT"}
    assert items[0].kind == "code"


def test_dedupe_prefers_the_record_with_a_summary() -> None:
    thin = Item(source="arxiv", title="Same Paper", url="https://a")
    rich = Item(source="openalex", title="same  paper!", url="https://b", summary="abstract")
    assert [item.source for item in dedupe([thin, rich])] == ["openalex"]


def test_one_failing_source_does_not_fail_the_search() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if "arxiv" in request.url.host:
            return httpx.Response(503)
        if "openalex" in request.url.host:
            return httpx.Response(200, json={"results": [{"title": "Found", "doi": "https://doi.org/10.1/x"}]})
        return httpx.Response(200, json={"result": {"uids": []}})

    transport = httpx.MockTransport(handler)

    async def run() -> dict:
        async with httpx.AsyncClient(transport=transport) as client:
            return await search("retrieval", ("openalex", "arxiv", "pubmed"), 5, client=client)

    payload = asyncio.run(run())

    assert payload["count"] == 1
    assert payload["per_source"]["arxiv"] == 0
    assert [error["source"] for error in payload["errors"]] == ["arxiv"]
    assert payload["items"][0]["licence"] == "CC0-1.0 metadata"


def test_unknown_source_is_refused() -> None:
    with pytest.raises(ValueError, match="unknown source"):
        asyncio.run(search("x", ("scihub",), 5))


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_sources_route_lists_licences() -> None:
    body = client().get("/gurukul/sources").json()
    licences = {source["id"]: source["licence"] for source in body["sources"]}
    assert licences["openalex"] == "CC0-1.0 metadata"
    assert "AGPL" not in " ".join(licences.values())


def test_search_route_rejects_unknown_source() -> None:
    response = client().get("/gurukul/search", params={"q": "physics", "sources": "scihub"})
    assert response.status_code == 422
