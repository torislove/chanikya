"""Admin-Only Local LLM & Deterministic Government Record Genuinity Verifier.

Public API endpoints stay zero-GPU and deterministic. This module runs exclusively for
authenticated Admin operators, calling an optional local Ollama / llama.cpp endpoint
(`ADMIN_AI_URL`, default disabled or `http://127.0.0.1:11434/v1/chat/completions`) and
always falling back cleanly to structured rule-based government & proof scoring.
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

IN_GSTIN_STATES = {
    "07": ("Delhi", "DL"),
    "09": ("Uttar Pradesh", "UP"),
    "19": ("West Bengal", "WB"),
    "24": ("Gujarat", "GJ"),
    "27": ("Maharashtra", "MH"),
    "29": ("Karnataka", "KA"),
    "32": ("Kerala", "KL"),
    "33": ("Tamil Nadu", "TN"),
    "36": ("Telangana", "TS"),
    "37": ("Andhra Pradesh", "AP"),
}


def _check_in_state_match(gstin: str | None, city: str | None) -> tuple[bool | None, str | None]:
    if not gstin or len(gstin.strip()) < 2:
        return None, None
    prefix = gstin.strip()[:2]
    info = IN_GSTIN_STATES.get(prefix)
    if not info:
        return None, None
    state_name, state_code = info
    c = (city or "").lower()
    city_hints = {
        "AP": ("guntur", "vijayawada", "visakhapatnam", "vizag", "tirupati", "chilakaluripet", "nellore", "rajahmundry"),
        "TS": ("hyderabad", "secunderabad", "warangal", "nizamabad", "karimnagar"),
        "KA": ("bengaluru", "bangalore", "mysuru", "mysore", "mangaluru", "hubballi"),
        "MH": ("mumbai", "pune", "nagpur", "nashik", "thane"),
        "TN": ("chennai", "coimbatore", "madurai", "salem", "trichy"),
        "DL": ("delhi", "new delhi"),
    }
    if any(tok in c for tok in city_hints.get(state_code, ())):
        return True, f"GSTIN state prefix {prefix} ({state_name}) matches city '{city}'"
    return None, f"GSTIN state prefix {prefix} corresponds to {state_name}"


async def run_admin_ai_audit(
    profile: dict[str, Any],
    *,
    legal_checks: list[dict[str, Any]],
    website_check: dict[str, Any],
    proofs: list[dict[str, Any]],
) -> dict[str, Any]:
    """Produce structured genuinity dossier via local Admin LLM (when active) + deterministic rules."""
    country = str(profile.get("country") or "IN").upper()
    cv = profile.get("country_verification") or {}
    if isinstance(cv, str):
        try:
            cv = json.loads(cv)
        except Exception:  # noqa: BLE001
            cv = {}

    score = 25
    bullets: list[str] = []
    flags: list[str] = []

    valid_regs = [c for c in legal_checks if c.get("valid")]
    if valid_regs:
        score += min(35, 15 + 10 * len(valid_regs))
        bullets.append(
            f"Verified {len(valid_regs)} official registry identifier(s): "
            + ", ".join(f"{c.get('authority')} ({c.get('field')})" for c in valid_regs[:4])
        )
    else:
        flags.append("No validated government registry ID (GSTIN, Labour Licence, CIN, Udyam, EIN, CRN, or ABN) matched yet.")

    if country == "IN":
        matched, note = _check_in_state_match(cv.get("gstin") or profile.get("registry_id"), profile.get("city"))
        if matched is True and note:
            score += 10
            bullets.append(note)
        elif note:
            bullets.append(note)
        if cv.get("labour_licence") or cv.get("shop_establishment_no") or any(
            p.get("proof_type") in ("labour_licence", "shop_establishment_act", "factory_industrial_licence")
            for p in proofs
        ):
            score += 10
            bullets.append("Indian Labour Licence / Shop & Establishment Act proof provided.")

    if website_check.get("reachable"):
        score += 15
        if website_check.get("name_match") or website_check.get("phone_match"):
            score += 10
            bullets.append("Live website reachable with matching business name or contact phone.")
        else:
            bullets.append("Website reachable; verify owner domain ownership manually if needed.")
    elif profile.get("external_website"):
        flags.append("Listed external website could not be reached during check.")

    if proofs:
        score += min(15, 5 * len(proofs))
        bullets.append(f"{len(proofs)} commercial/statutory proof document(s) attached for audit.")

    score = min(100, score)
    rec = (
        "approve_registry_verified"
        if score >= 75 and valid_regs
        else "approve_contact_verified"
        if score >= 50
        else "request_proof_update"
    )
    gov_match = "Exact Registry & Proof Alignment" if valid_regs and not flags else "Partial / Needs Document Check"
    engine_used = "deterministic_rules"

    ai_url = os.environ.get("ADMIN_AI_URL", "").strip()
    if ai_url:
        ai_model = os.environ.get("ADMIN_AI_MODEL", "qwen2.5:3b").strip()
        prompt_payload = {
            "trade_name": profile.get("trade_name"),
            "category": profile.get("category"),
            "city": profile.get("city"),
            "country": country,
            "registry_checks": valid_regs[:6],
            "website_reachable": bool(website_check.get("reachable")),
            "website_name_match": bool(website_check.get("name_match")),
            "proof_titles": [p.get("title") for p in proofs[:6]],
            "preliminary_score": score,
        }
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(
                    ai_url,
                    json={
                        "model": ai_model,
                        "temperature": 0.1,
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are Chanikya Admin Compliance Verifier. Return strictly JSON with keys: genuineness_score (int 0-100), government_record_match (short string), recommended_decision (approve_registry_verified|approve_contact_verified|request_proof_update|reject_spam), summary (string under 240 chars).",
                            },
                            {"role": "user", "content": json.dumps(prompt_payload)},
                        ],
                    },
                )
            if res.is_success:
                txt = res.json()["choices"][0]["message"]["content"]
                m = re.search(r"\{.*\}", txt, re.DOTALL)
                if m:
                    parsed = json.loads(m.group(0))
                    score = int(max(0, min(100, parsed.get("genuineness_score", score))))
                    gov_match = str(parsed.get("government_record_match") or gov_match)[:120]
                    rec = str(parsed.get("recommended_decision") or rec)
                    if parsed.get("summary"):
                        bullets.insert(0, str(parsed["summary"])[:240])
                    engine_used = f"local_llm:{ai_model}"
        except Exception:  # noqa: BLE001
            engine_used = "deterministic_fallback"

    return {
        "ai_engine": engine_used,
        "genuineness_score": score,
        "government_record_match": gov_match,
        "recommended_decision": rec,
        "reasoning_bullets": bullets[:6],
        "flags": flags[:5],
    }
