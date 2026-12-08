"""Business Photo Gallery (up to 50 photos) & Commercial Business Proofs API.

Handles safe image/PDF uploads (EXIF stripped via Pillow, strict MIME & size checks,
hard 50-photo quota per business, and strict personal-ID refusal checks on all metadata).
"""

from __future__ import annotations

import io
import json
import logging
import re
import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field

from .r2_storage import persist_media_bytes
from .routes_business_site import _check_no_pii, _pool_or_503

router = APIRouter(tags=["business_media"])
logger = logging.getLogger(__name__)

MAX_PHOTOS_PER_SITE = 50
MAX_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB per photo
MAX_PROOF_BYTES = 10 * 1024 * 1024  # 10 MB per proof file
MAX_IMAGE_SIDE = 2048

PHOTO_CATEGORIES = {
    "logo",
    "cover",
    "storefront_exterior",
    "interior_workspace",
    "products_catalog",
    "factory_equipment",
    "completed_work",
    "team",
    "certificates_awards",
}

PROOF_TYPES = {
    "business_registration",
    "tax_gst_vat_trn",
    "trade_license",
    "labour_licence",
    "shop_establishment_act",
    "factory_industrial_licence",
    "drug_clinical_licence",
    "quality_certification",
    "professional_council_id",
    "storefront_signboard_photo",
    "commercial_premises_proof",
    "export_chamber_membership",
    "award_press_recognition",
    "brochure_catalog_pdf",
    "other_commercial_proof",
}

SAFE_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,48}$")
SERVICE_ROOT = Path(__file__).resolve().parents[2]
MEDIA_ROOT = SERVICE_ROOT / "media"
OPTIONAL_FILE = File(default=None)
REQUIRED_FILE = File(...)


def _media_dir(slug: str, bucket: str) -> Path:
    if not SAFE_SLUG_RE.match(slug):
        raise HTTPException(status_code=422, detail="invalid business slug")
    target = (MEDIA_ROOT / "sites" / slug / bucket).resolve()
    if not str(target).startswith(str(MEDIA_ROOT.resolve())):
        raise HTTPException(status_code=400, detail="invalid media path")
    target.mkdir(parents=True, exist_ok=True)
    return target


