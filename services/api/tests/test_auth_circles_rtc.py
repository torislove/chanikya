"""Tests for OTP Sign-In, Visual Interests, Chanikya Circles, Business Stories, Video Reels & WebRTC Calls."""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from api.listing_owner import OWNER_COOKIE, new_owner_token, owner_digest
from api.main import create_app
from api.routes_verify import make_verification_token
from fakes import AllowAllLimiter, FakeBridge, FakeRedis, FakeRepository
from fastapi.testclient import TestClient


class FakeSocialV5Pool:
    """In-memory stub covering chanikya_accounts, circles, stories, rtc_call_rooms, and video posts."""

    def __init__(self) -> None:
        self.owner_token = new_owner_token()
        self.owner_digest = owner_digest(self.owner_token)
        self.site_id = "11111111-1111-1111-1111-111111111111"
        self.sites: dict[str, dict[str, Any]] = {
            "guntur-cnc-works": {
                "id": self.site_id,
                "slug": "guntur-cnc-works",
                "trade_name": "Guntur Precision CNC Works",
                "category": "CNC Machining",
                "city": "Guntur",
                "country": "IN",
                "entity_archetype": "business",
                "logo_url": None,
                "phone": "+919848011223",
                "whatsapp": "+919848011223",
                "email": "sales@gunturcnc.example",
                "phone_verified": True,
                "email_verified": True,
                "verification_level": "registry_verified",
                "publishing_owner_digest": self.owner_digest,
                "genuineness_accepted": True,
            }
        }
        self.accounts: dict[str, dict[str, Any]] = {}
        self.circles: dict[str, dict[str, Any]] = {}
        self.circle_members: dict[str, list[dict[str, Any]]] = {}
        self.stories: list[dict[str, Any]] = []
        self.posts: list[dict[str, Any]] = []
        self.rtc_rooms: dict[str, dict[str, Any]] = {}
        self.cat_subs: set[tuple[str, str, str]] = set()
        self.showcases: dict[str, dict[str, Any]] = {
            "indie-demo": {"id": str(uuid.uuid4()), "handle": "indie-demo", "upvotes": 5}
        }
        self.inquiries: dict[str, dict[str, Any]] = {
            "99999999-9999-9999-9999-999999999999": {
                "id": "99999999-9999-9999-9999-999999999999",
                "profile_id": self.site_id,
                "status": "new",
            }
        }

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "FROM business_profiles" in sql:
            return list(self.sites.values())
        if "FROM chanikya_circles c" in sql:
            sub = args[0]
            return [c for c in self.circles.values() if c["subscriber_id"] == sub]
        if "FROM circle_members cm" in sql:
            cid = str(args[0])
            return self.circle_members.get(cid, [])
        if "FROM business_stories s" in sql:
            return self.stories
        return []

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any] | None:
        now = datetime.now(UTC)
        if "INSERT INTO chanikya_accounts" in sql:
            display_name, role_type, channel, target, interests_json = args
            for acc in self.accounts.values():
                if acc["contact_target"] == target:
                    acc.update(
                        display_name=display_name,
                        role_type=role_type,
                        interests=json.loads(interests_json) or acc["interests"],
                        last_seen_at=now,
                    )
                    return acc
            aid = str(uuid.uuid4())
            acc = {
                "id": aid,
                "display_name": display_name,
                "role_type": role_type,
                "channel": channel,
                "contact_target": target,
                "interests": json.loads(interests_json),
                "created_at": now,
                "last_seen_at": now,
            }
            self.accounts[aid] = acc
            return acc
        if "FROM chanikya_accounts WHERE id =" in sql:
            return self.accounts.get(str(args[0]))
        if "FROM business_profiles" in sql and "slug =" in sql:
            slug = str(args[0]).lower()
            site = self.sites.get(slug)
            if site and "publishing_owner_digest =" in sql and len(args) > 1:
                return site if site.get("publishing_owner_digest") == args[1] else None
            return site
        if "SELECT id, name FROM chanikya_circles" in sql:
            cid, sub = str(args[0]), args[1]
            c = self.circles.get(cid)
            return c if c and c["subscriber_id"] == sub else None
        if "SELECT id, slug, trade_name FROM business_profiles" in sql:
            return self.sites.get(str(args[0]).lower())
        if "INSERT INTO chanikya_circles" in sql:
            sub, name, kind, desc = args
            for existing in self.circles.values():
                if existing["subscriber_id"] == sub and existing["name"] == name:
                    existing.update(circle_kind=kind, description=desc or existing["description"])
                    return existing
            cid = str(uuid.uuid4())
            row = {
                "id": cid,
                "subscriber_id": sub,
                "name": name,
                "circle_kind": kind,
                "description": desc,
                "created_at": now,
            }
            self.circles[cid] = row
            return row
        if "INSERT INTO business_stories" in sql:
            pid, kind, headline, caption, media_url, video_url, cta_route = args
            site = next(s for s in self.sites.values() if s["id"] == pid)
            row = {
                "id": str(uuid.uuid4()),
                "profile_id": pid,
                "story_kind": kind,
                "headline": headline,
                "caption": caption,
                "media_url": media_url,
                "video_url": video_url,
                "cta_route": cta_route,
                "profile_slug": site["slug"],
                "trade_name": site["trade_name"],
                "city": site["city"],
                "country": site["country"],
                "category": site["category"],
                "logo_url": site["logo_url"],
                "whatsapp": site["whatsapp"],
                "phone_verified": True,
                "expires_at": now + timedelta(days=1),
                "created_at": now,
            }
            self.stories.insert(0, row)
            return row
        if "INSERT INTO business_posts" in sql:
            row = {
                "id": str(uuid.uuid4()),
                "profile_id": args[0],
                "post_type": args[1],
                "title": args[2],
                "body": args[3],
                "city": args[4],
                "country": args[5],
                "tags": args[6],
                "price_hint": args[7],
                "moq_hint": args[8],
                "photo_url": args[9],
                "media_urls": json.loads(args[10]),
                "video_url": args[11],
                "promo_badge": args[12],
                "category_name": args[13],
                "linked_item_id": args[14],
                "created_at": now,
            }
            self.posts.insert(0, row)
            return row
        if "SELECT * FROM rtc_call_rooms WHERE id =" in sql:
            return self.rtc_rooms.get(str(args[0]))
        if "UPDATE showcase_profiles SET upvotes = upvotes + 1" in sql:
            sc = self.showcases.get(str(args[0]))
            if sc:
                sc["upvotes"] += 1
            return sc
        if "UPDATE store_inquiries" in sql and "SET status =" in sql:
            inq = self.inquiries.get(str(args[0]))
            if inq and inq["profile_id"] == args[1]:
                inq["status"] = args[2]
                return inq
            return None
        return None

    async def execute(self, sql: str, *args: Any) -> str:
        if "UPDATE chanikya_accounts SET interests" in sql:
            aid, interests_json = str(args[0]), args[1]
            if aid in self.accounts:
                self.accounts[aid]["interests"] = json.loads(interests_json)
        elif "INSERT INTO sabha_category_subscriptions" in sql:
            self.cat_subs.add((args[0], args[1], args[2]))
        elif "INSERT INTO circle_members" in sql:
            cid, pid, note = str(args[0]), args[1], args[2]
            site = next(s for s in self.sites.values() if s["id"] == pid)
            members = self.circle_members.setdefault(cid, [])
            members[:] = [m for m in members if m["slug"] != site["slug"]]
            members.append({**site, "note": note, "added_at": datetime.now(UTC)})
        elif "DELETE FROM circle_members" in sql:
            cid, sub, slug = str(args[0]), args[1], args[2]
            c = self.circles.get(cid)
            if c and c["subscriber_id"] == sub:
                self.circle_members[cid] = [m for m in self.circle_members.get(cid, []) if m["slug"] != slug]
        elif "INSERT INTO rtc_call_rooms" in sql:
            rid, pslug, title, host_name, call_mode = args
            self.rtc_rooms[rid] = {
                "id": rid,
                "profile_slug": pslug,
                "title": title,
                "host_name": host_name,
                "call_mode": call_mode,
                "created_at": datetime.now(UTC),
            }
        return "OK"


