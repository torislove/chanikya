"""Chanikya Business Intelligence AI: location-based business, jobs & listing co-pilot.

Reads strictly from our verified backend (`omni`, `businesses`, `jobs`, `showcase`, `xray`)
so it never invents phone numbers, locations, or registry IDs. Trained and scoped 100%
on location-based business discovery, customer acquisition listings, and fee-free jobs.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any

import httpx

logger = logging.getLogger(__name__)

FORBIDDEN_ID_RE = re.compile(
    r"\b(aadhaar|aadhar|pan card|ssn|social security|tax file number|tfn|emirates id|passport number|cvv|credit card number|bank account number)\b",
    re.IGNORECASE,
)

MODE_PERSONAS: dict[str, dict[str, str]] = {
    "all": {
        "label": "Chanikya Business AI",
        "system": "You are a sharp, plain-English Business Intelligence assistant. Help users find verified businesses by location, verify websites/registries, list their business to acquire customers, and hire or apply for fee-free jobs.",
    },
    "business": {
        "label": "Business & Location Intelligence",
        "system": "You specialize in location-based business discovery and customer acquisition. Compare nearby verified businesses, explain direct-verified phone/WhatsApp contacts and public registry status, and help owners list or claim their business.",
    },
    "jobs": {
        "label": "Business Hiring & Jobs Assistant",
        "system": "You help businesses hire and candidates apply across Local/Trades, Tech/Pro, and Internships with zero candidate fees, and help build clean ATS-friendly resumes.",
    },
    "showcase": {
        "label": "Showcase & Lead Generation Helper",
        "system": "You help businesses and service providers publish free verified @handle showcase pages with domain verification to attract direct leads.",
    },
    "privacy": {
        "label": "Business Privacy Guard",
        "system": "You enforce ad/tracker blocking and Chanikya's strict rule against collecting or storing personal government IDs or bank/card details.",
    },
    "ai": {
        "label": "Chanikya Business AI",
        "system": "You unify Chanikya's location-based business search, customer acquisition forms, website verification, and fee-free jobs in clear plain English.",
    },
}


def normalize_mode(active_mode: str | None) -> str:
    raw = (active_mode or "all").lower()
    if raw == "auto":
        return "all"
    return raw if raw in MODE_PERSONAS else "all"


def buddhi_runtime_status() -> dict[str, Any]:
    llm_url = os.environ.get("BUDDHI_LLM_URL") or None
    model = os.environ.get("BUDDHI_MODEL", "phi-4-mini-instruct-q4_k_m")
    return {
        "grounded_backend": "ready",
        "local_llm_url": bool(llm_url),
        "model": model if llm_url else "chanikya-business-ai-v6 (photos, products, proofs & natural skills)",
        "training_scope": "Location-based businesses, 50-photo galleries, product catalogs, commercial proofs, Chanikya Sabha & fee-free jobs",
        "skills": [
            "local_discovery",
            "product_price_compare",
            "storefront_growth_coach",
            "chanikya_sabha_writer",
            "business_trust_verifier",
        ],
        "voice_stt": "Web Speech / whisper.cpp (MIT)",
        "voice_tts": "Browser Speech / Kokoro-82M (Apache-2.0)",
        "license_policy": "MIT / Apache-2.0 only; zero cloud telemetry",
    }


def resolve_followup_query(query: str, history: list[dict[str, str]]) -> str:
    """Resolve conversational follow-ups using the last user turn."""
    q = (query or "").strip()
    lower = q.lower()
    followup_cues = (
        "which", "whatsapp", "phone", "call", "those", "them", "that", "more",
        "compare", "near", "jobs for", "website",
    )
    if history and any(cue in lower for cue in followup_cues) and len(q.split()) <= 9:
        last_user = next(
            (m["content"] for m in reversed(history) if m.get("role") == "user" and m.get("content")),
            None,
        )
        if last_user and last_user.lower() != lower:
            return f"{last_user} {q}"
    return q


def _extract_quoted_or_after(query: str, markers: tuple[str, ...]) -> str:
    for marker in markers:
        m = re.search(rf"{marker}\s+([A-Za-z0-9@._ -]{{2,45}})", query, re.IGNORECASE)
        if m:
            return m.group(1).strip(" .,:;")
    return ""


def detect_action_widget(
    query: str,
    active_mode: str,
    omni_data: dict[str, Any],
) -> dict[str, Any] | None:
    """Emit structured inline business listing, job posting, or showcase widget (100% Business-only)."""
    low = query.lower()
    parsed = omni_data.get("parsed", {})
    city = parsed.get("city") or ""
    suburb = parsed.get("suburb") or ""
    country = parsed.get("country") or "IN"

    if any(
        k in low
        for k in (
            "add business",
            "add my business",
            "add my shop",
            "add a shop",
            "add shop",
            "list business",
            "list my business",
            "list my shop",
            "register business",
            "register my business",
            "register shop",
            "claim business",
            "create website",
            "business website",
            "online store",
        )
    ):
        city_match = re.search(r"\bin\s+([A-Za-z][A-Za-z ,.-]{1,40})$", query.strip())
        extracted_loc = city_match.group(1).strip(" .,:;") if city_match else ""
        before_city = query[: city_match.start()].strip() if city_match else query
        raw_name = _extract_quoted_or_after(before_city, ("called", "named", "my shop", "a shop", "shop", "business"))
        biz_name = "" if raw_name.lower() in {"directly", "here", "now", "free"} else raw_name
        return {
            "type": "business_form",
            "title": "List or Claim Your Business (Free)",
            "data": {
                "name": biz_name,
                "category_id": parsed.get("category_id") or "general-services",
                "city": city or extracted_loc or "Bengaluru",
                "suburb": suburb,
                "country": country,
                "phone": "",
                "website": "",
            },
        }

    if any(k in low for k in ("post a job", "post job", "create job", "hire ", "hiring ")):
        return {
            "type": "job_form",
            "title": "Post a Fee-Free Business Job",
            "data": {
                "title": _extract_quoted_or_after(query, ("for", "role", "job", "hire", "hiring")) or "",
                "employer_name": "",
                "city": city or "Bengaluru",
                "country": country,
                "job_type": "internship" if "intern" in low else "full_time",
                "apply_value": "",
            },
        }

    if any(k in low for k in ("showcase", "portfolio", "create profile")) or "@" in query:
        handle_m = re.search(r"@([a-zA-Z0-9_-]{3,24})", query)
        return {
            "type": "showcase_form",
            "title": "Create Free Verified Showcase Page",
            "data": {
                "handle": handle_m.group(1).lower() if handle_m else "",
                "display_name": "",
                "profile_type": "professional" if "freelanc" in low else "business",
                "headline": "",
                "city": city or "Bengaluru",
                "country": country,
                "skills": "",
            },
        }

    return None


def _mode_followups(
    active_mode: str,
    query: str,
    parsed: dict[str, Any],
    cards: list[Any],
) -> list[str]:
    if active_mode == "jobs":
        return [
            "Post a fee-free job opening",
            "Show local trades vs remote roles",
            "List my business for free",
        ]
    if active_mode == "showcase":
        return [
            "Create my @handle showcase page",
            "List my business for free",
        ]
    if active_mode == "privacy":
        return [
            "Why are personal IDs never collected?",
            "Inspect koramangala.example",
        ]
    followups: list[str] = []
    if cards:
        followups.append("Which ones have WhatsApp?")
        followups.append("List my business for free")
        if parsed.get("category_name"):
            followups.append(f"Show jobs in {parsed['category_name']}")
    else:
        followups.extend(["List my business for free", "Find dentists in Bengaluru", "Post a fee-free job"])
    return followups[:3]


def build_grounded_brief(
    query: str,
    omni_data: dict[str, Any],
    *,
    history: list[dict[str, str]] | None = None,
    active_host: str | None = None,
    active_mode: str = "all",
    theme: str | None = None,
) -> dict[str, Any]:
    """Synthesize a plain-English, location-aware Business Intelligence brief."""
    mode_key = normalize_mode(active_mode)
    persona = MODE_PERSONAS[mode_key]

    if FORBIDDEN_ID_RE.search(query):
        refusal = (
            "Privacy Guard blocked this request: Chanikya never collects, stores, or processes personal government IDs "
            "(PAN, Aadhaar, SSN, Tax File Number, Emirates ID, passport) or bank/card details. "
            "Use public business registration numbers or website domain verification instead."
        )
        return {
            "summary": refusal,
            "speech_text": refusal,
            "highlights": ["Privacy Guard Active", persona["label"]],
            "followups": ["List my business safely", "Inspect koramangala.example"],
            "model": "chanikya-privacy-guard",
            "active_mode": mode_key,
            "persona_label": persona["label"],
            "action_widget": None,
            "turns": len(history or []) + 1,
        }

    parsed = omni_data.get("parsed", {})
    cards = omni_data.get("businesses", {}).get("cards", [])
    biz_total = omni_data.get("businesses", {}).get("total", 0)
    jobs = omni_data.get("jobs", {}).get("items", [])
    showcase = omni_data.get("showcase", [])
    xray = omni_data.get("xray")
    lower = query.lower()

    action_widget = detect_action_widget(query, mode_key, omni_data)

    highlights: list[str] = [persona["label"]]
    if parsed.get("was_corrected") and parsed.get("corrected_query"):
        highlights.append(f"Auto-corrected: {parsed['corrected_query']}")
    if parsed.get("suburb") or parsed.get("city") or parsed.get("country"):
        loc = ", ".join(filter(None, [parsed.get("suburb"), parsed.get("city"), parsed.get("country")]))
        highlights.append(f"Location: {loc}")
    if parsed.get("category_name"):
        highlights.append(f"Category: {parsed['category_name']}")
    if active_host and not parsed.get("host"):
        highlights.append(f"Website: {active_host}")

    parts: list[str] = []

    if action_widget:
        wtype = action_widget["type"]
        if wtype == "business_form":
            parts.append(
                "I opened the free location-based List Your Business form below pre-filled with your details so nearby customers can find and contact you directly."
            )
        elif wtype == "job_form":
            parts.append(
                "I opened the fee-free Job Posting form below so you can hire candidates directly with zero commission."
            )
        elif wtype == "showcase_form":
            parts.append(
                "I opened the free Showcase Page builder below so you can publish your verified @handle business page."
            )

    if xray and xray.get("found"):
        biz = xray.get("business") or xray.get("showcase")
        name = (biz or {}).get("name") or (biz or {}).get("display_name") or parsed.get("host")
        regs = xray.get("registries") or []
        reg_note = f" Verified registry: {regs[0]['authority'].upper()} ({regs[0]['status']})." if regs else ""
        parts.append(f"Website check matched {name} on {xray['host']}.{reg_note}")

    if cards and mode_key in {"business", "all", "ai"}:
        if "whatsapp" in lower or "phone" in lower or "call" in lower or "contact" in lower:
            reachable = [c for c in cards if c.get("primary_contact")]
            direct = [c for c in reachable if c.get("primary_contact_trust") == "direct_verified"]
            if reachable:
                names = ", ".join(f"{c['name']} ({c['primary_contact']})" for c in reachable[:3])
                parts.append(
                    f"{len(reachable)} of {len(cards)} matching businesses have direct phone or WhatsApp contacts "
                    f"({len(direct)} direct-verified): {names}."
                )
            else:
                parts.append(f"None of the {len(cards)} matching businesses have a verified phone or WhatsApp number listed yet.")
        else:
            verified_count = sum(1 for c in cards if c.get("verification_level") not in {"indexed", "self_listed"})
            top = cards[0]
            loc_str = ", ".join(filter(None, [top.get("suburb"), top.get("city"), top.get("country")]))
            parts.append(
                f"Found {biz_total} businesses ({verified_count} verified). "
                f"Top location match is {top['name']} in {loc_str}"
                + (f" — direct contact {top['primary_contact']}." if top.get("primary_contact") else ".")
            )
            if top.get("registry_status"):
                highlights.append(f"Registry: {top.get('registry_authority') or 'Public Registry'} ({top['registry_status']})")

    sites = omni_data.get("sites") or []
    store_items = omni_data.get("store_items") or []
    posts = omni_data.get("posts") or []
    groups = omni_data.get("groups") or []

    visual_cards: list[dict[str, Any]] = []
    for s in sites[:4]:
        badges: list[str] = []
        if s.get("phone_verified"):
            badges.append("Mobile Verified")
        if s.get("email_verified"):
            badges.append("Email Verified")
        if int(s.get("proof_count") or 0) > 0:
            badges.append(f"{s['proof_count']} Verified Proof(s)")
        if int(s.get("photo_count") or 0) > 0:
            badges.append(f"{s['photo_count']} Photo(s)")
        directions_url = (
            f"https://www.openstreetmap.org/directions?to={s['lat']}%2C{s['lon']}"
            if s.get("lat") is not None and s.get("lon") is not None
            else None
        )
        visual_cards.append({
            "kind": "site",
            "title": s["trade_name"],
            "subtitle": ", ".join(filter(None, [s.get("suburb"), s.get("city"), s.get("country")])),
            "description": s.get("tagline") or s.get("category"),
            "image_url": s.get("cover_photo_url") or s.get("logo_url"),
            "badges": badges,
            "whatsapp": s.get("whatsapp"),
            "phone": s.get("phone"),
            "route": f"/b/{s['slug']}",
            "directions_url": directions_url,
        })

    for it in store_items[:4]:
        price_str = (
            f"{it['currency']} {float(it['price_amount']):,.0f} / {it['unit']}"
            if it.get("price_amount") is not None
            else "Request Quote"
        )
        visual_cards.append({
            "kind": "product",
            "title": it["title"],
            "subtitle": f"{it['trade_name']} · {it['city']}",
            "description": it.get("delivery_time") or it.get("description") or f"MOQ: {it.get('moq', 1)} {it['unit']}",
            "image_url": it.get("image_url"),
            "price": price_str,
            "badges": [str(it.get("trade_mode", "both")).upper()],
            "whatsapp": it.get("whatsapp"),
            "route": f"/b/{it['profile_slug']}",
        })

    if sites:
        lead = sites[0]
        lead_loc = ", ".join(filter(None, [lead.get("suburb"), lead.get("city")]))
        trust_bits = []
        if lead.get("phone_verified"):
            trust_bits.append("Mobile Verified")
        if int(lead.get("proof_count") or 0) > 0:
            trust_bits.append(f"{lead['proof_count']} commercial proof(s)")
        if int(lead.get("photo_count") or 0) > 0:
            trust_bits.append(f"{lead['photo_count']} photo(s)")
        trust_note = f" ({', '.join(trust_bits)})" if trust_bits else ""
        parts.append(
            f"I found {len(sites)} verified website/storefront match(es) led by {lead['trade_name']} in {lead_loc}{trust_note}."
        )

    if store_items:
        top_it = store_items[0]
        p_txt = (
            f"{top_it['currency']} {float(top_it['price_amount']):,.0f}/{top_it['unit']}"
            if top_it.get("price_amount") is not None
            else "direct quote"
        )
        parts.append(
            f"Storefront catalog highlights include {top_it['title']} at {p_txt} from {top_it['trade_name']} — tap any card below to view photos or chat directly on WhatsApp."
        )

    if posts:
        parts.append(f"On Chanikya Sabha, {len(posts)} live business update(s) match your query, including '{posts[0]['title']}'.")

    if groups:
        parts.append(f"{len(groups)} Chanikya Sabha Community Group(s) match, including {groups[0]['name']}.")

    if showcase and mode_key in {"showcase", "business", "all", "ai"}:
        parts.append(f"{len(showcase)} verified Showcase page(s) match, led by @{showcase[0]['handle']}.")

    if jobs and mode_key in {"jobs", "all", "ai"}:
        student_jobs = [j for j in jobs if j.get("lane") == "student"]
        trade_jobs = [j for j in jobs if j.get("lane") == "trades"]
        pro_jobs = [j for j in jobs if j.get("lane") == "pro"]
        lane_bits = []
        if trade_jobs:
            lane_bits.append(f"{len(trade_jobs)} local/trade role(s)")
        if pro_jobs:
            lane_bits.append(f"{len(pro_jobs)} pro/remote role(s)")
        if student_jobs:
            lane_bits.append(f"{len(student_jobs)} internship(s)")
        parts.append(f"Found {', '.join(lane_bits) or f'{len(jobs)} fee-free jobs'}.")

    if not parts:
        parts.append(
            f"No indexed businesses or jobs matched '{query}' in that location yet. "
            "Try widening the city, list your business for free, or post an open job."
        )

    summary = " ".join(parts)
    return {
        "summary": summary,
        "speech_text": summary,
        "highlights": highlights,
        "followups": _mode_followups(mode_key, query, parsed, cards),
        "visual_cards": visual_cards,
        "model": f"chanikya-business-{mode_key}-v6",
        "active_mode": mode_key,
        "persona_label": persona["label"],
        "action_widget": action_widget,
        "turns": len(history or []) + 1,
    }


async def enrich_with_local_llm(
    query: str,
    brief: dict[str, Any],
    omni_data: dict[str, Any],
    history: list[dict[str, str]] | None = None,
    active_mode: str = "all",
) -> dict[str, Any]:
    """Optionally enrich grounded business facts using a local llama.cpp OpenAI-compatible server."""
    llm_url = os.environ.get("BUDDHI_LLM_URL")
    if not llm_url or brief.get("model") == "chanikya-privacy-guard":
        return brief

    mode_key = normalize_mode(active_mode)
    persona = MODE_PERSONAS[mode_key]
    cards = omni_data.get("businesses", {}).get("cards", [])[:5]
    sites = (omni_data.get("sites") or [])[:4]
    store_items = (omni_data.get("store_items") or [])[:4]
    posts = (omni_data.get("posts") or [])[:3]
    jobs = omni_data.get("jobs", {}).get("items", [])[:4]

    system_prompt = (
        f"Role: {persona['label']}. {persona['system']} "
        "Speak naturally, warmly, and practically like a knowledgeable human commercial advisor (under 4 sentences). "
        "Highlight verified mobile/email badges, commercial proofs, photos, product prices, and Chanikya Sabha updates when present. "
        "ONLY cite businesses, locations, contacts, prices, and jobs present in the Verified Context below. Never invent phone numbers or URLs."
    )
    context_msg = (
        f"Verified Business Context:\n"
        f"- Businesses: {[{k: c.get(k) for k in ('name','suburb','city','country','verification_level','primary_contact','primary_contact_trust','registry_status')} for c in cards]}\n"
        f"- Hosted Websites & Photos: {[{k: s.get(k) for k in ('trade_name','city','suburb','landmark','phone_verified','email_verified','photo_count','proof_count','whatsapp','slug')} for s in sites]}\n"
        f"- Storefront Products: {[{k: i.get(k) for k in ('title','price_amount','currency','unit','moq','delivery_time','trade_name')} for i in store_items]}\n"
        f"- Chanikya Sabha Posts: {[{k: p.get(k) for k in ('trade_name','title','price_hint','city')} for p in posts]}\n"
        f"- Jobs: {[{k: j.get(k) for k in ('title','employer_name','lane','city','is_remote')} for j in jobs]}\n"
        f"- Grounded Draft: {brief['summary']}"
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for item in (history or [])[-6:]:
        if item.get("role") in {"user", "assistant"} and item.get("content"):
            messages.append({"role": item["role"], "content": item["content"][:500]})
    messages.append({"role": "user", "content": f"{query}\n\n{context_msg}"})

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            res = await client.post(
                f"{llm_url.rstrip('/')}/v1/chat/completions",
                json={
                    "model": os.environ.get("BUDDHI_MODEL", "phi-4-mini-instruct"),
                    "messages": messages,
                    "temperature": 0.2,
                    "max_tokens": 260,
                },
            )
            if res.status_code == 200:
                text = (((res.json().get("choices") or [{}])[0]).get("message") or {}).get("content")
                if text and text.strip():
                    return {
                        **brief,
                        "summary": text.strip(),
                        "speech_text": text.strip(),
                        "model": f"{os.environ.get('BUDDHI_MODEL', 'local-llama.cpp')} ({mode_key})",
                    }
    except Exception as exc:  # noqa: BLE001
        logger.info("local llm skipped, serving grounded business brief: %s", exc)
    return brief