def _sanitize_image(raw: bytes) -> tuple[bytes, str, str]:
    """Verify valid raster image, strip all EXIF metadata, resize safely, return (bytes, ext, mime)."""
    if len(raw) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=413, detail="Photo exceeds maximum size of 5 MB.")
    try:
        with Image.open(io.BytesIO(raw)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGB")
            img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
            out = io.BytesIO()
            img.save(out, format="WEBP", quality=88, method=6)
            return out.getvalue(), ".webp", "image/webp"
    except Exception:  # noqa: BLE001
        raise HTTPException(
            status_code=422,
            detail="Unsupported or corrupted image file. Please upload JPG, PNG, or WEBP.",
        ) from None


def _serialize_photo(row: Any) -> dict[str, Any]:
    data = dict(row)
    data["id"] = str(data["id"])
    data["profile_id"] = str(data["profile_id"])
    if data.get("created_at") is not None and hasattr(data["created_at"], "isoformat"):
        data["created_at"] = data["created_at"].isoformat()
    return data


def _serialize_proof(row: Any) -> dict[str, Any]:
    data = dict(row)
    data["id"] = str(data["id"])
    data["profile_id"] = str(data["profile_id"])
    if data.get("created_at") is not None and hasattr(data["created_at"], "isoformat"):
        data["created_at"] = data["created_at"].isoformat()
    return data


async def _site_or_404(pool: Any, slug: str) -> dict[str, Any]:
    row = await pool.fetchrow(
        "SELECT id, slug, trade_name FROM business_profiles WHERE slug = $1",
        slug.lower(),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Business website not found")
    return dict(row)


class PhotoPatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str | None = Field(default=None, max_length=40)
    caption: str | None = Field(default=None, max_length=240)
    is_cover: bool | None = None


@router.get("/api/v1/sites/{slug}/photos")
async def list_site_photos(slug: str, request: Request) -> dict[str, Any]:
    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)
    rows = await pool.fetch(
        """
        SELECT * FROM business_photos
        WHERE profile_id = $1
        ORDER BY is_cover DESC, sort_order ASC, created_at DESC
        """,
        site["id"],
    )
    photos = [_serialize_photo(r) for r in rows]
    count = len(photos)
    return {
        "photos": photos,
        "count": count,
        "max_allowed": MAX_PHOTOS_PER_SITE,
        "remaining": max(0, MAX_PHOTOS_PER_SITE - count),
    }


@router.post("/api/v1/sites/{slug}/photos", status_code=201)
async def upload_site_photo(
    slug: str,
    request: Request,
    file: UploadFile | None = OPTIONAL_FILE,
    image_url: str | None = Form(default=None),
    category: str = Form(default="products_catalog"),
    caption: str | None = Form(default=None),
    is_cover: bool = Form(default=False),
) -> dict[str, Any]:
    if category not in PHOTO_CATEGORIES:
        raise HTTPException(status_code=422, detail=f"Unsupported photo category: {category}")
    _check_no_pii(caption)

    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)

    current_count = int(
        await pool.fetchval("SELECT count(*) FROM business_photos WHERE profile_id = $1", site["id"])
        or 0
    )
    if current_count >= MAX_PHOTOS_PER_SITE:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum of {MAX_PHOTOS_PER_SITE} photos reached for this business. Remove a photo to upload another.",
        )

    final_url: str
    mime_type = "image/webp"
    size_bytes = 0

    if file is not None:
        raw = await file.read()
        clean_bytes, ext, mime_type = _sanitize_image(raw)
        size_bytes = len(clean_bytes)
        folder = _media_dir(site["slug"], "photos")
        fname = f"{uuid.uuid4().hex}{ext}"
        final_url = await persist_media_bytes(
            f"sites/{site['slug']}/photos/{fname}",
            folder / fname,
            clean_bytes,
            mime_type,
        )
    elif image_url and image_url.strip().startswith(("https://", "http://", "/media/")):
        final_url = image_url.strip()[:500]
        mime_type = "image/external"
    else:
        raise HTTPException(
            status_code=422,
            detail="Provide an image file upload (JPG/PNG/WEBP) or a valid http(s) image_url.",
        )

    if is_cover:
        await pool.execute(
            "UPDATE business_photos SET is_cover = false WHERE profile_id = $1 AND is_cover = true",
            site["id"],
        )

    row = await pool.fetchrow(
        """
        INSERT INTO business_photos (profile_id, category, caption, image_url, mime_type, file_size_bytes, sort_order, is_cover)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
        """,
        site["id"],
        category,
        caption.strip()[:240] if caption and caption.strip() else None,
        final_url,
        mime_type,
        size_bytes,
        current_count,
        is_cover or category == "cover",
    )
    new_count = current_count + 1
    if category == "logo":
        try:
            await pool.execute("UPDATE business_profiles SET logo_url = $2 WHERE id = $1", site["id"], final_url)
        except Exception as exc:  # noqa: BLE001
            logger.debug("logo_url sync skipped: %s", exc)
    return {
        "photo": _serialize_photo(row),
        "count": new_count,
        "max_allowed": MAX_PHOTOS_PER_SITE,
        "remaining": max(0, MAX_PHOTOS_PER_SITE - new_count),
        "detail": f"Photo added ({new_count}/{MAX_PHOTOS_PER_SITE}).",
    }


