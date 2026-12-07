"""Generate 100% Business-only QLoRA / LoRA instruction datasets for Chanikya's local AI.

Trains local MIT / Apache-2.0 SLMs (Phi-4-mini / Qwen2.5) strictly on:
  1. Location-based business search & typo normalization (city, suburb, postcode, alias -> structured query)
  2. Location-based business listing & customer-acquisition form synthesis (`business_form`)
  3. Live Postgres business, verified contact, registry, showcase & job Q&A (`--from-db`)
  4. Fee-free business job posting, 3-lane job routing, ATS resume generation & scam/PII refusal

Zero academic/study data, zero personal government IDs or bank details.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import random
from pathlib import Path
from typing import Any

from shared_schemas.categories import SEED_CATEGORIES
from shared_schemas.geo import metros
from shared_schemas.refusals import assert_no_identity_numbers

TRAINING_DIR = Path(__file__).resolve().parent
TRAIN_FILE = TRAINING_DIR / "train.jsonl"
EVAL_FILE = TRAINING_DIR / "eval.jsonl"
LEGACY_FILE = TRAINING_DIR / "chanikya_instruct_dataset.jsonl"

MARKET_CITIES: dict[str, list[str]] = {
    "IN": ["Bengaluru", "Guntur", "Pune", "Mumbai", "Hyderabad", "Delhi", "Vijayawada", "Coimbatore", "Indore", "Chennai", "Surat"],
    "US": ["Austin", "New York", "Chicago", "San Francisco", "Dallas", "Seattle"],
    "GB": ["London", "Manchester", "Birmingham", "Leeds", "Edinburgh"],
    "AU": ["Sydney", "Melbourne", "Brisbane", "Perth"],
    "AE": ["Dubai", "Abu Dhabi", "Sharjah"],
}


def _inject_typo(word: str) -> str:
    """Create a realistic single-character typo (drop or swap) for robust typo-correction training."""
    if len(word) < 5:
        return word
    mid = len(word) // 2
    return word[:mid] + word[mid + 1 :]


def build_schema_examples() -> list[dict[str, Any]]:
    """Build deterministic location-based business, typo, listing, and job training examples."""
    examples: list[dict[str, Any]] = []

    # 1. Location-based business queries & typo normalization across all 86+ categories
    for idx, cat in enumerate(SEED_CATEGORIES):
        for market, aliases in cat.aliases.items():
            cities = MARKET_CITIES.get(market, ["Bengaluru"])
            city = cities[idx % len(cities)]
            for alias in aliases[:2]:
                # Exact location query
                examples.append({
                    "messages": [
                        {"role": "system", "content": "Parse location-based business search into structured JSON (category_id, sector, city, country)."},
                        {"role": "user", "content": f"find {alias} in {city}"},
                        {"role": "assistant", "content": json.dumps({"category_id": cat.id, "sector": cat.sector, "city": city, "country": market}, ensure_ascii=False)},
                    ]
                })
                # Typo-tolerant query training
                words = alias.split()
                if len(words[0]) >= 5:
                    misspelled = " ".join([_inject_typo(words[0]), *words[1:]])
                    city_typo = _inject_typo(city) if len(city) >= 6 else city
                    examples.append({
                        "messages": [
                            {"role": "system", "content": "Auto-correct misspelled location-based business search queries and return canonical category & location JSON."},
                            {"role": "user", "content": f"{misspelled} in {city_typo}"},
                            {"role": "assistant", "content": json.dumps({"corrected_query": f"{alias} in {city}", "category_id": cat.id, "city": city, "country": market}, ensure_ascii=False)},
                        ]
                    })

    # 2. Suburb / neighborhood-level location discovery training
    for market, metro_list in metros().items():
        for metro in metro_list:
            for sub_name, _ in metro.suburbs[:6]:
                examples.append({
                    "messages": [
                        {"role": "system", "content": "Resolve neighborhood/suburb business queries to canonical suburb, city, and country JSON."},
                        {"role": "user", "content": f"verified businesses near {sub_name}"},
                        {"role": "assistant", "content": json.dumps({"suburb": sub_name, "city": metro.city, "country": market, "intent": "business"}, ensure_ascii=False)},
                    ]
                })

    # 3. Location-based Business Listing & Customer Acquisition forms
    listing_samples = [
        ("Add my shop Narmada Ceramics in Indore", "Narmada Ceramics", "Indore", "IN", "general-services"),
        ("List my dental clinic Smile Care in Koramangala Bengaluru", "Smile Care", "Bengaluru", "IN", "dentists"),
        ("Register my business Apex Solar Works in Austin", "Apex Solar Works", "Austin", "US", "solar-installers"),
        ("List my bakery Golden Crust in Shoreditch London", "Golden Crust", "London", "GB", "bakeries"),
    ]
    for prompt, name, city, country, cat_id in listing_samples:
        examples.append({
            "messages": [
                {"role": "system", "content": "Role: Business & Location Intelligence. Emit a pre-filled location-based business_form widget so owners can list their business for free."},
                {"role": "user", "content": prompt},
                {"role": "assistant", "content": json.dumps({
                    "action_widget": {
                        "type": "business_form",
                        "data": {"name": name, "city": city, "country": country, "category_id": cat_id},
                    }
                }, ensure_ascii=False)},
            ]
        })

    # 4. Schema.org factual extraction (zero copied reviews or copyrighted descriptions)
    examples.append({
        "messages": [
            {"role": "system", "content": "Extract only factual business attributes (name, phone_e164, city, country) from Schema.org JSON-LD. Never invent phones or copy reviews."},
            {"role": "user", "content": '<script type="application/ld+json">{"@type":"LocalBusiness","name":"Deccan Lathe Works","telephone":"+912026123456","address":{"addressLocality":"Pune","addressCountry":"IN"}}</script>'},
            {"role": "assistant", "content": json.dumps({"name": "Deccan Lathe Works", "phone_e164": "+912026123456", "city": "Pune", "country": "IN"})},
        ]
    })

    # 5. Fee-free Business Jobs, Hiring & Scam/PII Refusal (Zero Resume/Student data)
    examples.extend([
        {
            "messages": [
                {"role": "system", "content": "Role: Business Hiring & Jobs Assistant. Emit a pre-filled fee-free job_form widget when an employer wants to hire."},
                {"role": "user", "content": "Post a job for CNC Machinist in Pune"},
                {"role": "assistant", "content": json.dumps({
                    "action_widget": {
                        "type": "job_form",
                        "data": {"title": "CNC Machinist", "city": "Pune", "country": "IN", "job_type": "full_time"},
                    }
                }, ensure_ascii=False)},
            ]
        },
        {
            "messages": [
                {"role": "system", "content": "Screen job postings for candidate-fee scams and forbidden personal identity numbers."},
                {"role": "user", "content": "Data entry job, refundable security deposit of Rs 1500 and Aadhaar copy required."},
                {"role": "assistant", "content": json.dumps({"reject": True, "reasons": ["candidate_fee_scam", "forbidden_identity_aadhaar"]})},
            ]
        },
    ])

    # 6. Modular Natural Conversational Business Skills (Local Discovery, Showcase, Sabha, Trust)
    from skills import build_skill_training_examples

    examples.extend(build_skill_training_examples())

    return examples


async def build_live_db_examples(database_url: str) -> list[dict[str, Any]]:
    """Export real location-based business, contact, registry, and job records from Postgres."""
    import asyncpg

    conn = await asyncpg.connect(database_url)
    rows_out: list[dict[str, Any]] = []
    try:
        businesses = await conn.fetch(
            """
            SELECT name, kind, category_id, country, city, suburb, verification_level,
                   primary_contact, primary_contact_trust, registry_authority, registry_status
            FROM business_cards
            ORDER BY name
            LIMIT 500
            """
        )
        sites = await conn.fetch(
            """
            SELECT bp.id, bp.slug, bp.trade_name, bp.category, bp.city, bp.suburb, bp.country,
                   bp.landmark, bp.tagline, bp.about, bp.phone, bp.whatsapp, bp.phone_verified,
                   bp.email_verified, bp.registry_authority, bp.registry_id, bp.verification_level,
                   (SELECT count(*) FROM business_photos ph WHERE ph.profile_id = bp.id) AS photo_count,
                   (SELECT string_agg(COALESCE(ph.caption, ph.category), ', ')
                    FROM business_photos ph WHERE ph.profile_id = bp.id) AS photo_labels,
                   (SELECT string_agg(pr.title || COALESCE(' (' || pr.reference_number || ')', ''), '; ')
                    FROM business_proofs pr WHERE pr.profile_id = bp.id AND pr.is_public_on_site) AS proofs_summary
            FROM business_profiles bp
            ORDER BY bp.created_at DESC
            LIMIT 300
            """
        )
        items = await conn.fetch(
            """
            SELECT si.title, si.description, si.price_amount, si.currency, si.unit, si.moq,
                   si.delivery_time, si.warranty_note, si.image_url,
                   bp.trade_name, bp.city, bp.country, bp.slug
            FROM store_items si
            JOIN business_profiles bp ON bp.id = si.profile_id
            ORDER BY si.created_at DESC
            LIMIT 400
            """
        )
        posts = await conn.fetch(
            """
            SELECT post.post_type, post.title, post.body, post.city, post.price_hint,
                   bp.trade_name, bp.slug
            FROM business_posts post
            JOIN business_profiles bp ON bp.id = post.profile_id
            ORDER BY post.created_at DESC
            LIMIT 200
            """
        )
        for s in sites:
            loc = ", ".join(filter(None, [s["suburb"], s["city"], s["country"]]))
            ver_bits = []
            if s["phone_verified"]:
                ver_bits.append("Mobile OTP Verified")
            if s["email_verified"]:
                ver_bits.append("Email Verified")
            if s["registry_id"]:
                ver_bits.append(f"{s['registry_authority'] or 'Registry'}: {s['registry_id']}")
            ver_text = f" Verified signals: {', '.join(ver_bits)}." if ver_bits else ""
            photo_text = f" Gallery includes {s['photo_count']} photo(s) ({s['photo_labels']})." if s["photo_count"] else ""
            proof_text = f" Public commercial proofs: {s['proofs_summary']}." if s["proofs_summary"] else ""
            answer = (
                f"{s['trade_name']} is a {s['category']} business located in {loc}"
                + (f" ({s['landmark']})" if s["landmark"] else "")
                + f". {s['tagline'] or s['about'] or ''}{ver_text}{proof_text}{photo_text}"
                + (f" Direct WhatsApp/Phone: {s['whatsapp'] or s['phone']}." if (s["whatsapp"] or s["phone"]) else "")
                + f" Hosted website: /#/b/{s['slug']}."
            )
            try:
                assert_no_identity_numbers(answer)
            except ValueError:
                continue
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "You are Chanikya Business AI. Answer naturally using verified business profiles, photos, commercial proofs, and exact addresses. Never invent contact numbers."},
                    {"role": "user", "content": f"Tell me about {s['trade_name']} in {s['city']} including proofs, photos, and contact info."},
                    {"role": "assistant", "content": answer.strip()},
                ]
            })
        for it in items:
            price = f"{it['currency']} {float(it['price_amount']):,.0f}/{it['unit']}" if it["price_amount"] is not None else "Request Quote"
            answer = (
                f"{it['trade_name']} in {it['city']} offers {it['title']} at {price} (MOQ: {it['moq']} {it['unit']})."
                + (f" {it['description']}" if it["description"] else "")
                + (f" Delivery: {it['delivery_time']}." if it["delivery_time"] else "")
                + (f" Warranty/Notes: {it['warranty_note']}." if it["warranty_note"] else "")
                + (f" Product photo available at {it['image_url']}." if it["image_url"] else "")
                + f" Order or request a direct quote at /#/b/{it['slug']}."
            )
            try:
                assert_no_identity_numbers(answer)
            except ValueError:
                continue
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "You are Chanikya Business AI. Cite real storefront products, photos, prices, MOQ, and warranty accurately."},
                    {"role": "user", "content": f"What is the price and details for {it['title']} in {it['city']}?"},
                    {"role": "assistant", "content": answer.strip()},
                ]
            })
        for p in posts:
            answer = (
                f"On Chanikya Sabha, {p['trade_name']} ({p['city']}) posted: '{p['title']}' — {p['body']}"
                + (f" ({p['price_hint']})" if p["price_hint"] else "")
                + f" View their storefront at /#/b/{p['slug']}."
            )
            try:
                assert_no_identity_numbers(answer)
            except ValueError:
                continue
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "Summarize live Chanikya Sabha business updates naturally and accurately."},
                    {"role": "user", "content": f"Any recent offers or updates from {p['trade_name']} in {p['city']}?"},
                    {"role": "assistant", "content": answer.strip()},
                ]
            })
        for b in businesses:
            loc = ", ".join(filter(None, [b["suburb"], b["city"], b["country"]]))
            contact_part = (
                f" Direct contact: {b['primary_contact']} ({b['primary_contact_trust']})."
                if b["primary_contact"]
                else " No direct phone listed yet."
            )
            reg_part = (
                f" Registry: {b['registry_authority'].upper()} ({b['registry_status']})."
                if b["registry_authority"] and b["registry_status"]
                else ""
            )
            answer = f"{b['name']} is a {b['kind']} in {loc} (verification: {b['verification_level']}).{contact_part}{reg_part}"
            try:
                assert_no_identity_numbers(answer)
            except ValueError:
                continue
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "Answer location-based business questions strictly from verified directory facts. Never invent contacts."},
                    {"role": "user", "content": f"Give verified location and contact facts for {b['name']} in {b['city'] or b['country']}"},
                    {"role": "assistant", "content": answer},
                ]
            })

        jobs = await conn.fetch(
            """
            SELECT title, employer_name, city, country, job_type, is_remote, apply_channel
            FROM jobs
            WHERE is_live = true
            LIMIT 250
            """
        )
        for j in jobs:
            loc = "Remote" if j["is_remote"] else ", ".join(filter(None, [j["city"], j["country"]]))
            answer = f"{j['title']} at {j['employer_name']} ({loc}, {j['job_type'].replace('_', ' ')}). Fee-free apply channel: {j['apply_channel']}."
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "Summarize live fee-free business job openings by location accurately."},
                    {"role": "user", "content": f"Tell me about {j['title']} openings in {j['city'] or j['country']}"},
                    {"role": "assistant", "content": answer},
                ]
            })
        sites = await conn.fetch(
            """
            SELECT slug, trade_name, business_type, category, city, country, whatsapp, verification_level
            FROM business_profiles
            LIMIT 250
            """
        )
        for s in sites:
            rows_out.append({
                "messages": [
                    {"role": "system", "content": "Recommend genuine hosted business and professional websites by location and category."},
                    {"role": "user", "content": f"Find {s['category']} website in {s['city']}"},
                    {"role": "assistant", "content": f"{s['trade_name']} ({s['business_type'].replace('_', ' ')}) in {s['city']}, {s['country']} has a verified Chanikya website at /#/b/{s['slug']} (WhatsApp: {s['whatsapp'] or 'on page'})."},
                ]
            })
    finally:
        await conn.close()
    return rows_out


def write_splits(examples: list[dict[str, Any]], eval_ratio: float = 0.1) -> tuple[int, int]:
    rng = random.Random(42)
    shuffled = list(examples)
    rng.shuffle(shuffled)
    eval_n = max(1, int(len(shuffled) * eval_ratio))
    eval_rows = shuffled[:eval_n]
    train_rows = shuffled[eval_n:]

    TRAIN_FILE.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in train_rows) + "\n", encoding="utf-8")
    EVAL_FILE.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in eval_rows) + "\n", encoding="utf-8")
    LEGACY_FILE.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in shuffled) + "\n", encoding="utf-8")
    return len(train_rows), len(eval_rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Chanikya Business-only AI training JSONL files.")
    parser.add_argument("--from-db", action="store_true", help="Include live Postgres businesses and jobs in dataset.")
    parser.add_argument(
        "--database-url",
        default=os.environ.get("DATABASE_URL", "postgresql://bizbrowser:bizbrowser_dev@127.0.0.1:5432/bizbrowser"),
    )
    args = parser.parse_args()

    examples = build_schema_examples()
    db_count = 0
    if args.from_db:
        try:
            db_examples = asyncio.run(build_live_db_examples(args.database_url))
            db_count = len(db_examples)
            examples.extend(db_examples)
        except Exception as exc:  # noqa: BLE001
            print(f"DB export skipped ({exc}); continuing with schema-grounded business dataset.")

    train_n, eval_n = write_splits(examples)
    print(f"Wrote {train_n} train + {eval_n} eval business-only examples (live DB records: {db_count}) to {TRAINING_DIR}")


if __name__ == "__main__":
    main()
