"""Viśva-Canvas Graph Exploration routes & Keyless Read-Only MCP Server (/api/mcp)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel

from .explore import build_explore_graph
from .gurukul import search as search_gurukul
from .omni import run_omni_fanout

router = APIRouter(tags=["explore", "mcp"])

MCP_TOOLS: list[dict[str, Any]] = [
    {
        "name": "search_businesses",
        "description": "Search Chanikya's verified global business directory (Artha) with direct/proxy contact transparency.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "q": {"type": "string"},
                "country": {"type": "string"},
                "limit": {"type": "integer", "default": 10},
            },
            "required": ["q"],
        },
    },
    {
        "name": "xray_domain",
        "description": "Inspect legal registry records and verified contacts for a website domain.",
        "inputSchema": {
            "type": "object",
            "properties": {"host": {"type": "string"}},
            "required": ["host"],
        },
    },
    {
        "name": "search_gurukul",
        "description": "Search open-access papers, arXiv preprints, OpenStax textbooks, and CORE repository.",
        "inputSchema": {
            "type": "object",
            "properties": {"q": {"type": "string"}, "limit": {"type": "integer", "default": 8}},
            "required": ["q"],
        },
    },
    {
        "name": "explore_graph",
        "description": "Return pre-laid-out Knowledge & Commerce graph nodes/edges for unified, artha, gurukul, or karya.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "domain": {"type": "string", "enum": ["unified", "artha", "gurukul", "karya"], "default": "unified"},
                "country": {"type": "string"},
            },
        },
    },
]


class McpRequest(BaseModel):
    jsonrpc: str = "2.0"
    id: str | int | None = 1
    method: str
    params: dict[str, Any] = {}


@router.get("/api/v1/explore/graph")
async def get_explore_graph(
    request: Request,
    domain: str = Query(default="unified", pattern="^(unified|artha|gurukul|karya)$"),
    country: str | None = Query(default=None, max_length=3),
    limit: int = Query(default=120, ge=10, le=300),
) -> dict[str, Any]:
    return await build_explore_graph(
        repository=request.app.state.repository,
        pool=getattr(request.app.state, "pool", None),
        domain=domain,
        country=country,
        limit=limit,
    )


@router.get("/api/v1/explore/entity")
async def get_explore_entity(
    request: Request,
    id: str = Query(min_length=2, max_length=160),
    domain: str = Query(default="unified", pattern="^(unified|artha|gurukul|karya)$"),
) -> dict[str, Any]:
    graph = await build_explore_graph(
        repository=request.app.state.repository,
        pool=getattr(request.app.state, "pool", None),
        domain=domain,
        limit=200,
    )
    node = next((n for n in graph["nodes"] if n["id"] == id), None)
    if not node:
        raise HTTPException(status_code=404, detail="Entity not found in current graph shard.")
    incoming = [e for e in graph["edges"] if e["target"] == id]
    outgoing = [e for e in graph["edges"] if e["source"] == id]
    return {"entity": node, "incoming": incoming, "outgoing": outgoing}


@router.get("/api/mcp")
async def mcp_manifest() -> dict[str, Any]:
    return {
        "name": "chanikya-mcp",
        "version": "1.0.0",
        "transport": "streamable-http-jsonrpc",
        "access": "keyless_read_only",
        "tools": MCP_TOOLS,
    }


@router.get("/llms.txt", response_class=PlainTextResponse)
async def llms_txt() -> str:
    return """# Chanikya — Global Knowledge, Commerce & Career Browser

> Free-to-use proprietary Zen-first browser & federated index across 195+ countries. Zero ad auctions, zero paid business rankings, strict Refusal Guard against sensitive identity numbers.

## Read-Only Discovery Endpoints
- `GET /api/v1/omni?q=...`: Parallel intelligence parser across Artha businesses, Gurukul study, Kārya 3-lane jobs, Showcase guilds, and domain X-Ray.
- `GET /api/v1/explore/graph?domain=unified|artha|gurukul|karya`: Pre-laid-out relational graph nodes & cited edges for 2D Canvas and 3D Cosmos views.
- `GET /api/v1/explore/entity?id=...`: Direct source-first entity dossier with directional connections.
- `GET /api/mcp` & `POST /api/mcp`: Keyless read-only JSON-RPC MCP (`chanikya-mcp`) exposing `search_businesses`, `xray_domain`, `search_gurukul`, `explore_graph`.
- `POST /api/v1/buddhi/ask`: Theme-scoped multi-turn grounded AI with Patra ATS resume & inline form generation.
"""


@router.post("/api/mcp")
async def mcp_dispatch(payload: McpRequest, request: Request) -> dict[str, Any]:
    if payload.method == "tools/list":
        return {"jsonrpc": "2.0", "id": payload.id, "result": {"tools": MCP_TOOLS}}

    if payload.method != "tools/call":
        return {"jsonrpc": "2.0", "id": payload.id, "error": {"code": -32601, "message": f"Unsupported method {payload.method}"}}

    name = str(payload.params.get("name") or "")
    args = payload.params.get("arguments") or {}
    repo = request.app.state.repository

    if name == "search_businesses":
        data = await run_omni_fanout(
            q=str(args.get("q") or ""),
            country=args.get("country"),
            scope="artha",
            repository=repo,
            search_index=getattr(request.app.state, "search_index", None),
            pool=getattr(request.app.state, "pool", None),
            include_study=False,
        )
        return {"jsonrpc": "2.0", "id": payload.id, "result": {"content": [{"type": "json", "json": data["businesses"]}]}}

    if name == "xray_domain":
        data = await repo.xray_by_host(str(args.get("host") or ""))
        return {"jsonrpc": "2.0", "id": payload.id, "result": {"content": [{"type": "json", "json": data or {"found": False}}]}}

    if name == "search_gurukul":
        res = await search_gurukul(query=str(args.get("q") or ""), limit=int(args.get("limit") or 8))
        return {"jsonrpc": "2.0", "id": payload.id, "result": {"content": [{"type": "json", "json": res}]}}

    if name == "explore_graph":
        graph = await build_explore_graph(
            repository=repo,
            pool=getattr(request.app.state, "pool", None),
            domain=str(args.get("domain") or "unified"),
            country=args.get("country"),
        )
        return {"jsonrpc": "2.0", "id": payload.id, "result": {"content": [{"type": "json", "json": graph}]}}

    return {"jsonrpc": "2.0", "id": payload.id, "error": {"code": -32602, "message": f"Unknown tool: {name}"}}