@router.patch("/api/v1/sites/{slug}/photos/{photo_id}")
async def update_site_photo(
    slug: str,
    photo_id: str,
    payload: PhotoPatchIn,
    request: Request,
) -> dict[str, Any]:
    if payload.category is not None and payload.category not in PHOTO_CATEGORIES:
        raise HTTPException(status_code=422, detail="Unsupported photo category")
    _check_no_pii(payload.caption)

    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)

    if payload.is_cover:
        await pool.execute(
            "UPDATE business_photos SET is_cover = false WHERE profile_id = $1 AND is_cover = true",
            site["id"],
        )

    row = await pool.fetchrow(
        """
        UPDATE business_photos
        SET category = COALESCE($3, category),
            caption = COALESCE($4, caption),
            is_cover = COALESCE($5, is_cover)
        WHERE id = $1::uuid AND profile_id = $2
        RETURNING *
        """,
        photo_id,
        site["id"],
        payload.category,
        payload.caption.strip() if payload.caption is not None else None,
        payload.is_cover,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Photo not found")
    return {"photo": _serialize_photo(row)}


@router.delete("/api/v1/sites/{slug}/photos/{photo_id}")
async def delete_site_photo(slug: str, photo_id: str, request: Request) -> dict[str, Any]:
    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)
    row = await pool.fetchrow(
        "DELETE FROM business_photos WHERE id = $1::uuid AND profile_id = $2 RETURNING image_url",
        photo_id,
        site["id"],
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Photo not found")

    url = row["image_url"] or ""
    if url.startswith(f"/media/sites/{site['slug']}/photos/"):
        fname = url.rsplit("/", 1)[-1]
        disk_path = (MEDIA_ROOT / "sites" / site["slug"] / "photos" / fname).resolve()
        if str(disk_path).startswith(str(MEDIA_ROOT.resolve())) and disk_path.is_file():
            disk_path.unlink(missing_ok=True)

    remaining_count = int(
        await pool.fetchval("SELECT count(*) FROM business_photos WHERE profile_id = $1", site["id"])
        or 0
    )
    return {
        "deleted": True,
        "count": remaining_count,
        "max_allowed": MAX_PHOTOS_PER_SITE,
        "remaining": max(0, MAX_PHOTOS_PER_SITE - remaining_count),
    }


@router.get("/api/v1/sites/{slug}/proofs")
async def list_site_proofs(slug: str, request: Request) -> dict[str, Any]:
    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)
    rows = await pool.fetch(
        "SELECT * FROM business_proofs WHERE profile_id = $1 ORDER BY created_at DESC",
        site["id"],
    )
    proofs = [_serialize_proof(r) for r in rows]
    return {"proofs": proofs, "total": len(proofs)}


@router.post("/api/v1/sites/{slug}/proofs", status_code=201)
async def upload_site_proof(
    slug: str,
    request: Request,
    proof_type: str = Form(default="other_commercial_proof"),
    title: str = Form(...),
    issuing_authority: str | None = Form(default=None),
    reference_number: str | None = Form(default=None),
    notes: str | None = Form(default=None),
    external_url: str | None = Form(default=None),
    is_public_on_site: bool = Form(default=True),
    file: UploadFile | None = OPTIONAL_FILE,
) -> dict[str, Any]:
    if proof_type not in PROOF_TYPES:
        raise HTTPException(status_code=422, detail=f"Unsupported proof_type: {proof_type}")
    clean_title = title.strip()
    if len(clean_title) < 2 or len(clean_title) > 160:
        raise HTTPException(status_code=422, detail="Proof title must be between 2 and 160 characters.")

    _check_no_pii(clean_title, issuing_authority, reference_number, notes)

    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)

    final_url: str | None = None
    mime_type: str | None = None

    if file is not None:
        raw = await file.read()
        if len(raw) > MAX_PROOF_BYTES:
            raise HTTPException(status_code=413, detail="Proof document exceeds maximum size of 10 MB.")
        ct = (file.content_type or "").lower()
        orig_name = (file.filename or "").lower()
        folder = _media_dir(site["slug"], "proofs")
        if ct == "application/pdf" or orig_name.endswith(".pdf") or raw[:4] == b"%PDF":
            if raw[:4] != b"%PDF":
                raise HTTPException(status_code=422, detail="Invalid PDF file header.")
            fname = f"{uuid.uuid4().hex}.pdf"
            final_url = await persist_media_bytes(
                f"sites/{site['slug']}/proofs/{fname}",
                folder / fname,
                raw,
                "application/pdf",
            )
            mime_type = "application/pdf"
        else:
            clean_bytes, ext, mime_type = _sanitize_image(raw)
            fname = f"{uuid.uuid4().hex}{ext}"
            final_url = await persist_media_bytes(
                f"sites/{site['slug']}/proofs/{fname}",
                folder / fname,
                clean_bytes,
                mime_type,
            )
    elif external_url and external_url.strip().startswith(("https://", "http://")):
        final_url = external_url.strip()[:500]
        mime_type = "text/uri-list"

    row = await pool.fetchrow(
        """
        INSERT INTO business_proofs (
            profile_id, proof_type, title, issuing_authority, reference_number,
            file_url, mime_type, is_public_on_site, notes
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
        """,
        site["id"],
        proof_type,
        clean_title,
        issuing_authority.strip()[:120] if issuing_authority and issuing_authority.strip() else None,
        reference_number.strip()[:100] if reference_number and reference_number.strip() else None,
        final_url,
        mime_type,
        is_public_on_site,
        notes.strip()[:500] if notes and notes.strip() else None,
    )
    return {
        "proof": _serialize_proof(row),
        "detail": "Business proof attached. Commercial proofs strengthen trust & search ranking.",
    }


