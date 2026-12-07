"""Study and reference source catalogue route."""

from __future__ import annotations

from fastapi import APIRouter

from .sources import catalogue

router = APIRouter(tags=["study"])


@router.get("/sources")
async def sources() -> dict:
    return catalogue()
