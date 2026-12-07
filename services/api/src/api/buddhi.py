"""Buddhi AI: multi-turn grounded intelligence engine & optional llama.cpp bridge.

Reads strictly from our verified backend (`omni`, `gurukul`, `jobs`, `xray`)
so it never fabricates phone numbers, registry IDs, or study citations. Supports
multi-turn conversation history, active-tab context, Study concept synthesis,
Business comparisons, and optional local llama.cpp (Phi-4-mini MIT / Qwen) enrichment.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any

import httpx

logger = logging.getLogger(__name__)


def buddhi_runtime_status() -> dict[str, Any]:
    llm_url = os.environ.get("BUDDHI_LLM_URL") or None
    model = os.environ.get("BUDDHI_MODEL", "phi-4-mini-instruct-q4_k_m")
    return {
        "grounded_backend": "ready",
        "local_llm_url": bool(llm_url),
        "model": model if llm_url else "buddhi-multi-turn-synthesizer (WebGPU / llama.cpp ready)",
        "voice_stt": "Web Speech / whisper.cpp (MIT, 99+ languages)",
        "voice_tts": "Auto Talk-Back / Kokoro-82M (Apache-2.0)",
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


def build_grounded_brief(
    query: str,
    omni_data: dict[str, Any],
    *,
    history: list[dict[str, str]] | None = None,
    active_host: str | None = None,
) -> dict[str, Any]:
    """Synthesize a crisp, conversational, visual + speakable brief from verified backend records."""
    parsed = omni_data.get("parsed", {})
    cards = omni_data.get("businesses", {}).get("cards", [])
    biz_total = omni_data.get("businesses", {}).get("total", 0)
    jobs = omni_data.get("jobs", {}).get("items", [])
    showcase = omni_data.get("showcase", [])
    xray = omni_data.get("xray")
    study = omni_data.get("study")
    lower = query.lower()

    highlights: list[str] = []
    if parsed.get("city") or parsed.get("country"):
        loc = ", ".join(filter(None, [parsed.get("city"), parsed.get("country")]))
        highlights.append(f"Location: {loc}")
    if parsed.get("category_name"):
        highlights.append(f"Category: {parsed['category_name']}")
    if active_host and not parsed.get("host"):
        highlights.append(f"Active tab context: {active_host}")

    parts: list[str] = []

    # 1. Domain X-Ray
    if xray and xray.get("found"):
        biz = xray.get("business") or xray.get("showcase")
        name = (biz or {}).get("name") or (biz or {}).get("display_name") or parsed.get("host")
        regs = xray.get("registries") or []
        reg_note = f" Verified registry: {regs[0]['authority'].upper()} ({regs[0]['status']})." if regs else ""
        parts.append(f"X-Ray matched {name} on {xray['host']}.{reg_note}")

    # 2. Study / Gurukul deep answer
    if study and study.get("items"):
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
            clean_sum = re.sub(r"\s+", " ", top["summary"]).strip()[:210]
            parts.append(f"Key abstract note: {clean_sum}.")
        highlights.append(f"Top open study source: {top['source_label']} · {top['licence']}")

    # 3. Business / Artha answer (aware of WhatsApp/verification follow-ups)
    if cards:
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
                f"Top match is {top['name']} in {top.get('city') or top.get('country')}"
                + (f" — contact {top['primary_contact']}." if top.get("primary_contact") else ".")
            )
            if top.get("registry_status"):
                highlights.append(f"Registry fact: {top.get('registry_authority') or 'Registry'} {top['registry_status']}")

    # 4. Showcase & 3-Lane Jobs
    if showcase:
        parts.append(f"{len(showcase)} verified Showcase profile(s) match, led by @{showcase[0]['handle']}.")
    if jobs:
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
            f"I searched across Businesses, Gurukul Study, Kārya Jobs, and Showcase for '{query}', but found no indexed entries yet. "
            "Try asking about a specific city/trade, a study subject like 'linear algebra', or trigger Live Refresh on Discovery."
        )

    summary = " ".join(parts)
    followups: list[str] = []
    if cards:
        followups.append("Which ones have direct WhatsApp?")
        followups.append(f"Show student internships or jobs related to {parsed.get('category_name') or query}")
    if study and study.get("items"):
        followups.append(f"Find beginner textbooks for {query}")
    if not followups:
        followups.extend(["Search open textbooks for computer science", "Find verified businesses in Bengaluru"])

    return {
        "summary": summary,
        "speech_text": summary,
        "highlights": highlights,
        "followups": followups[:3],
        "model": "buddhi-grounded-v2",
        "turns": len(history or []) + 1,
    }


async def enrich_with_local_llm(
    query: str,
    brief: dict[str, Any],
    omni_data: dict[str, Any],
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Pass multi-turn grounded facts to a local llama.cpp MIT server (Phi-4-mini / Qwen) when running."""
    llm_url = os.environ.get("BUDDHI_LLM_URL")
    if not llm_url:
        return brief

    cards = omni_data.get("businesses", {}).get("cards", [])[:5]
    papers = (omni_data.get("study") or {}).get("items", [])[:4]
    jobs = omni_data.get("jobs", {}).get("items", [])[:4]

    system_prompt = (
        "You are Buddhi, Chanikya's helpful, honest voice and research assistant. "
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
                        "model": os.environ.get("BUDDHI_MODEL", "local-llama.cpp"),
                    }
    except Exception as exc:  # noqa: BLE001
        logger.info("local llm skipped, serving grounded brief: %s", exc)
    return brief