@router.delete("/api/v1/sites/{slug}/proofs/{proof_id}")
async def delete_site_proof(slug: str, proof_id: str, request: Request) -> dict[str, Any]:
    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)
    row = await pool.fetchrow(
        "DELETE FROM business_proofs WHERE id = $1::uuid AND profile_id = $2 RETURNING file_url",
        proof_id,
        site["id"],
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Business proof not found")

    url = row["file_url"] or ""
    if url.startswith(f"/media/sites/{site['slug']}/proofs/"):
        fname = url.rsplit("/", 1)[-1]
        disk_path = (MEDIA_ROOT / "sites" / site["slug"] / "proofs" / fname).resolve()
        if str(disk_path).startswith(str(MEDIA_ROOT.resolve())) and disk_path.is_file():
            disk_path.unlink(missing_ok=True)
    return {"deleted": True}


@router.post("/api/v1/sites/{slug}/items/{item_id}/photos", status_code=201)
async def upload_store_item_photo(
    slug: str,
    item_id: str,
    request: Request,
    file: UploadFile = REQUIRED_FILE,
) -> dict[str, Any]:
    """Upload a sanitized product/service photo (up to 5 photos per storefront item)."""
    pool = _pool_or_503(request)
    site = await _site_or_404(pool, slug)

    item = await pool.fetchrow(
        "SELECT id, image_url, gallery_urls FROM store_items WHERE id = $1::uuid AND profile_id = $2",
        item_id,
        site["id"],
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Storefront product or service not found.")

    raw_gallery = item.get("gallery_urls") or []
    if isinstance(raw_gallery, str):
        try:
            raw_gallery = json.loads(raw_gallery)
        except Exception:  # noqa: BLE001
            raw_gallery = []
    gallery: list[str] = [str(u) for u in raw_gallery if u]
    if len(gallery) >= 5:
        raise HTTPException(status_code=400, detail="Maximum of 5 photos per product/service reached.")

    raw = await file.read()
    clean_bytes, ext, mime_type = _sanitize_image(raw)
    folder = _media_dir(site["slug"], "items")
    fname = f"{uuid.uuid4().hex}{ext}"
    final_url = await persist_media_bytes(
        f"sites/{site['slug']}/items/{fname}",
        folder / fname,
        clean_bytes,
        mime_type,
    )

    gallery.append(final_url)
    primary = item.get("image_url") or final_url
    await pool.execute(
        "UPDATE store_items SET image_url = $2, gallery_urls = $3::jsonb WHERE id = $1::uuid",
        item_id,
        primary,
        json.dumps(gallery),
    )
    return {
        "image_url": final_url,
        "gallery_urls": gallery,
        "detail": f"Product photo uploaded ({len(gallery)}/5).",
    }
