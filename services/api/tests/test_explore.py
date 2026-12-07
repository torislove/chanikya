"""Tests for /api/v1/explore knowledge-commerce graph and keyless read-only /api/mcp."""

from __future__ import annotations

from api.main import create_app
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


def client() -> TestClient:
    return TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
        )
    )


def test_explore_graph_unified_and_entity_inspector() -> None:
    c = client()
    res = c.get("/api/v1/explore/graph", params={"domain": "unified"})
    assert res.status_code == 200
    data = res.json()
    assert data["domain"] == "unified"
    assert len(data["nodes"]) >= 12
    assert len(data["edges"]) >= 6
    assert data["metrics"]["total_nodes"] == len(data["nodes"])

    first_biz = next(n for n in data["nodes"] if n["kind"] == "business")
    ent = c.get("/api/v1/explore/entity", params={"id": first_biz["id"], "domain": "unified"})
    assert ent.status_code == 200
    assert ent.json()["entity"]["id"] == first_biz["id"]


def test_mcp_manifest_and_read_only_tools() -> None:
    c = client()
    manifest = c.get("/api/mcp")
    assert manifest.status_code == 200
    assert manifest.json()["access"] == "keyless_read_only"

    tools = c.post("/api/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}})
    assert tools.status_code == 200
    assert len(tools.json()["result"]["tools"]) == 4

    call = c.post(
        "/api/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "explore_graph", "arguments": {"domain": "artha"}},
        },
    )
    assert call.status_code == 200
    graph = call.json()["result"]["content"][0]["json"]
    assert graph["domain"] == "artha"

    llms = c.get("/llms.txt")
    assert llms.status_code == 200
    assert "chanikya-mcp" in llms.text
    assert "/api/v1/explore/graph" in llms.text
