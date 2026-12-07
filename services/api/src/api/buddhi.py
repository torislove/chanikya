"""Buddhi AI: grounded local intelligence engine & optional llama.cpp bridge.

Reads strictly from our verified backend (`omni`, `pulse`, `markets`, `blocking`)
so it never fabricates phone numbers, registry IDs, or study citations. When
`BUDDHI_LLM_URL` (an OpenAI-compatible local llama.cpp MIT server running
Qwen/Phi) is configured, it enriches explanations while preserving exact tool facts.
"""

from __future__ import annotations

import logging
import os
from typing import Any

import httpx

logger = logging.getLogger(__name__)


def buddhi_runtime_status() -> dict[str, Any]:
    llm_url = os.environ.get("BUDDHI_LLM_URL") or None
    model = os.environ.get("BUDDHI_MODEL", "qwen2.5-3b-instruct-q4_k_m")
    return {
        "grounded_backend": "ready",
        "local_llm_url": bool(llm_url),
        "model": model if llm_url else "grounded-synthesizer (ready for local llama.cpp)",
        "voice_stt": "browser-speech / whisper.cpp (MIT)",
        "voice_tts": "browser-speech / kokoro-82m (Apache-2.0)",
        "license_policy": "MIT / Apache-2.0 only; zero cloud telemetry",
    }


def build_grounded_brief(query: str, omni_data: dict[str, Any]) -> dict[str, Any]:
    """Synthesize a crisp, honest, visual + speakable brief from verified backend records."""
    parsed = omni_data.get("parsed", {})
    cards = omni_data.get("businesses", {}).get("cards", [])
    biz_total = omni_data.get("businesses", {}).get("total", 0)
    jobs = omni_data.get("jobs", {}).get("items", [])
    showcase = omni_data.get("showcase", [])
    xray = omni_data.get("xray")
    study = omni_data.get("study")

    highlights: list[str] = []
    if parsed.get("city") or parsed.get("country"):
        loc = ", ".join(filter(None, [parsed.get("city"), parsed.get("country")]))
        highlights.append(f"Auto-detected location: {loc}")
    if parsed.get("category_name"):
        highlights.append(f"Matched category: {parsed['category_name']}")

    lines: list[str] = []
    if xray and xray.get("found"):
        biz = xray.get("business") or xray.get("showcase")
        name = (biz or {}).get("name") or (biz or {}).get("display_name") or parsed.get("host")
        lines.append(f"X-Ray matched {name} for {xray['host']}.")
        regs = xray.get("registries") or []
        if regs:
            lines.append(
                f"Registry on record: {regs[0]['authority'].upper()} ({regs[0]['status']})."
            )

    if cards:
        verified_count = sum(1 for c in cards if c.get("verification_level") not in {"indexed", "self_listed"})
        direct_count = sum(1 for c in cards if c.get("primary_contact_trust") == "direct_verified")
        top = cards[0]
        lines.append(
            f"Found {biz_total} matching businesses ({verified_count} verified beyond index, {direct_count} with direct-verified contact). "
            f"Top match: {top['name']} in {top.get('city') or top.get('country')}."
        )
        if top.get("primary_contact"):
            highlights.append(f"Direct channel for {top['name']}: {top['primary_contact']}")
    elif not xray:
        lines.append(f"No indexed businesses matched '{query}' yet. You can run Live Refresh or list a business free.")

    if showcase:
        lines.append(f"Found {len(showcase)} verified Showcase profile(s), starting with @{showcase[0]['handle']}.")

    if jobs:
        lines.append(f"{len(jobs)} fee-free Karma job opening(s) match this query.")

    if study and study.get("items"):
        lines.append(
            f"Gurukul found {study['count']} open-knowledge papers/textbooks; top result: '{study['items'][0]['title']}' ({study['items'][0]['source_label']})."
        )

    summary = " ".join(lines)
    followups = []
    if cards:
        followups.append(f"Show only verified businesses for {query}")
        followups.append("Export these results as contacts")
    if parsed.get("host"):
        followups.append(f"Check Shield safety for {parsed['host']}")
    if not followups:
        followups.append("Search open textbooks & papers in Gurukul")

    return {
        "summary": summary,
        "speech_text": summary,
        "highlights": highlights,
        "followups": followups,
        "model": "chanikya-grounded-v1",
    }


async def enrich_with_local_llm(query: str, brief: dict[str, Any], omni_data: dict[str, Any]) -> dict[str, Any]:
    """Optionally pass grounded context to a local llama.cpp OpenAI-compatible endpoint."""
    llm_url = os.environ.get("BUDDHI_LLM_URL")
    if not llm_url:
        return brief

    cards = omni_data.get("businesses", {}).get("cards", [])[:5]
    compact_facts = [
        {
            "name": c.get("name"),
            "city": c.get("city"),
            "country": c.get("country"),
            "verification": c.get("verification_level"),
            "contact": c.get("primary_contact"),
            "trust": c.get("primary_contact_trust"),
        }
        for c in cards
    ]
    prompt = (
        f"User query: {query}\n"
        f"Verified facts from Chanikya backend: {compact_facts}\n"
        f"Grounded summary: {brief['summary']}\n"
        "Answer concisely in plain, helpful language using ONLY these verified facts. Never invent numbers."
    )
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.post(
                f"{llm_url.rstrip('/')}/v1/chat/completions",
                json={
                    "model": os.environ.get("BUDDHI_MODEL", "qwen2.5-3b-instruct"),
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.2,
                    "max_tokens": 220,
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
