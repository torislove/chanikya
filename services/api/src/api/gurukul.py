"""Gurukul: free, open scholarly and study sources behind one query.

Every adapter returns the same shape, names its licence, and links to the
canonical page instead of mirroring content. All sources are permissively
licensed or public-domain metadata; nothing copyleft is redistributed.

Network calls are injected as an `httpx.AsyncClient` so tests can run against a
mock transport with no internet.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from urllib.parse import quote

import httpx

logger = logging.getLogger(__name__)

ATOM = "{http://www.w3.org/2005/Atom}"
TIMEOUT = 8.0
USER_AGENT = "Chanikya/0.1 (+study search; contact via app)"


@dataclass(frozen=True)
class Source:
    id: str
    label: str
    licence: str
    detail: str


SOURCES: dict[str, Source] = {
    "openalex": Source(
        "openalex",
        "OpenAlex",
        "CC0-1.0 metadata",
        "250M+ scholarly works, open metadata, no key required.",
    ),
    "arxiv": Source(
        "arxiv",
        "arXiv",
        "Metadata reuse permitted; PDFs per paper",
        "Preprints in physics, maths, CS and more. Links go to the paper page.",
    ),
    "pubmed": Source(
        "pubmed",
        "PubMed",
        "Public-domain metadata (NLM)",
        "Biomedical abstracts. Full text only where the publisher opens it.",
    ),
    "gutenberg": Source(
        "gutenberg",
        "Project Gutenberg",
        "Public domain (US)",
        "70k+ free books. Public domain status differs by country.",
    ),
    "openstax": Source(
        "openstax",
        "OpenStax",
        "CC-BY-4.0 textbooks",
        "Peer-reviewed, free university textbooks. Attribution required.",
    ),
    "github": Source(
        "github",
        "GitHub",
        "Repository licences vary",
        "Code and course repositories. Read the repo licence before reuse.",
    ),
}

DEFAULT_SOURCES: tuple[str, ...] = ("openalex", "arxiv", "pubmed", "openstax", "gutenberg")


@dataclass
class Item:
    source: str
    title: str
    url: str
    authors: str | None = None
    year: int | None = None
    kind: str = "paper"
    summary: str | None = None
    open_access: bool = False
    extra: dict[str, str] = field(default_factory=dict)

    def as_dict(self) -> dict:
        return {
            "source": self.source,
            "source_label": SOURCES[self.source].label,
            "licence": SOURCES[self.source].licence,
            "title": self.title,
            "url": self.url,
            "authors": self.authors,
            "year": self.year,
            "kind": self.kind,
            "summary": self.summary,
            "open_access": self.open_access,
            "extra": self.extra,
        }


def _clean(text: str | None, limit: int = 320) -> str | None:
    if not text:
        return None
    plain = re.sub(r"<[^>]+>", "", text)
    plain = re.sub(r"\s+", " ", plain).strip()
    return plain[:limit] or None


# ---------------------------------------------------------------- OpenAlex


def parse_openalex(payload: dict) -> list[Item]:
    items: list[Item] = []
    for work in payload.get("results") or []:
        title = _clean(work.get("title"), 300)
        url = work.get("doi") or (work.get("primary_location") or {}).get("landing_page_url")
        if not title or not url:
            continue
        authors = [
            (authorship.get("author") or {}).get("display_name")
            for authorship in work.get("authorships") or []
        ]
        items.append(
            Item(
                source="openalex",
                title=title,
                url=url if str(url).startswith("http") else f"https://doi.org/{url}",
                authors=", ".join(name for name in authors if name)[:200] or None,
                year=work.get("publication_year"),
                summary=_clean(abstract_from_inverted(work.get("abstract_inverted_index"))),
                open_access=bool((work.get("open_access") or {}).get("is_oa")),
                extra={"cited_by": str(work.get("cited_by_count") or 0)},
            )
        )
    return items


def abstract_from_inverted(index: dict[str, list[int]] | None) -> str | None:
    """OpenAlex ships abstracts as a word -> positions map. Rebuild the text."""
    if not index:
        return None
    positioned: list[tuple[int, str]] = []
    for word, positions in index.items():
        for position in positions:
            positioned.append((position, word))
    positioned.sort()
    return " ".join(word for _, word in positioned)


# ---------------------------------------------------------------- arXiv


def parse_arxiv(body: bytes) -> list[Item]:
    root = ET.fromstring(body)
    items: list[Item] = []
    for entry in root.findall(f"{ATOM}entry"):
        title = _clean(entry.findtext(f"{ATOM}title"), 300)
        link = entry.findtext(f"{ATOM}id")
        if not title or not link:
            continue
        authors = [
            _clean(node.findtext(f"{ATOM}name"), 80)
            for node in entry.findall(f"{ATOM}author")
        ]
        published = entry.findtext(f"{ATOM}published") or ""
        items.append(
            Item(
                source="arxiv",
                title=title,
                url=link.strip(),
                authors=", ".join(name for name in authors if name)[:200] or None,
                year=int(published[:4]) if published[:4].isdigit() else None,
                summary=_clean(entry.findtext(f"{ATOM}summary")),
                open_access=True,
            )
        )
    return items


# ---------------------------------------------------------------- PubMed


def parse_pubmed(payload: dict) -> list[Item]:
    """esummary JSON: result keys are ids plus a 'uids' list."""
    result = payload.get("result") or {}
    items: list[Item] = []
    for pmid in result.get("uids") or []:
        record = result.get(pmid) or {}
        title = _clean(record.get("title"), 300)
        if not title:
            continue
        authors = ", ".join(
            author.get("name", "") for author in record.get("authors") or [] if author.get("name")
        )
        year = None
        for key in ("pubdate", "epubdate"):
            digits = re.findall(r"\d{4}", record.get(key) or "")
            if digits:
                year = int(digits[0])
                break
        items.append(
            Item(
                source="pubmed",
                title=title.rstrip("."),
                url=f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                authors=authors[:200] or None,
                year=year,
                summary=_clean(record.get("fulljournalname")),
                extra={"journal": _clean(record.get("source"), 80) or ""},
            )
        )
    return items


# ---------------------------------------------------------------- Gutenberg


def parse_gutenberg(payload: dict) -> list[Item]:
    items: list[Item] = []
    for book in payload.get("results") or []:
        title = _clean(book.get("title"), 300)
        if not title:
            continue
        authors = ", ".join(book.get("authors") or [])[:200] or None
        items.append(
            Item(
                source="gutenberg",
                title=title,
                url=f"https://www.gutenberg.org/ebooks/{book.get('id')}",
                authors=authors,
                year=None,
                kind="book",
                summary=_clean(" ".join(book.get("subjects") or []), 200),
                open_access=True,
                extra={"downloads": str(book.get("download_count") or 0)},
            )
        )
    return items


# ---------------------------------------------------------------- OpenStax


def parse_openstax(payload: dict) -> list[Item]:
    """OpenStax's book index is a small JSON array of book objects."""
    items: list[Item] = []
    for book in payload if isinstance(payload, list) else payload.get("books") or []:
        title = _clean(book.get("title"), 300)
        if not title:
            continue
        slug = book.get("slug") or book.get("uuid") or ""
        items.append(
            Item(
                source="openstax",
                title=title,
                url=f"https://openstax.org/details/books/{slug}" if slug else "https://openstax.org/subjects",
                authors=", ".join(book.get("authors") or [])[:200] or None,
                kind="textbook",
                summary=_clean(book.get("subject_name") or book.get("summary"), 200),
                open_access=True,
            )
        )
    return items