def _client() -> tuple[TestClient, FakeSocialV5Pool]:
    pool = FakeSocialV5Pool()
    client = TestClient(
        create_app(
            repository=FakeRepository(),
            redis=FakeRedis(),
            ratelimiter=AllowAllLimiter(),
            bridge=FakeBridge(),
            pool=pool,
        )
    )
    return client, pool


def test_otp_account_signin_interests_and_logout() -> None:
    c, _ = _client()
    phone = "+919848011223"
    token = make_verification_token("phone", phone)

    bad = c.post(
        "/api/v1/auth/otp-login",
        json={
            "channel": "phone",
            "target": phone,
            "country": "IN",
            "verification_token": "wrong-token-value",
            "display_name": "Ramesh CNC",
        },
    )
    assert bad.status_code == 401

    login = c.post(
        "/api/v1/auth/otp-login",
        json={
            "channel": "phone",
            "target": phone,
            "country": "IN",
            "verification_token": token,
            "display_name": "Ramesh CNC",
            "role_type": "business",
            "interests": ["CNC Machining", "Packaging"],
        },
    )
    assert login.status_code == 200
    body = login.json()
    assert body["signed_in"] is True
    assert body["account"]["display_name"] == "Ramesh CNC"
    assert len(body["linked_businesses"]) == 1

    me = c.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["signed_in"] is True

    # Signed-in OTP owner unlocks publishing & story posting without separate browser cookie
    pubs = c.get("/api/v1/feed/publishing-profiles")
    assert pubs.status_code == 200
    assert pubs.json()["sites"][0]["slug"] == "guntur-cnc-works"
    otp_story = c.post(
        "/api/v1/stories",
        json={"profile_slug": "guntur-cnc-works", "story_kind": "promo", "headline": "Signed-in OTP Story"},
    )
    assert otp_story.status_code == 201

    upd = c.put(
        "/api/v1/auth/interests",
        json={"interests": ["CNC Machining", "Solar"], "subscriber_id": "sub-ramesh"},
    )
    assert upd.status_code == 200
    assert upd.json()["interests"] == ["CNC Machining", "Solar"]

    out = c.post("/api/v1/auth/logout")
    assert out.status_code == 200
    assert c.get("/api/v1/auth/me").json()["signed_in"] is False


