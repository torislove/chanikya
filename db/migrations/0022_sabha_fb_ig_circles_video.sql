-- Migration 0022: Chanikya Sabha 2.0 (Facebook + Instagram Business Social,
-- Seamless OTP Account Sign-In, Visual Icon Interests, Business Stories,
-- Video Reels & Multi-Photo Posts, Chanikya Circles & WebRTC Video Call Rooms).

CREATE TABLE IF NOT EXISTS chanikya_accounts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name   TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 120),
    role_type      TEXT NOT NULL DEFAULT 'business' CHECK (role_type IN ('buyer', 'business', 'professional')),
    channel        TEXT NOT NULL CHECK (channel IN ('phone', 'email')),
    contact_target TEXT NOT NULL UNIQUE,
    interests      JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chanikya_accounts_target
    ON chanikya_accounts (channel, lower(contact_target));

CREATE TABLE IF NOT EXISTS chanikya_circles (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_id TEXT NOT NULL,
    name          TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
    circle_kind   TEXT NOT NULL DEFAULT 'custom'
        CHECK (circle_kind IN ('suppliers', 'buyers', 'peers', 'advisors', 'custom')),
    description   TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (subscriber_id, name)
);

CREATE INDEX IF NOT EXISTS idx_chanikya_circles_sub
    ON chanikya_circles (subscriber_id, created_at ASC);

CREATE TABLE IF NOT EXISTS circle_members (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    circle_id  UUID NOT NULL REFERENCES chanikya_circles(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    note       TEXT,
    added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (circle_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_circle_members_circle
    ON circle_members (circle_id, added_at DESC);

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS video_url        TEXT,
    ADD COLUMN IF NOT EXISTS media_urls       JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS promo_badge      TEXT,
    ADD COLUMN IF NOT EXISTS promo_expires_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS business_stories (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id    UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    story_kind    TEXT NOT NULL DEFAULT 'promo' CHECK (story_kind IN ('promo', 'product', 'video', 'update')),
    headline      TEXT NOT NULL CHECK (char_length(btrim(headline)) BETWEEN 2 AND 120),
    caption       TEXT,
    media_url     TEXT,
    video_url     TEXT,
    cta_route     TEXT,
    expires_at    TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_stories_active
    ON business_stories (expires_at DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS rtc_call_rooms (
    id            TEXT PRIMARY KEY,
    profile_slug  TEXT REFERENCES business_profiles(slug) ON DELETE SET NULL,
    title         TEXT NOT NULL,
    host_name     TEXT NOT NULL,
    call_mode     TEXT NOT NULL DEFAULT 'video' CHECK (call_mode IN ('video', 'audio', 'screen')),
    is_active     BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed Instagram-style Business Stories for flagship Chanikya businesses (idempotent)
INSERT INTO business_stories (profile_id, story_kind, headline, caption, cta_route)
SELECT bp.id, 'promo', 'Free Sunday Smile Scan in Guntur', 'Visit Brodipet clinic this Sunday 10 AM – 1:30 PM · Checkup INR 499.', '/b/amaravati-dental-guntur'
FROM business_profiles bp
WHERE bp.slug = 'amaravati-dental-guntur'
  AND NOT EXISTS (SELECT 1 FROM business_stories s WHERE s.profile_id = bp.id);

INSERT INTO business_stories (profile_id, story_kind, headline, caption, cta_route)
SELECT bp.id, 'product', 'Teja S17 Bulk Export Lot Ready', '120 MT lab-tested Guntur chillies ready for container dispatch.', '/b/guntur-spice-exports'
FROM business_profiles bp
WHERE bp.slug = 'guntur-spice-exports'
  AND NOT EXISTS (SELECT 1 FROM business_stories s WHERE s.profile_id = bp.id);

INSERT INTO business_stories (profile_id, story_kind, headline, caption, cta_route)
SELECT bp.id, 'video', '5-Axis CNC Precision Demo Bay', 'Watch live stainless 316 & aerospace aluminum tolerances · Bhosari MIDC.', '/b/deccan-precision-cnc'
FROM business_profiles bp
WHERE bp.slug = 'deccan-precision-cnc'
  AND NOT EXISTS (SELECT 1 FROM business_stories s WHERE s.profile_id = bp.id);

INSERT INTO business_stories (profile_id, story_kind, headline, caption, cta_route)
SELECT bp.id, 'promo', 'GST Audit & Cross-Border Retainers', '1-on-1 video advisory & startup compliance desks open this week.', '/b/arjun-mehta-ca'
FROM business_profiles bp
WHERE bp.slug = 'arjun-mehta-ca'
  AND NOT EXISTS (SELECT 1 FROM business_stories s WHERE s.profile_id = bp.id);

-- Enrich top posts with promotion badges so Promotions & Stories feel rich immediately
UPDATE business_posts
SET promo_badge = 'SUNDAY SPECIAL · INR 499'
WHERE title ILIKE '%Smile Scan%' AND promo_badge IS NULL;

UPDATE business_posts
SET promo_badge = 'B2B EXPORT DISPATCH'
WHERE title ILIKE '%Container%' AND promo_badge IS NULL;
