"""Buddhi AI: theme-scoped multi-turn intelligence engine, voice & generative widgets.

Reads strictly from our verified backend (`omni`, `gurukul`, `jobs`, `xray`)
so it never fabricates phone numbers, registry IDs, or study citations. Adapts
responses, tone, knowledge scope, and structured `action_widget` payloads strictly
to the active Sacred Medallion mode/theme (`dhyana`, `artha`, `gurukul`, `karya`,
`showcase`, `kavacha`, `buddhi`).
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

THEME_PERSONAS: dict[str, dict[str, str]] = {
    "dhyana": {
        "label": "Dhyāna · Tapoloka Focus Guide",
        "system": "You are calm, ultra-concise, and serene. Synthesize facts without clutter so the user protects undivided concentration.",
    },
    "artha": {
        "label": "Artha · Pāṭaliputra Trade Advisor",
        "system": "You are a factual commercial intelligence advisor. Compare verified suppliers, explain Direct Verified vs Proxy phone tags and legal registry facts with source, and never claim any business is safe or paid-promoted.",
    },
    "gurukul": {
        "label": "Gurukul · Nālandā Study Guru",
        "system": "You are a patient academic mentor. Explain concepts clearly, cite only open-access OpenAlex/arXiv/OpenStax/Gutenberg sources provided, and offer Kosha note capture.",
    },
    "karya": {
        "label": "Kārya · Karmakshetra Career & Patra Mentor",
        "system": "You are a practical career & craft mentor separating Student/Fresher, Skilled Trades, and Professional roles. Never charge candidate fees; help craft honest Patra ATS resumes.",
    },
    "showcase": {
        "label": "Pratiṣṭhā · Vikramāditya Guild Curator",
        "system": "You help freelancers, craftspeople, and specialists showcase real proof-of-work via @handle portfolios without commission fees.",
    },
    "kavacha": {
        "label": "Kavacha · Vajra Privacy Guardian",
        "system": "You enforce strict family protection, tracker blocking, and zero PII/ID storage policies.",
    },
    "buddhi": {
        "label": "Buddhi · Unified Vāk Studio",
        "system": "You unify Chanikya's Business, Study, Jobs, Showcase, and Shield intelligence cleanly in conversational speech.",
    },
}


def buddhi_runtime_status() -> dict[str, Any]:
    llm_url = os.environ.get("BUDDHI_LLM_URL") or None
    model = os.environ.get("BUDDHI_MODEL", "phi-4-mini-instruct-q4_k_m")
    return {
        "grounded_backend": "ready",
        "local_llm_url": bool(llm_url),
        "model": model if llm_url else "buddhi-theme-grounded-v3 (WebGPU / llama.cpp ready)",
        "voice_stt": "Web Speech / whisper.cpp (MIT, 99+ languages)",
        "voice_tts": "Auto Talk-Back / Kokoro-82M (Apache-2.0)",
        "theme_scoping": "strict per active Sacred Medallion",
        "license_policy": "MIT / Apache-2.0 only; zero cloud telemetry",
    }


def resolve_followup_query(query: str, history: list[dict[str, str]]) -> str:
    """Resolve conversational pronouns/follow-ups using the last user turn."""
    q = (query or "").strip()
    lower = q.lower()
    followup_cues = ("which", "whatsapp", "phone", "call", "those", "them", "that", "more", "compare", "internships for", "explain it")
    if history and any(cue in lower for cue in followup_cues) and len(q.split()) <= 9:
        last_user = next((m["content"] for m in reversed(history) if m.get("role") == "user" and m.get("content")), None)
        if last_user and last_user.lower() != lower:
            return f"{last_user} {q}"
    return q


def _extract_quoted_or_after(query: str, markers: tuple[str, ...]) -> str:
    for marker in markers:
        m = re.search(rf"{marker}\s+([A-Za-z0-9@._ -]{{2,45}})", query, re.IGNORECASE)
        if m:
            return m.group(1).strip(" .,:;")
    return ""


def _build_patra_resume(query: str, parsed: dict[str, Any]) -> dict[str, Any]:
    city = parsed.get("city") or "Bengaluru"
    country = parsed.get("country") or "IN"
    role_match = re.search(r"(?:for|as a|as an|role)\s+([A-Za-z0-9 /&+-]{3,48})", query, re.IGNORECASE)
    target_role = role_match.group(1).strip(" .") if role_match else "Operations & Technical Specialist"
    name = _extract_quoted_or_after(query, ("named", "name is", "my name is", "for candidate")) or "Aarav Sharma"
    skills = ["Problem Solving", "Documentation", "Client Communication"]
    low = query.lower()
    if any(k in low for k in ("python", "react", "software", "web", "developer", "intern")):
        skills = ["Python", "TypeScript", "React", "SQL", "REST APIs"]
    elif any(k in low for k in ("cnc", "lathe", "welder", "electrician", "machinist", "trade")):
        skills = ["CNC Operation", "Blueprint Reading", "Vernier / Micrometer QA", "Workshop Safety"]

    return {
        "type": "patra_resume",
        "title": f"Patra ATS Resume · {target_role}",
        "data": {
            "name": name,
            "label": target_role,
            "email": "candidate@example.org",
            "phone": "+91",
            "city": city,
            "country": country,
            "summary": f"Focused {target_role} with verified hands-on execution, clear documentation, and reliable delivery.",
            "skills": skills,
            "experience": [
                {
                    "company": "Project / Apprenticeship",
                    "role": target_role,
                    "period": "2024 – Present",
                    "summary": "Delivered measurable work outcomes with clean quality logs and direct client/team coordination.",
                }
            ],
            "education": [
                {
                    "institution": "Open University / Vocational Institute",
                    "studyType": "Certificate / Degree",
                    "area": target_role,
                    "period": "2021 – 2024",
                }
            ],
        },
    }


def detect_action_widget(
    query: str,
    active_mode: str,
    omni_data: dict[str, Any],
) -> dict[str, Any] | None:
    """Emit structured inline form, Kosha note, or Patra ATS resume widget when user intent matches."""
    low = query.lower()
    parsed = omni_data.get("parsed", {})
    city = parsed.get("city") or ""
    country = parsed.get("country") or "IN"

    if any(k in low for k in ("resume", "cv", "patra", "curriculum vitae")):
        return _build_patra_resume(query, parsed)

    if any(
        k in low
        for k in (
            "add business",
            "add my business",
            "add my shop",
            "add a shop",
            "add shop",
            "list business",
            "list my shop",
            "register business",
            "register my business",
            "register shop",
            "claim business",
        )
    ):
        city_match = re.search(r"\bin\s+([A-Za-z][A-Za-z .-]{1,30})$", query.strip())
        extracted_city = city_match.group(1).strip(" .,:;") if city_match else ""
        before_city = query[: city_match.start()].strip() if city_match else query
        raw_name = _extract_quoted_or_after(before_city, ("called", "named", "my shop", "a shop", "shop", "business"))
        biz_name = "" if raw_name.lower() in {"directly", "here", "now"} else raw_name
        return {
            "type": "business_form",
            "title": "Add / Claim Verified Business",
            "data": {
                "name": biz_name,
                "category_id": parsed.get("category_id") or "general-services",
                "city": city or extracted_city or "Pune",
                "country": country,
                "phone": "",
                "website": "",
            },
        }

    if any(k in low for k in ("post a job", "post job", "create job", "hire ", "hiring ")):
        return {
            "type": "job_form",
            "title": "Post Fee-Free Role (Kārya)",
            "data": {
                "title": _extract_quoted_or_after(query, ("for", "role", "job", "hire", "hiring")) or "",
                "employer_name": "",
                "city": city or "Bengaluru",
                "country": country,
                "job_type": "internship" if "intern" in low else "full_time",
                "apply_value": "",
            },
        }

    if any(k in low for k in ("showcase", "portfolio", "enroll me", "enrol me", "create profile")) or "@" in query:
        handle_m = re.search(r"@([a-zA-Z0-9_-]{3,24})", query)
        return {
            "type": "showcase_form",
            "title": "Enroll Proof-of-Work Showcase",
            "data": {
                "handle": handle_m.group(1).lower() if handle_m else "",
                "display_name": "",
                "profile_type": "freelancer" if "freelanc" in low else "contractor",
                "headline": "",
                "city": city or "Bengaluru",
                "country": country,
                "skills": "",
            },
        }

    study = omni_data.get("study") or {}
    if active_mode == "gurukul" and (
        any(k in low for k in ("note", "kosha", "summarize", "summarise", "study guide")) or study.get("items")
    ) and any(k in low for k in ("save note", "make note", "kosha", "study note", "flashcard")):
        top_title = study["items"][0]["title"] if study.get("items") else query.strip()
        top_summary = (study["items"][0].get("summary") or "")[:360] if study.get("items") else ""
        return {
            "type": "kosha_note",
            "title": "Save Note to Kosha Vault",
            "data": {
                "title": top_title[:100],
                "body": f"# {top_title}\n\n{top_summary}\n\nSource query: {query}",
            },
        }

    return None


def _theme_followups(active_mode: str, query: str, parsed: dict[str, Any], cards: list[Any], study: dict[str, Any] | None) -> list[str]:
    if active_mode == "artha":
        base = ["Which ones have direct WhatsApp?", "Add my business directly"]
        if parsed.get("category_name"):
            base.append(f"Compare verified contacts for {parsed['category_name']}")
        return base[:3]
    if active_mode == "gurukul":
        return [
            f"Find beginner open textbooks for {query[:40]}",
            f"Save study note to Kosha for {query[:36]}",
            "Build my Patra student resume",
        ]
    if active_mode == "karya":
        return [
            "Build my Patra ATS Resume",
            "Post a fee-free job role",
            "Show skilled trades vs student internships",
        ]
    if active_mode == "showcase":
        return [
            "Enroll my @handle Showcase portfolio",
            "How does domain proof verification work?",
        ]
    if active_mode == "kavacha":
        return [
            "Which categories does Kavacha block?",
            "Why are PAN, Aadhaar & SSN refused?",
        ]
    followups: list[str] = []
    if cards:
        followups.append("Which ones have direct WhatsApp?")
        followups.append(f"Show internships or jobs related to {parsed.get('category_name') or query[:30]}")
    if study and study.get("items"):
        followups.append(f"Save study note to Kosha for {query[:30]}")
    if not followups:
        followups.extend(["Build my Patra ATS Resume", "Find verified businesses in Bengaluru"])
    return followups[:3]


def build_grounded_brief(
    query: str,
    omni_data: dict[str, Any],
    *,
    history: list[dict[str, str]] | None = None,
    active_host: str | None = None,
    active_mode: str = "dhyana",
    theme: str | None = None,
) -> dict[str, Any]:
    """Synthesize a theme-scoped, conversational, visual + speakable brief from verified backend records."""
    mode_key = active_mode if active_mode in THEME_PERSONAS else "buddhi"
    persona = THEME_PERSONAS[mode_key]

    if FORBIDDEN_ID_RE.search(query):
        refusal = (
            "Kavacha Privacy Guard refused this request: Chanikya never collects, stores, or processes government IDs "
            "(PAN, Aadhaar, SSN, Tax File Number, Emirates ID, passport) or bank/card details. "
            "Use public business registration IDs (GLEIF, GSTIN, Companies House, EIN) or domain proof instead."
        )
        return {
            "summary": refusal,
            "speech_text": refusal,
            "highlights": ["Refusal Guard Active", persona["label"]],
            "followups": ["Add my business without sensitive IDs", "Inspect koramangala.example"],
            "model": "buddhi-kavacha-guard",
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
    study = omni_data.get("study")
    lower = query.lower()

    action_widget = detect_action_widget(query, mode_key, omni_data)

    highlights: list[str] = [f"Theme Persona: {persona['label']}"]
    if theme:
        highlights.append(f"Visual Theme: {theme}")
    if parsed.get("city") or parsed.get("country"):
        loc = ", ".join(filter(None, [parsed.get("city"), parsed.get("country")]))
        highlights.append(f"Location: {loc}")
    if parsed.get("category_name"):
        highlights.append(f"Category: {parsed['category_name']}")
    if active_host and not parsed.get("host"):
        highlights.append(f"Active tab context: {active_host}")

    parts: list[str] = []

    if action_widget:
        wtype = action_widget["type"]
        if wtype == "patra_resume":
            parts.append(
                f"Under {persona['label']}, I generated your editable Patra ATS Resume card below — review your summary, skills, or experience and click Print / Save PDF or Export JSON Resume."
            )
        elif wtype == "business_form":
            parts.append("I opened the inline Add / Claim Business form below pre-filled with your details so you can submit straight into Chanikya.")
        elif wtype == "job_form":
            parts.append("I opened the inline Fee-Free Job form below — all Kārya roles require direct employer apply channels with zero candidate fees.")
        elif wtype == "showcase_form":
            parts.append("I opened the @handle Showcase Builder below so freelancers and contractors can publish verifiable proof-of-work in minutes.")
        elif wtype == "kosha_note":
            parts.append("I drafted a clean Kosha Markdown study note below — review and save it offline in one click.")

    if xray and xray.get("found"):
        biz = xray.get("business") or xray.get("showcase")
        name = (biz or {}).get("name") or (biz or {}).get("display_name") or parsed.get("host")
        regs = xray.get("registries") or []
        reg_note = f" Verified registry: {regs[0]['authority'].upper()} ({regs[0]['status']})." if regs else ""
        parts.append(f"X-Ray matched {name} on {xray['host']}.{reg_note}")

    if study and study.get("items") and mode_key in {"gurukul", "dhyana", "buddhi", "karya"}:
        items = study["items"]
        oa_count = sum(1 for item in items if item.get("open_access"))
        top = items[0]
        parts.append(
            f"In Gurukul Study, I found {study['count']} open academic resources ({oa_count} open-access). "
            f"Start with '{top['title']}' on {top['source_label']}"
            + (f" ({top['year']})" if top.get("year") else "")
            + "."
        )
        if top.get("summary"):
            clean_sum = re.sub(r"\s+", " ", top["summary"]).strip()[:200]
            parts.append(f"Key note: {clean_sum}.")
        highlights.append(f"Open Study: {top['source_label']} · {top['licence']}")

    if cards and mode_key in {"artha", "dhyana", "buddhi"}:
        if "whatsapp" in lower or "phone" in lower or "call" in lower or "contact" in lower:
            reachable = [c for c in cards if c.get("primary_contact")]
            direct = [c for c in reachable if c.get("primary_contact_trust") == "direct_verified"]
            if reachable:
                names = ", ".join(f"{c['name']} ({c['primary_contact']})" for c in reachable[:3])
                parts.append(
                    f"{len(reachable)} of {len(cards)} results have reachable phone/WhatsApp channels "
                    f"({len(direct)} direct-verified): {names}."
                )
            else:
                parts.append(f"None of the {len(cards)} listed matches currently have a verified phone or WhatsApp channel on file.")
        else:
            verified_count = sum(1 for c in cards if c.get("verification_level") not in {"indexed", "self_listed"})
            top = cards[0]
            parts.append(
                f"I found {biz_total} businesses ({verified_count} owner/registry verified). "
                f"Top factual match is {top['name']} in {top.get('city') or top.get('country')}"
                + (f" — contact {top['primary_contact']}." if top.get("primary_contact") else ".")
            )
            if top.get("registry_status"):
                highlights.append(f"Registry fact: {top.get('registry_authority') or 'Registry'} {top['registry_status']}")

    if showcase and mode_key in {"showcase", "artha", "buddhi"}:
        parts.append(f"{len(showcase)} verified Showcase profile(s) match, led by @{showcase[0]['handle']}.")

    if jobs and mode_key in {"karya", "dhyana", "buddhi"}:
        student_jobs = [j for j in jobs if j.get("lane") == "student"]
        trade_jobs = [j for j in jobs if j.get("lane") == "trades"]
        pro_jobs = [j for j in jobs if j.get("lane") == "pro"]
        lane_bits = []
        if student_jobs:
            lane_bits.append(f"{len(student_jobs)} student internship(s)")
        if trade_jobs:
            lane_bits.append(f"{len(trade_jobs)} skilled trade role(s)")
        if pro_jobs:
            lane_bits.append(f"{len(pro_jobs)} pro/contract role(s)")
        parts.append(f"In Kārya Jobs (all fee-free), found {', '.join(lane_bits) or f'{len(jobs)} roles'}.")

    if not parts:
        parts.append(
            f"Responding under {persona['label']}: no matching indexed records appeared yet for '{query}'. "
            "Ask me to build a Patra resume, draft a Kosha study note, add a business/job/showcase, or search a verified trade or topic."
        )

    summary = " ".join(parts)
    return {
        "summary": summary,
        "speech_text": summary,
        "highlights": highlights,
        "followups": _theme_followups(mode_key, query, parsed, cards, study),
        "model": f"buddhi-{mode_key}-v3",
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
    active_mode: str = "dhyana",
) -> dict[str, Any]:
    """Pass theme-scoped multi-turn grounded facts to local llama.cpp MIT server (Phi-4-mini / Qwen) when running."""
    llm_url = os.environ.get("BUDDHI_LLM_URL")
    if not llm_url or brief.get("model") == "buddhi-kavacha-guard":
        return brief

    mode_key = active_mode if active_mode in THEME_PERSONAS else "buddhi"
    persona = THEME_PERSONAS[mode_key]
    cards = omni_data.get("businesses", {}).get("cards", [])[:5]
    papers = (omni_data.get("study") or {}).get("items", [])[:4]
    jobs = omni_data.get("jobs", {}).get("items", [])[:4]

    system_prompt = (
        f"Persona: {persona['label']}. {persona['system']} "
        "Answer clearly in plain conversational language suitable for speaking aloud (under 4 sentences). "
        "ONLY cite businesses, contacts, papers, and jobs present in the Verified Context below. Never invent phone numbers or URLs."
    )
    context_msg = (
        f"Verified Context:\n"
        f"- Businesses: {[{k: c.get(k) for k in ('name','city','country','verification_level','primary_contact','primary_contact_trust','registry_status')} for c in cards]}\n"
        f"- Study Papers/Books: {[{k: p.get(k) for k in ('title','source_label','year','licence')} for p in papers]}\n"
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
                    "temperature": 0.25,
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
        logger.info("local llm skipped, serving theme-grounded brief: %s", exc)
    return brief
