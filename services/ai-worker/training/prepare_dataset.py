"""Generate synthetic & schema-grounded QLoRA instruction pairs for Chanikya's local SLM.

Teaches Phi-4-mini (MIT) / Qwen (Apache-2.0):
  1. Multi-country business query parsing (city, suburb, Hinglish/Arabic alias -> canonical category)
  2. Ethical JSON-LD / Schema.org factual business attribute extraction (zero copyrighted text)
  3. Theme-scoped Buddhi persona & inline `action_widget` synthesis (patra_resume, business_form, job_form, showcase_form, kosha_note)
  4. Refusal-list & job-fee-scam detection
"""

from __future__ import annotations

import json
from pathlib import Path

from shared_schemas.categories import SEED_CATEGORIES

OUT_FILE = Path(__file__).resolve().parent / "chanikya_instruct_dataset.jsonl"


def build_examples() -> list[dict[str, object]]:
    examples: list[dict[str, object]] = []
    for cat in SEED_CATEGORIES:
        for market, aliases in cat.aliases.items():
            for alias in aliases[:2]:
                city = {"IN": "Pune", "AE": "Dubai", "GB": "London", "US": "Austin", "AU": "Sydney"}.get(market, "Bengaluru")
                examples.append({
                    "messages": [
                        {"role": "system", "content": "Extract structured Chanikya search parameters as JSON."},
                        {"role": "user", "content": f"find {alias} in {city}"},
                        {"role": "assistant", "content": json.dumps({"category_id": cat.id, "sector": cat.sector, "city": city}, ensure_ascii=False)},
                    ]
                })

    examples.append({
        "messages": [
            {"role": "system", "content": "Extract only factual business attributes from Schema.org JSON-LD. Never invent phone numbers or copy reviews."},
            {"role": "user", "content": '<script type="application/ld+json">{"@type":"LocalBusiness","name":"Deccan Lathe Works","telephone":"+912026123456","address":{"addressLocality":"Pune","addressCountry":"IN"}}</script>'},
            {"role": "assistant", "content": json.dumps({"name": "Deccan Lathe Works", "phone_e164": "+912026123456", "city": "Pune", "country": "IN"})},
        ]
    })

    examples.append({
        "messages": [
            {"role": "system", "content": "Active Theme Persona: Kārya · Karmakshetra Career & Patra Mentor. Output an editable Patra ATS Resume action_widget."},
            {"role": "user", "content": "Build my Patra resume as a CNC Machinist in Pune"},
            {"role": "assistant", "content": json.dumps({
                "persona": "karya",
                "action_widget": {
                    "type": "patra_resume",
                    "data": {
                        "label": "CNC Machinist",
                        "city": "Pune",
                        "country": "IN",
                        "skills": ["CNC Operation", "Blueprint Reading", "Micrometer QA"],
                    },
                },
            }, ensure_ascii=False)},
        ]
    })

    examples.append({
        "messages": [
            {"role": "system", "content": "Active Theme Persona: Artha · Pāṭaliputra Trade Advisor. Emit pre-filled business_form when asked to register a shop."},
            {"role": "user", "content": "Add my shop Narmada Ceramics in Indore"},
            {"role": "assistant", "content": json.dumps({
                "persona": "artha",
                "action_widget": {
                    "type": "business_form",
                    "data": {"name": "Narmada Ceramics", "city": "Indore", "country": "IN"},
                },
            }, ensure_ascii=False)},
        ]
    })

    examples.append({
        "messages": [
            {"role": "system", "content": "Screen job postings for candidate fee scams and forbidden identity numbers."},
            {"role": "user", "content": "Data entry job, refundable security deposit of Rs 1500 and Aadhaar copy required."},
            {"role": "assistant", "content": json.dumps({"reject": True, "reasons": ["candidate_fee_scam", "forbidden_identity_aadhaar"]})},
        ]
    })
    return examples


if __name__ == "__main__":
    rows = build_examples()
    OUT_FILE.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} training examples to {OUT_FILE}")
