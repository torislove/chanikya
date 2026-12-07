"""Blocking routes: status and a live URL check."""

from __future__ import annotations

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(tags=["blocking"])


class CheckRequest(BaseModel):
    url: str = Field(min_length=3, max_length=2048)
    preset: str = Field(default="family", pattern="^(off|family|strict)$")


@router.get("/blocking/status")
async def status(request: Request, preset: str = Query(default="family", pattern="^(off|family|strict)$")):
    return request.app.state.blocker.status(preset)


@router.post("/blocking/check")
async def check(payload: CheckRequest, request: Request) -> dict:
    return request.app.state.blocker.check(payload.url, payload.preset).as_dict()


@router.get("/blocking/presets")
async def presets() -> dict:
    return {
        "presets": [
            {"id": "off", "label": "Off", "detail": "No filtering. Ads, trackers and adult domains load."},
            {
                "id": "family",
                "label": "Family",
                "detail": "Ads, trackers, adult, gambling and malware. SafeSearch enforced.",
            },
            {
                "id": "strict",
                "label": "Strict",
                "detail": "Family, plus newly registered and unclassified domains.",
            },
        ]
    }