# ---------------------------------------------------------------- GitHub


def parse_github(payload: dict) -> list[Item]:
    items: list[Item] = []
    for repo in payload.get("items") or []:
        name = repo.get("full_name")
        if not name:
            continue
        licence = (repo.get("license") or {}).get("spdx_id") or "not declared"
        items.append(
            Item(
                source="github",
                title=name,
                url=repo.get("html_url") or f"https://github.com/{name}",
                authors=(repo.get("owner") or {}).get("login"),
                kind="code",
                summary=_clean(repo.get("description"), 200),
                open_access=True,
                extra={"stars": str(repo.get("stargazers_count") or 0), "licence": licence},
            )
        )
    return items


# ---------------------------------------------------------------- transport


async def _get(client: httpx.AsyncClient, url: str, **kwargs) -> httpx.Response:
    response = await client.get(url, headers={"User-Agent": USER_AGENT}, timeout=TIMEOUT, **kwargs)
    response.raise_for_status()
    return response


async def fetch_openalex(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    response = await _get(
        client,
        "https://api.openalex.org/works",
        params={"search": query, "per-page": limit, "mailto": "study@chanikya.app"},
    )
    return parse_openalex(response.json())


async def fetch_arxiv(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    search = quote(f"all:{query}")
    response = await _get(
        client,
        f"https://export.arxiv.org/api/query?search_query={search}&max_results={limit}",
    )
    return parse_arxiv(response.content)


async def fetch_pubmed(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    search = await _get(
        client,
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
        params={"db": "pubmed", "term": query, "retmax": limit, "retmode": "json"},
    )
    ids = (search.json().get("esearchresult") or {}).get("idlist") or []
    if not ids:
        return []
    summary = await _get(
        client,
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
        params={"db": "pubmed", "id": ",".join(ids), "retmode": "json"},
    )
    return parse_pubmed(summary.json())


async def fetch_gutenberg(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    response = await _get(client, "https://gutendex.com/books", params={"search": query})
    payload = response.json()
    payload["results"] = (payload.get("results") or [])[:limit]
    return parse_gutenberg(payload)


async def fetch_openstax(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    # OpenStax publishes no search API; the subject index is small enough to
    # filter locally, and every result links to the official book page.
    response = await _get(client, "https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,slug,authors,subject_name&limit=200")
    books = parse_openstax(response.json())
    needle = query.lower()
    matches = [
        item
        for item in books
        if needle in item.title.lower() or needle in (item.summary or "").lower()
    ]
    return matches[:limit]


async def fetch_github(client: httpx.AsyncClient, query: str, limit: int) -> list[Item]:
    response = await _get(
        client,
        "https://api.github.com/search/repositories",
        params={"q": f"{query} in:name,description", "per_page": limit},
        headers={"Accept": "application/vnd.github+json"},
    )
    return parse_github(response.json())


FETCHERS = {
    "openalex": fetch_openalex,
    "arxiv": fetch_arxiv,
    "pubmed": fetch_pubmed,
    "gutenberg": fetch_gutenberg,
    "openstax": fetch_openstax,
    "github": fetch_github,
}


def cache_key(query: str, sources: tuple[str, ...], limit: int) -> str:
    return f"gurukul:{limit}:{','.join(sorted(sources))}:{query.strip().lower()}"


async def search(
    query: str,
    sources: tuple[str, ...] = DEFAULT_SOURCES,
    limit: int = 8,
    client: httpx.AsyncClient | None = None,
) -> dict:
    """Query every requested source in parallel.

    A source that fails or times out is reported in `errors` and the others
    still return: a study search must not fail because arXiv is slow.
    """
    unknown = [source for source in sources if source not in FETCHERS]
    if unknown:
        raise ValueError(f"unknown source(s): {', '.join(unknown)}")
    if not query.strip():
        raise ValueError("query must not be empty")

    owns_client = client is None
    client = client or httpx.AsyncClient(follow_redirects=True)
    try:
        results = await asyncio.gather(
            *(FETCHERS[source](client, query, limit) for source in sources),
            return_exceptions=True,
        )
    finally:
        if owns_client:
            await client.aclose()

    items: list[Item] = []
    errors: list[dict[str, str]] = []
    per_source: dict[str, int] = {}
    for source, result in zip(sources, results, strict=True):
        if isinstance(result, BaseException):
            logger.info("gurukul source %s failed: %s", source, result)
            errors.append({"source": source, "detail": type(result).__name__})
            per_source[source] = 0
            continue
        per_source[source] = len(result)
        items.extend(result)

    items = dedupe(items)
    items.sort(key=lambda item: (item.year or 0), reverse=True)
    return {
        "query": query,
        "count": len(items),
        "per_source": per_source,
        "errors": errors,
        "items": [item.as_dict() for item in items],
    }


def dedupe(items: list[Item]) -> list[Item]:
    """The same paper appears in OpenAlex and arXiv; keep the richer record."""
    seen: dict[str, Item] = {}
    for item in items:
        key = re.sub(r"[^a-z0-9]", "", item.title.lower())[:90]
        existing = seen.get(key)
        if existing is None or (item.summary and not existing.summary):
            seen[key] = item
    return list(seen.values())


def as_json(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False)
