"""Built-in WebRTC Peer-to-Peer Video Call, Audio & Screen Sharing Signaling Server.

Works directly inside Chanikya Desktop & Web Browsers using open WebRTC standards
(zero external Zoom/Meet app required) with room links and instant screen-share demos.
"""

from __future__ import annotations

import json
import logging
import secrets
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, ConfigDict, Field

from .routes_business_site import _check_no_pii

router = APIRouter(tags=["rtc_calls"])
logger = logging.getLogger(__name__)

# Active in-memory signaling connections: room_id -> list of (peer_id, WebSocket)
_ROOM_PEERS: dict[str, dict[str, WebSocket]] = {}


class CreateRoomIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=2, max_length=140)
    host_name: str = Field(min_length=2, max_length=80)
    profile_slug: str | None = Field(default=None, max_length=49)
    call_mode: Literal["video", "audio", "screen"] = "video"


@router.post("/api/v1/rtc/rooms", status_code=201)
async def create_rtc_room(payload: CreateRoomIn, request: Request) -> dict[str, Any]:
    """Create a live WebRTC Video/Audio/Screen-Share room right inside Chanikya."""
    _check_no_pii(payload.title, payload.host_name)
    room_id = f"cnk-{secrets.token_urlsafe(6).lower().replace('_', '-')}"
    pool = getattr(request.app.state, "pool", None)
    if pool is not None:
        try:
            await pool.execute(
                """
                INSERT INTO rtc_call_rooms (id, profile_slug, title, host_name, call_mode)
                VALUES ($1, $2, $3, $4, $5)
                """,
                room_id,
                payload.profile_slug.lower() if payload.profile_slug else None,
                payload.title.strip(),
                payload.host_name.strip(),
                payload.call_mode,
            )
        except Exception as exc:  # noqa: BLE001
            logger.debug("rtc room db record skipped: %s", exc)

    base = str(request.base_url).rstrip("/")
    return {
        "room_id": room_id,
        "title": payload.title.strip(),
        "host_name": payload.host_name.strip(),
        "call_mode": payload.call_mode,
        "join_url": f"{base}/#/feed?call={room_id}",
        "active_peers": 0,
    }


@router.get("/api/v1/rtc/rooms/{room_id}")
async def get_rtc_room(room_id: str, request: Request) -> dict[str, Any]:
    clean_id = room_id.strip().lower()[:60]
    pool = getattr(request.app.state, "pool", None)
    room_data: dict[str, Any] | None = None
    if pool is not None:
        try:
            row = await pool.fetchrow("SELECT * FROM rtc_call_rooms WHERE id = $1", clean_id)
            if row:
                room_data = {
                    **dict(row),
                    "created_at": row["created_at"].isoformat() if hasattr(row.get("created_at"), "isoformat") else None,
                }
        except Exception as exc:  # noqa: BLE001
            logger.debug("rtc room fetch skipped: %s", exc)

    peers = _ROOM_PEERS.get(clean_id, {})
    if room_data is None and not peers:
        raise HTTPException(status_code=404, detail="Call room not found or ended.")
    return {
        **(room_data or {"id": clean_id, "title": "Chanikya Live Video Call", "call_mode": "video"}),
        "active_peers": len(peers),
    }


@router.websocket("/ws/rtc/{room_id}")
async def rtc_signaling_ws(websocket: WebSocket, room_id: str) -> None:
    """Lightweight WebRTC offer/answer/ICE & live call-chat relay."""
    clean_id = room_id.strip().lower()[:60]
    await websocket.accept()
    peer_id = secrets.token_hex(6)
    peers = _ROOM_PEERS.setdefault(clean_id, {})
    existing_ids = list(peers.keys())
    peers[peer_id] = websocket

    try:
        await websocket.send_text(json.dumps({"type": "welcome", "peer_id": peer_id, "peers": existing_ids}))
        for other_id, other_ws in list(peers.items()):
            if other_id != peer_id:
                await other_ws.send_text(json.dumps({"type": "peer_joined", "peer_id": peer_id}))

        while True:
            raw = await websocket.receive_text()
            if len(raw) > 65536:
                continue
            try:
                msg = json.loads(raw)
            except ValueError:
                continue
            msg["from"] = peer_id
            target = msg.get("to")
            out = json.dumps(msg)
            if target and target in peers and target != peer_id:
                await peers[target].send_text(out)
            else:
                for other_id, other_ws in list(peers.items()):
                    if other_id != peer_id:
                        await other_ws.send_text(out)
    except WebSocketDisconnect:
        pass
    finally:
        peers.pop(peer_id, None)
        if not peers:
            _ROOM_PEERS.pop(clean_id, None)
        else:
            notice = json.dumps({"type": "peer_left", "peer_id": peer_id})
            for other_ws in list(peers.values()):
                try:
                    await other_ws.send_text(notice)
                except Exception as exc:  # noqa: BLE001
                    logger.debug("rtc peer_left send failed: %s", exc)
