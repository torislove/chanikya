"""Tests for v24 complete scraper taxonomy sync and Indian Labour / Statutory Licence proofs."""

from __future__ import annotations

import asyncio
import io
import uuid
from datetime import UTC, datetime
from typing import Any

from api.admin_verifier import verify_country_legal_records
from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient
from PIL import Image


class _V24ProofPool:
    def __init__(self) -> None:
        self.profiles: dict[str, dict[str, Any]] = {}
        self.proofs: list[dict[str, Any]] = []

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM business_proofs" in sql:
            return self.proofs
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        if "FROM business_profiles" in sql:
            return self.profiles.get(str(args[0]))
        if "INSERT INTO business_proofs" in sql:
            proof = {
                "id": str(uuid.uuid4()),
                "profile_id": args[0],
                "proof_type": args[1],
                "title": args[2],
                "issuing_authority": args[3],
                "reference_number": args[4],
                "file_url": args[5],
                "mime_type": args[6],
                "is_public_on_site": args[7],
                "verification_status": "submitted",
                "notes": args[8],
                "created_at": datetime.now(UTC),
            }
            self.proofs.append(proof)
            return proof
        if "DELETE FROM business_proofs" in sql:
            tid = str(args[0])
            for idx, p in enumerate(self.proofs):
                if p["id"] == tid:
                    return self.proofs.pop(idx)
        return None


def _client(pool: _V24ProofPool | None = None) -> TestClient:
    app = create_app()
    app.state.repository = FakeRepository()
    app.state.pool = pool or _V24ProofPool()
    app.state.limiter = AllowAllLimiter()
    app.state.bridge = FakeBridge()
    app.state.redis = FakeRedis()
    return TestClient(app)


def test_v24_all_categories_and_catalog_include_full_scraper_taxonomy() -> None:
    c = _client()
    r_in = c.get("/api/v1/categories/all", params={"country": "IN"})
    assert r_in.status_code == 200
    body_in = r_in.json()
    assert body_in["umbrella_count"] >= 29
    assert body_in["count"] >= 350
    by_id = {it["id"]: it for it in body_in["categories"]}
    assert "hospitals" in by_id
    assert "trending-pg-hostels" in by_id
    assert len(by_id["hospitals"]["subcategories"]) >= 12
    assert any(it.get("parent_umbrella_id") for it in body_in["categories"])

    r_us = c.get("/api/v1/categories/all", params={"country": "US", "umbrella": "contractors"})
    assert r_us.status_code == 200
    assert r_us.json()["count"] >= 1

    r_cat = c.get("/categories", params={"country": "IN"})
    assert r_cat.status_code == 200
    cat_body = r_cat.json()
    assert cat_body["umbrella_count"] >= 29
    assert cat_body["count"] >= 350


def test_v24_indian_labour_and_statutory_proof_uploads() -> None:
    pool = _V24ProofPool()
    slug = "guntur-precision-works"
    pool.profiles[slug] = {"id": str(uuid.uuid4()), "slug": slug, "claim_secret": None}
    c = _client(pool)

    buf = io.BytesIO()
    Image.new("RGB", (120, 80), (18, 92, 68)).save(buf, format="PNG")
    png_bytes = buf.getvalue()

    for ptype, title, ref in [
        ("labour_licence", "CLRA Contract Labour Licence", "CLRA/AP/GNT/2025/04192"),
        ("shop_establishment_act", "Andhra Pradesh Shop & Establishment Act", "SEA/GNT/2025/118902"),
        ("factory_industrial_licence", "Factory Act Licence & Fire NOC", "FAC/AP/2025/99182"),
        ("drug_clinical_licence", "FSSAI Food Manufacturing Licence", "11223344556677"),
    ]:
        res = c.post(
            f"/api/v1/sites/{slug}/proofs",
            data={
                "proof_type": ptype,
                "title": title,
                "issuing_authority": "Govt Statutory Dept",
                "reference_number": ref,
                "is_public_on_site": "true",
            },
            files={"file": (f"{ptype}.png", png_bytes, "image/png")},
        )
        assert res.status_code == 201, res.text
        created = res.json()["proof"]
        assert created["proof_type"] == ptype
        del_res = c.delete(f"/api/v1/sites/{slug}/proofs/{created['id']}")
        assert del_res.status_code == 200


def test_v24_india_labour_shop_fssai_iec_legal_verifier() -> None:
    async def run() -> None:
        checks = await verify_country_legal_records(
            "IN",
            "29AABCD1234F1Z5",
            {
                "udyam": "UDYAM-KA-03-0012345",
                "labour_licence": "CLRA/KA/BLR/2025/04192",
                "shop_establishment_no": "SEA/BLR/2024/118902",
                "fssai_no": "11223344556677",
                "iec_code": "AAACC1234D",
                "factory_licence": "FAC/IND/2024/99182",
            },
            {},
        )
        assert len(checks) == 7
        assert all(chk["valid"] for chk in checks)
        authorities = {chk["field"]: chk["authority"] for chk in checks}
        assert authorities["labour_licence"] == "State / Central Labour Dept (CLRA)"
        assert authorities["shop_establishment_no"] == "Municipal Shop & Establishment Act"
        assert authorities["fssai_no"] == "FSSAI India"
        assert authorities["iec_code"] == "DGFT India IEC"
        assert authorities["factory_licence"] == "Factories Act / State PCB / Fire NOC"

    asyncio.run(run())