def test_chanikya_circles_members_and_stories_and_video_posts() -> None:
    c, pool = _client()
    sub = "sub-circle-tester"

    # 1. Create Circle & Add / Remove Business Member
    created = c.post(
        "/api/v1/circles",
        json={"subscriber_id": sub, "name": "Top Suppliers", "circle_kind": "suppliers", "description": "Trusted OEMs"},
    )
    assert created.status_code == 201
    cid = created.json()["circle"]["id"]

    added = c.post(
        f"/api/v1/circles/{cid}/members",
        json={"subscriber_id": sub, "profile_slug": "guntur-cnc-works", "note": "5-axis CNC supplier"},
    )
    assert added.status_code == 201
    assert added.json()["profile_slug"] == "guntur-cnc-works"

    listed = c.get("/api/v1/circles", params={"subscriber_id": sub})
    assert listed.status_code == 200
    assert listed.json()["circles"][0]["member_count"] == 1

    removed = c.delete(f"/api/v1/circles/{cid}/members/guntur-cnc-works", params={"subscriber_id": sub})
    assert removed.status_code == 200
    assert removed.json()["removed"] is True

    # 2. Stories & Video Reels require listing owner
    no_cookie_story = c.post(
        "/api/v1/stories",
        json={"profile_slug": "guntur-cnc-works", "story_kind": "promo", "headline": "CNC Bulk Deal"},
    )
    assert no_cookie_story.status_code == 401

    c.cookies.set(OWNER_COOKIE, pool.owner_token)
    story = c.post(
        "/api/v1/stories",
        json={"profile_slug": "guntur-cnc-works", "story_kind": "video", "headline": "Live CNC Lathe Demo"},
    )
    assert story.status_code == 201
    assert len(c.get("/api/v1/stories").json()["stories"]) == 1

    bad_vid = c.post(
        "/api/v1/feed/upload-video",
        data={"profile_slug": "guntur-cnc-works"},
        files={"file": ("notes.txt", b"not a video", "text/plain")},
    )
    assert bad_vid.status_code == 422

    ok_vid = c.post(
        "/api/v1/feed/upload-video",
        data={"profile_slug": "guntur-cnc-works"},
        files={"file": ("demo.mp4", b"\x00\x00\x00\x18ftypmp42", "video/mp4")},
    )
    assert ok_vid.status_code == 201
    video_url = ok_vid.json()["video_url"]

    post = c.post(
        "/api/v1/feed",
        json={
            "profile_slug": "guntur-cnc-works",
            "post_type": "b2b_trade",
            "title": "SS316 Precision Bushings Batch",
            "body": "Fresh machining run ready with full micron inspection report and video demo.",
            "video_url": video_url,
            "media_urls": ["/media/sabha/p1.webp", "/media/sabha/p2.webp"],
            "promo_badge": "Factory Direct",
            "genuineness_confirmed": True,
        },
    )
    assert post.status_code == 201
    assert post.json()["post"]["video_url"] == video_url
    assert post.json()["post"]["promo_badge"] == "Factory Direct"


