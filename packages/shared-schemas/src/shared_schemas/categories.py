"""Canonical category taxonomy seed.

One tree, per-market aliases. The code arrays are a partial sample mapping and
are marked as such: complete them against the official tables before Phase 2
claims industry-code coverage. Resolution is worldwide: any country uses the
`common` aliases, and launch markets add their own spellings on top.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .enums import normalize_country


@dataclass(frozen=True)
class Category:
    id: str
    name: str
    sector: str
    aliases: dict[str, tuple[str, ...]]
    naics: tuple[str, ...] = ()
    sic_uk: tuple[str, ...] = ()
    anzsic: tuple[str, ...] = ()
    nic_in: tuple[str, ...] = ()
    uae_activity: tuple[str, ...] = ()


SEED_CATEGORIES: tuple[Category, ...] = (
    Category(
        id="restaurants",
        name="Restaurants",
        sector="food",
        aliases={
            "IN": ("restaurant", "dhaba", "bhojanalaya", "hotel mess"),
            "AE": ("مطعم",),
            "common": ("eatery", "dining", "bistro", "trattoria"),
        },
        naics=("722511",),
        sic_uk=("56101",),
    ),
    Category(
        id="cafes",
        name="Cafés and coffee shops",
        sector="food",
        aliases={"AE": ("مقهى",), "common": ("cafe", "coffee shop", "bakery cafe")},
        naics=("722515",),
    ),
    Category(
        id="cloud-kitchens",
        name="Cloud kitchens",
        sector="food",
        aliases={"IN": ("cloud kitchen", "delivery kitchen"), "common": ("ghost kitchen",)},
        naics=("722511",),
    ),
    Category(
        id="grocery-retail",
        name="Grocery and provisions",
        sector="retail",
        aliases={
            "IN": ("kirana", "kirana store", "provision store", "general store"),
            "US": ("bodega", "corner store"),
            "GB": ("corner shop", "off licence"),
            "common": ("supermarket", "grocer", "mini market"),
        },
        naics=("445110",),
        sic_uk=("47110",),
    ),
    Category(
        id="pharmacies",
        name="Pharmacies",
        sector="health",
        aliases={"IN": ("medical store", "davakhana"), "AE": ("صيدلية",), "common": ("chemist", "drugstore")},
        naics=("446110",),
        sic_uk=("47730",),
    ),
    Category(
        id="dentists",
        name="Dentists",
        sector="health",
        aliases={
            "IN": ("dental clinic", "dentist clinic"),
            "common": ("dentist", "dental surgery", "orthodontist"),
        },
        naics=("621210",),
        sic_uk=("86230",),
    ),
    Category(
        id="clinics",
        name="Clinics and medical practices",
        sector="health",
        aliases={"AE": ("عيادة",), "IN": ("polyclinic",), "common": ("medical centre", "doctor")},
        naics=("621111",),
    ),
    Category(
        id="gyms",
        name="Gyms and fitness studios",
        sector="personal-care",
        aliases={"common": ("fitness centre", "fitness studio", "health club", "gym")},
        naics=("713940",),
        sic_uk=("93130",),
    ),
    Category(
        id="salons",
        name="Salons and barbers",
        sector="personal-care",
        aliases={"IN": ("parlour", "beauty parlour"), "GB": ("hairdresser", "barber shop")},
        naics=("812112",),
        sic_uk=("96020",),
    ),
    Category(
        id="auto-repair",
        name="Auto repair and servicing",
        sector="automotive",
        aliases={"IN": ("garage", "car service centre"), "common": ("mechanic", "tyre shop", "auto shop")},
        naics=("811111",),
        sic_uk=("45200",),
    ),
    Category(
        id="packaging-manufacturers",
        name="Packaging manufacturers",
        sector="manufacturing",
        aliases={"IN": ("box manufacturer", "corrugated box"), "common": ("packaging supplier",)},
        naics=("322211",),
    ),
    Category(
        id="cnc-machining",
        name="Precision machining and CNC job work",
        sector="manufacturing",
        aliases={"common": ("machine shop", "cnc", "job work", "machining")},
        naics=("332710",),
    ),
    Category(
        id="textile-manufacturers",
        name="Textile manufacturers",
        sector="manufacturing",
        aliases={"common": ("textile mill", "garment maker", "fabric mill", "weaving unit")},
        naics=("313210",),
    ),
    Category(
        id="printing",
        name="Printing services",
        sector="manufacturing",
        aliases={"common": ("print shop", "offset printing", "printer")},
        naics=("323111",),
        sic_uk=("18129",),
    ),
    Category(
        id="recycling",
        name="Recycling and waste recovery",
        sector="manufacturing",
        aliases={"common": ("scrap dealer", "recycler", "waste recovery")},
        naics=("423930",),
    ),
    Category(
        id="freight-forwarders",
        name="Freight forwarders and customs agents",
        sector="logistics",
        aliases={"IN": ("cha", "clearing agent"), "common": ("logistics agent", "forwarder", "customs broker")},
        naics=("488510",),
        sic_uk=("49410",),
    ),
    Category(
        id="wholesale-distributors",
        name="Wholesalers and distributors",
        sector="logistics",
        aliases={"IN": ("wholesaler", "distributor", "stockist"), "common": ("trade supplier", "distributor")},
        naics=("423990",),
    ),
    Category(
        id="exporters-importers",
        name="Exporters and importers",
        sector="logistics",
        aliases={"IN": ("exporter", "importer", "merchant exporter"), "common": ("trading house",)},
        naics=("425120",),
    ),
    Category(
        id="real-estate-agents",
        name="Real estate agents",
        sector="real-estate",
        aliases={"AE": ("عقارات",), "GB": ("estate agent", "letting agent"), "US": ("realtor",)},
        naics=("531210",),
        sic_uk=("68310",),
    ),
    Category(
        id="chartered-accountants",
        name="Chartered accountants and tax advisors",
        sector="finance",
        aliases={"IN": ("ca", "tax consultant"), "GB": ("accountant", "bookkeeper"), "common": ("cpa", "tax advisor")},
        naics=("541211",),
        sic_uk=("69201",),
    ),
    Category(
        id="lawyers",
        name="Lawyers and legal services",
        sector="professional",
        aliases={
            "IN": ("advocate", "vakil"),
            "GB": ("solicitor", "barrister"),
            "common": ("attorney", "law firm", "lawyer", "advocate"),
        },
        naics=("541110",),
        sic_uk=("69102",),
    ),
    Category(
        id="architects",
        name="Architects",
        sector="professional",
        aliases={"IN": ("architect", "vaastu consultant")},
        naics=("541310",),
        sic_uk=("71111",),
    ),
    Category(
        id="it-services",
        name="IT services and software development",
        sector="it",
        aliases={"common": ("software company", "it company", "web development")},
        naics=("541512",),
        sic_uk=("62020",),
    ),
    Category(
        id="graphic-designers",
        name="Graphic and brand designers",
        sector="creative",
        aliases={"common": ("design studio", "branding agency", "graphic designer")},
        naics=("541430",),
    ),
    Category(
        id="marketing-agencies",
        name="Marketing and advertising agencies",
        sector="creative",
        aliases={"common": ("digital agency", "ad agency", "marketing agency")},
        naics=("541613",),
    ),
    Category(
        id="translation-services",
        name="Translation and interpreting",
        sector="professional",
        aliases={"AE": ("ترجمة",), "common": ("translator", "interpreter", "translation agency")},
        naics=("541930",),
    ),
    Category(
        id="electrical-contractors",
        name="Electrical contractors",
        sector="construction",
        aliases={"IN": ("electrician",), "US": ("electrician",), "common": ("electrical services",)},
        naics=("238210",),
        sic_uk=("43210",),
    ),
    Category(
        id="plumbers",
        name="Plumbers",
        sector="construction",
        aliases={"US": ("plumbing contractor",), "GB": ("heating engineer",), "common": ("plumber",)},
        naics=("238220",),
        sic_uk=("43220",),
    ),
    Category(
        id="construction-contractors",
        name="Construction contractors",
        sector="construction",
        aliases={"IN": ("civil contractor", "builder"), "common": ("building contractor", "construction company")},
        naics=("236220",),
        sic_uk=("41201",),
    ),
    Category(
        id="tutors",
        name="Tutors and coaching centres",
        sector="education",
        aliases={"IN": ("tuition", "coaching class", "classes"), "common": ("tutoring", "tutor")},
        naics=("611691",),
    ),
)


def _key(text: str) -> str:
    return re.sub(r"[^\w]+", " ", text.lower()).strip()


def _aliases(category: Category, market: str | None) -> list[str]:
    names = [category.name, category.id.replace("-", " ")]
    names.extend(category.aliases.get("common", ()))
    if market is not None:
        names.extend(category.aliases.get(market, ()))
    return [_key(name) for name in names]


def resolve_category(text: str | None, country: str | None = None) -> str | None:
    """Resolve a category name or alias to a canonical id, or None if unknown.

    Any ISO country works: `common` aliases apply everywhere, and the launch
    markets add their own spellings.

    Exact matches win. A token-subset match is accepted only when exactly one
    category matches ("cnc job work" -> precision machining); ambiguity returns
    None rather than a guess, per the plan's fallback rule.
    """
    key = _key(text or "")
    if not key:
        return None
    market = normalize_country(country)
    query_tokens = set(key.split())

    for category in SEED_CATEGORIES:
        if key in _aliases(category, market):
            return category.id

    partial: list[str] = []
    for category in SEED_CATEGORIES:
        for alias in _aliases(category, market):
            alias_tokens = set(alias.split())
            if alias_tokens and (alias_tokens <= query_tokens or query_tokens <= alias_tokens):
                partial.append(category.id)
                break
    return partial[0] if len(partial) == 1 else None


def get_category(category_id: str) -> Category | None:
    for category in SEED_CATEGORIES:
        if category.id == category_id:
            return category
    return None


def industries_for(category_id: str) -> dict[str, tuple[str, ...]]:
    """Code arrays for one category, empty where the mapping is not yet verified."""
    category = get_category(category_id)
    if category is None:
        return {}
    return {
        "naics": category.naics,
        "sic_uk": category.sic_uk,
        "anzsic": category.anzsic,
        "nic_in": category.nic_in,
        "uae_activity": category.uae_activity,
    }
