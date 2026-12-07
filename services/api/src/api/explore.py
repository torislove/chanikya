"""Pre-computed Knowledge & Commerce Graph builder for Chanikya's Viśva-Canvas (/explore).

Constructs deterministic, golden-angle community-clustered graph shards (`nodes`,
`edges`, `metrics`) uniting Artha Commerce, Gurukul Open Study, Kārya 3-Lane Jobs,
and Pratiṣṭhā Showcase Guilds so the browser renders 60fps Canvas 2D and lazy Three.js
views without client-side physics jitter.
"""

from __future__ import annotations

import math
from typing import Any

from shared_schemas.categories import PILLARS, SEED_CATEGORIES

from .gurukul import SOURCES
from .jobs import lane_for_job
from .repository import Repository

CURATED_CONCEPTS: list[tuple[str, str, str, list[str]]] = [
    ("concept:linear-algebra", "Linear Algebra", "concept", ["openstax", "arxiv", "openalex"]),
    ("concept:cnc-manufacturing", "CNC & Precision Machining", "concept", ["core", "gutenberg"]),
    ("concept:clinical-dentistry", "Clinical Dentistry", "concept", ["openalex", "core"]),
    ("concept:solar-engineering", "Solar Photovoltaics", "concept", ["arxiv", "openstax"]),
    ("concept:hindi-sanskrit-nlp", "Indic NLP & Sanskrit", "concept", ["arxiv", "openalex", "gutenberg"]),
    ("concept:small-business-finance", "SMB Supply & GST Accounting", "concept", ["openstax", "core"]),
]


def _spiral_pos(idx: int, total: int, ring_radius: float, cluster_angle: float, spread: float = 160.0) -> tuple[float, float, float]:
    t = (idx + 0.5) / max(total, 1)
    angle = cluster_angle + idx * 2.399963229728653
    r = ring_radius + math.sqrt(t) * spread
    x = r * math.cos(angle)
    y = r * math.sin(angle)
    z = math.sin(angle * 2.0 + t * 4.0) * 140.0
    return round(x, 1), round(y, 1), round(z, 1)