def test_webrtc_room_creation_and_signaling_relay() -> None:
    c, _ = _client()
    room_res = c.post(
        "/api/v1/rtc/rooms",
        json={
            "title": "Guntur CNC Live Product Walkthrough",
            "host_name": "Ramesh",
            "profile_slug": "guntur-cnc-works",
            "call_mode": "video",
        },
    )
    assert room_res.status_code == 201
    room_id = room_res.json()["room_id"]

    meta = c.get(f"/api/v1/rtc/rooms/{room_id}")
    assert meta.status_code == 200
    assert meta.json()["active_peers"] == 0

    with c.websocket_connect(f"/ws/rtc/{room_id}") as ws1:
        w1 = json.loads(ws1.receive_text())
        assert w1["type"] == "welcome"
        with c.websocket_connect(f"/ws/rtc/{room_id}") as ws2:
            w2 = json.loads(ws2.receive_text())
            assert w2["type"] == "welcome"
            assert w1["peer_id"] in w2["peers"]

            joined = json.loads(ws1.receive_text())
            assert joined["type"] == "peer_joined"
            assert joined["peer_id"] == w2["peer_id"]

            ws1.send_text(json.dumps({"type": "chat", "sender": "Ramesh", "text": "Sharing CNC screen now"}))
            relayed = json.loads(ws2.receive_text())
            assert relayed["type"] == "chat"
            assert relayed["from"] == w1["peer_id"]
            assert relayed["text"] == "Sharing CNC screen now"

        left = json.loads(ws1.receive_text())
        assert left["type"] == "peer_left"
        assert left["peer_id"] == w2["peer_id"]


def test_indie_showcase_upvote_and_inquiry_crm() -> None:
    c, pool = _client()

    up = c.post("/showcase/indie-demo/upvote")
    assert up.status_code == 200
    assert up.json()["upvotes"] == 6

    inq_id = "99999999-9999-9999-9999-999999999999"
    unauth = c.patch(f"/api/v1/sites/guntur-cnc-works/inquiries/{inq_id}", json={"status": "quoted"})
    assert unauth.status_code == 401

    c.cookies.set(OWNER_COOKIE, pool.owner_token)
    upd = c.patch(f"/api/v1/sites/guntur-cnc-works/inquiries/{inq_id}", json={"status": "won"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "won"
