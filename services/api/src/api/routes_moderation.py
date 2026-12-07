"""Moderation of uploaded proof media.

Without a reviewer nothing would ever become public, so approval exists — but it
requires a server-side token. There is no self-approval path in the API.
"""

from __future__ import annotations

import hmac
import os

from fastapi import APIRouter, HTTPException, Request

router = APIRouter(tags=["moderation"])

REVIEWER_TOKEN = os.environ.get("CHANIKYA_REVIEWER_TOKEN")


def _require_reviewer(request: Request) -> None:
    supplied = request.headers.get("x-chanikya-reviewer") or ""
    if not REVIEWER_TOKEN:
        raise HTTPException(
            status_code=403,
            detail="review is disabled: set CHANIKYA_REVIEWER_TOKEN on the server to enable it",
        )
    if not hmac.compare_digest(supplied, REVIEWER_TOKEN):
        raise HTTPException(status_code=403, detail="reviewer token is not valid")


@router.post("/media/{media_id}/approve")
async def approve(media_id: str, request: Request) -> dict[str, str]:
    _require_reviewer(request)
    state = await request.app.state.pool.fetchval(
        """
        UPDATE showcase_media SET state = 'approved'
        WHERE id = $1 AND state = 'pending'
        RETURNING state
        """,
        media_id,
    )
    if state is None:
        raise HTTPException(status_code=404, detail="no pending upload with that id")
    return {"state": state}


@router.post("/media/{media_id}/reject")
async def reject(media_id: str, request: Request) -> dict[str, str]:
    _require_reviewer(request)
    state = await request.app.state.pool.fetchval(
        """
        UPDATE showcase_media SET state = 'rejected'
        WHERE id = $1 AND state <> 'rejected'
        RETURNING state
        """,
        media_id,
    )
    if state is None:
        raise HTTPException(status_code=404, detail="no upload with that id")
    return {"state": state}
