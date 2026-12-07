"""Unified Omni-Search and multi-turn Buddhi AI routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field

from .buddhi import (
    buddhi_runtime_status,
    build_grounded_brief,
    enrich_with_local_llm,
    resolve_followup_query,
)
from .jobs import is_expired, lane_for_job, summary_line
from .omni import run_omni_fanout
from .routes_search import _card

router = APIRouter(tags=["omni"])


class ChatTurn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=1500)


class BuddhiAskRequest(BaseModel):
    q: str = Field(min_length=2, max_length=400)
    country: str | None = Field(default=None, max_length=3)
    scope: str = Field(default="auto", pattern="^(auto|artha|gurukul|karya|showcase)$")
    active_mode: str = Field(default="dhyana", pattern="^(dhyana|artha|gurukul|karya|showcase|kavacha|buddhi|auto)$")
    theme: str | None = Field(default=None, max_length=32)
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)
    active_host: str | None = Field(default=None, max_length=253)


def _clean_job(row: dict[str, Any]) -> dict[str, Any]:
    data = dict(row)
    data.pop("location", None)
    data.pop("distance_m", None)
    data["expires_at"] = data["expires_at"].isoformat() if data.get("expires_at") else None
    data["created_at"] = data["created_at"].isoformat() if data.get("created_at") else None
    data["summary"] = summary_line(data)
    data["expired"] = is_expired(data)
    data["lane"] = lane_for_job(data)
    return data


@router.get("/omni")
@router.get("/api/v1/omni", include_in_schema=False)
async def omni_search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    country: str | None = Query(default=None, max_length=3),
    scope: str = Query(default="auto", pattern="^(auto|artha|gurukul|karya|showcase)$"),
) -> dict[str, Any]:
    data = await run_omni_fanout(
        q=q,
        country=country,
        scope=scope,
        repository=request.app.state.repository,
        search_index=getattr(request.app.state, "search_index", None),
        pool=getattr(request.app.state, "pool", None),
        include_study=True,
    )
    cards = [_card(row).model_dump() for row in data["businesses"]["cards"]]
    jobs = [_clean_job(row) for row in data["jobs"]["items"]]
    xray = data["xray"]
    if xray and xray.get("business"):
        xray = {**xray, "business": _card(xray["business"]).model_dump()}

    return {
        "parsed": data["parsed"],
        "engine": data["engine"],
        "businesses": {"total": data["businesses"]["total"], "cards": cards},
        "jobs": {"total": data["jobs"]["total"], "items": jobs},
        "showcase": data["showcase"],
        "xray": xray,
        "news": data["news"],
        "study": data["study"],
    }


@router.get("/api/v1/buddhi/status")
@router.get("/buddhi/status", include_in_schema=False)
async def buddhi_status() -> dict[str, Any]:
    return buddhi_runtime_status()


@router.post("/api/v1/buddhi/ask")
@router.post("/buddhi/ask", include_in_schema=False)
async def buddhi_ask(payload: BuddhiAskRequest, request: Request) -> dict[str, Any]:
    history_dicts = [{"role": t.role, "content": t.content} for t in payload.history]
    resolved_q = resolve_followup_query(payload.q, history_dicts)

    data = await run_omni_fanout(
        q=resolved_q,
        country=payload.country,
        scope=payload.scope,
        repository=request.app.state.repository,
        search_index=getattr(request.app.state, "search_index", None),
        pool=getattr(request.app.state, "pool", None),
        include_study=True,
    )
    cards = [_card(row).model_dump() for row in data["businesses"]["cards"]]
    jobs = [_clean_job(row) for row in data["jobs"]["items"]]
    xray = data["xray"]
    if xray and xray.get("business"):
        xray = {**xray, "business": _card(xray["business"]).model_dump()}

    normalized = {
        **data,
        "businesses": {"total": data["businesses"]["total"], "cards": cards},
        "jobs": {"total": data["jobs"]["total"], "items": jobs},
        "xray": xray,
    }
    brief = build_grounded_brief(
        payload.q,
        normalized,
        history=history_dicts,
        active_host=payload.active_host,
        active_mode=payload.active_mode,
        theme=payload.theme,
    )
    enriched = await enrich_with_local_llm(
        payload.q,
        brief,
        normalized,
        history=history_dicts,
        active_mode=payload.active_mode,
    )

    return {
        **enriched,
        "intelligence": normalized,
    }