async def build_explore_graph(
    *,
    repository: Repository,
    pool: Any = None,
    domain: str = "unified",
    country: str | None = None,
    limit: int = 120,
) -> dict[str, Any]:
    """Assemble pre-laid-out nodes, cited edges, and ledger metrics."""
    norm_domain = domain if domain in {"unified", "artha", "gurukul", "karya"} else "unified"
    nodes: dict[str, dict[str, Any]] = {}
    edges: list[dict[str, Any]] = []
    seen_edges: set[tuple[str, str, str]] = set()

    def add_node(
        nid: str,
        label: str,
        kind: str,
        *,
        subtitle: str = "",
        group: int = 0,
        rank: float = 1.0,
        citation: str = "",
        pos: tuple[float, float, float] | None = None,
        meta: dict[str, Any] | None = None,
    ) -> None:
        if nid in nodes:
            return
        idx = len(nodes)
        cluster_ang = (group % 8) * (math.pi / 4.0)
        x, y, z = pos or _spiral_pos(idx, max(limit, 32), ring_radius=120.0 + (group % 4) * 130.0, cluster_angle=cluster_ang)
        nodes[nid] = {
            "id": nid,
            "label": label,
            "kind": kind,
            "subtitle": subtitle,
            "group": group,
            "rank": rank,
            "citation": citation,
            "x": x,
            "y": y,
            "z": z,
            "meta": meta or {},
        }

    def add_edge(
        source: str,
        target: str,
        kind: str,
        label: str,
        *,
        citation: str = "",
        review: bool = False,
    ) -> None:
        if source == target or source not in nodes or target not in nodes:
            return
        sig = (source, target, label)
        if sig in seen_edges:
            return
        seen_edges.add(sig)
        edges.append({
            "id": f"e-{len(edges) + 1}",
            "source": source,
            "target": target,
            "kind": kind,
            "label": label,
            "citation": citation,
            "review": review,
        })

    # 1. Artha: Businesses, Cities, Categories & Legal Registries
    if norm_domain in {"unified", "artha"}:
        biz_rows, _ = await repository.search(
            q=None,
            country=country,
            city=None,
            category=None,
            lat=None,
            lon=None,
            radius_m=None,
            limit=min(limit, 80),
            offset=0,
        )
        cat_lookup = {c.id: c for c in SEED_CATEGORIES}
        for i, b in enumerate(biz_rows):
            bid = f"biz:{b['id']}"
            trust = b.get("primary_contact_trust") or "unverified"
            verif = b.get("verification_level") or "indexed"
            reg_auth = b.get("registry_authority")
            reg_id = b.get("registry_identifier")
            cite = f"{reg_auth.upper()} {reg_id or ''}".strip() if reg_auth else f"SRC:{b.get('source', 'directory')}"
            add_node(
                bid,
                b["name"],
                "business",
                subtitle=f"{b.get('city') or b.get('country')} · {verif}",
                group=0,
                rank=4.0 if verif not in {"indexed", "self_listed"} else 2.2,
                citation=cite,
                pos=_spiral_pos(i, max(len(biz_rows), 1), 160.0, 0.35, 290.0),
                meta={
                    "entity_type": "business",
                    "id": b["id"],
                    "country": b.get("country"),
                    "city": b.get("city"),
                    "contact": b.get("primary_contact"),
                    "contact_trust": trust,
                    "verification_level": verif,
                    "website": b.get("website"),
                    "domain_root": b.get("domain_root"),
                    "registry_status": b.get("registry_status"),
                    "route": f"/search?q={b['name']}",
                },
            )
            city_name = b.get("city")
            if city_name:
                cid = f"city:{city_name}"
                add_node(
                    cid,
                    city_name,
                    "city",
                    subtitle=f"{b.get('country', '')} Hub",
                    group=1,
                    rank=3.2,
                    citation=f"ISO:{b.get('country', '')}",
                    pos=_spiral_pos(len(nodes), 18, 95.0, 1.15, 190.0),
                    meta={"country": b.get("country"), "route": f"/search?q={city_name}"},
                )
                add_edge(bid, cid, "location", "OPERATES IN", citation=f"GEO:{city_name}")

            cat_id = b.get("category_id")
            if cat_id and cat_id in cat_lookup:
                cat = cat_lookup[cat_id]
                cat_node = f"cat:{cat.id}"
                add_node(
                    cat_node,
                    cat.name,
                    "category",
                    subtitle=f"Sector · {cat.sector}",
                    group=2,
                    rank=2.9,
                    citation=f"NAICS:{','.join(cat.naics[:2]) or cat.sector}",
                    pos=_spiral_pos(len(nodes), 24, 240.0, 2.05, 220.0),
                    meta={"sector": cat.sector, "route": f"/search?q={cat.name}"},
                )
                add_edge(bid, cat_node, "category_link", "CLASSIFIED AS", citation=cat.id)

            if reg_auth:
                reg_node = f"reg:{reg_auth.lower()}"
                add_node(
                    reg_node,
                    reg_auth.upper(),
                    "registry",
                    subtitle="Public Verification Registry",
                    group=3,
                    rank=3.5,
                    citation="Satya-Mudra Official",
                    pos=_spiral_pos(len(nodes), 12, 130.0, 5.2, 140.0),
                    meta={"authority": reg_auth},
                )
                add_edge(
                    bid,
                    reg_node,
                    "registry_proof",
                    "REGISTERED AT",
                    citation=cite,
                    review=(b.get("registry_status") not in {"active", "verified"}),
                )

    # 2. Gurukul: Academic Sources, Pillars & Open Concepts
    if norm_domain in {"unified", "gurukul"}:
        for i, src in enumerate(SOURCES.values()):
            sid = f"study:{src.id}"
            add_node(
                sid,
                src.label,
                "study_source",
                subtitle=f"Open Repository · {src.licence}",
                group=4,
                rank=3.4,
                citation=src.licence,
                pos=_spiral_pos(i, len(SOURCES), 210.0, 3.1, 180.0),
                meta={"licence": src.licence, "detail": src.detail, "route": "/study"},
            )
        for j, (cid, title, kind, linked_srcs) in enumerate(CURATED_CONCEPTS):
            add_node(
                cid,
                title,
                kind,
                subtitle="Open Curriculum Node",
                group=5,
                rank=2.6,
                citation="OER Curated",
                pos=_spiral_pos(j, len(CURATED_CONCEPTS), 320.0, 3.6, 170.0),
                meta={"route": f"/study?q={title}"},
            )
            for s in linked_srcs:
                add_edge(cid, f"study:{s}", "category_link", "INDEXED BY", citation=s.upper())

        for k, pillar in enumerate(PILLARS[:8]):
            pid = f"pillar:{pillar.id}"
            add_node(
                pid,
                pillar.name,
                "pillar",
                subtitle=pillar.description[:64],
                group=6,
                rank=2.4,
                citation="86 Categories Taxonomy",
                pos=_spiral_pos(k, 8, 290.0, 2.5, 190.0),
                meta={"route": f"/search?pillar={pillar.id}"},
            )

    # 3. Kārya 3-Lane Jobs & Pratiṣṭhā Showcase Guilds
    if norm_domain in {"unified", "karya"}:
        lane_titles = {
            "student": "Lane 1 · Student Internships",
            "trades": "Lane 2 · Skilled Trades & Local Craft",
            "pro": "Lane 3 · Professional & Remote Roles",
        }
        for li, (lkey, ltitle) in enumerate(lane_titles.items()):
            add_node(
                f"lane:{lkey}",
                ltitle,
                "lane",
                subtitle="Zero Candidate Fee Guarantee",
                group=7,
                rank=3.5,
                citation="Karya Policy",
                pos=_spiral_pos(li, 3, 180.0, 4.4, 110.0),
                meta={"route": "/jobs"},
            )

        job_rows, _ = await repository.list_jobs(
            q=None,
            country=country,
            city=None,
            category=None,
            job_type=None,
            remote=None,
            limit=min(limit, 50),
            offset=0,
        )
        for jidx, job in enumerate(job_rows):
            jid = f"job:{job['id']}"
            lane = lane_for_job(job)
            add_node(
                jid,
                job["title"],
                "job",
                subtitle=f"{job['employer_name']} · {job.get('city') or job['country']}",
                group=7,
                rank=2.5,
                citation=f"Direct Apply ({job['apply_channel']})",
                pos=_spiral_pos(jidx, max(len(job_rows), 1), 280.0, 4.6, 200.0),
                meta={
                    "employer": job["employer_name"],
                    "lane": lane,
                    "city": job.get("city"),
                    "apply": job.get("apply_value"),
                    "route": "/jobs",
                },
            )
            add_edge(jid, f"lane:{lane}", "career_skill", "BELONGS TO LANE", citation="Zero Fee")
            if job.get("city") and f"city:{job['city']}" in nodes:
                add_edge(jid, f"city:{job['city']}", "cross_bridge", "HIRES IN", citation=job["employer_name"])

        showcase_rows: list[dict[str, Any]] = []
        if pool is not None:
            raw_rows = await pool.fetch(
                """
                SELECT handle, profile_type::text, display_name, headline, country, city,
                       verification_level::text, skills, availability, whatsapp_enabled
                FROM showcase_profiles
                WHERE is_published
                LIMIT 25
                """
            )
            showcase_rows = [dict(r) for r in raw_rows]
        for sidx, prof in enumerate(showcase_rows):
            shid = f"showcase:{prof['handle']}"
            add_node(
                shid,
                f"@{prof['handle']} · {prof['display_name']}",
                "showcase",
                subtitle=prof.get("headline") or prof["profile_type"],
                group=6,
                rank=2.8,
                citation=prof["verification_level"],
                pos=_spiral_pos(sidx, max(len(showcase_rows), 1), 260.0, 5.4, 180.0),
                meta={"handle": prof["handle"], "city": prof.get("city"), "route": f"/u/{prof['handle']}"},
            )
            for skill in (prof.get("skills") or [])[:3]:
                sk_id = f"skill:{skill.lower().replace(' ', '-')}"
                add_node(
                    sk_id,
                    skill,
                    "skill",
                    subtitle="Verified Skill Node",
                    group=5,
                    rank=1.9,
                    citation="Showcase Skill",
                    meta={"route": "/showcase"},
                )
                add_edge(shid, sk_id, "career_skill", "DEMONSTRATES", citation=f"@{prof['handle']}")
            if prof.get("city") and f"city:{prof['city']}" in nodes:
                add_edge(shid, f"city:{prof['city']}", "cross_bridge", "BASED IN", citation=f"@{prof['handle']}")

    # Cross-domain concept -> category bridges in unified mode
    if norm_domain == "unified":
        bridges = [
            ("concept:clinical-dentistry", "cat:dentists", "INFORMS PRACTICE"),
            ("concept:cnc-manufacturing", "cat:cnc-machining", "POWERS TRADE"),
            ("concept:solar-engineering", "cat:solar-installers", "GROUNDS TECH"),
        ]
        for src_id, dst_id, lbl in bridges:
            add_edge(src_id, dst_id, "cross_bridge", lbl, citation="Chanikya Bridge")

    kind_counts: dict[str, int] = {}
    for n in nodes.values():
        k = str(n["kind"])
        kind_counts[k] = kind_counts.get(k, 0) + 1

    edge_kind_counts: dict[str, int] = {}
    for e in edges:
        k = str(e["kind"])
        edge_kind_counts[k] = edge_kind_counts.get(k, 0) + 1

    return {
        "domain": norm_domain,
        "nodes": list(nodes.values()),
        "edges": edges,
        "kind_counts": kind_counts,
        "edge_kind_counts": edge_kind_counts,
        "metrics": {
            "total_nodes": len(nodes),
            "total_edges": len(edges),
            "verified_proofs": sum(1 for e in edges if e["kind"] == "registry_proof" or not e["review"]),
            "cities": kind_counts.get("city", 0),
            "kinds": len(kind_counts),
        },
    }
