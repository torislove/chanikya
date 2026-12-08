-- Migration 0027: Google Sign-In, Free Membership 24h SLA Gate,
-- and Enhanced Chanikya Varta Newsroom (Cover + 5 Photos, SEO Meta Tags & 30-Day Expiry).

ALTER TABLE chanikya_accounts
    DROP CONSTRAINT IF EXISTS chanikya_accounts_channel_check;

ALTER TABLE chanikya_accounts
    ADD CONSTRAINT chanikya_accounts_channel_check
    CHECK (channel IN ('phone', 'email', 'google'));

ALTER TABLE chanikya_accounts
    ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE,
    ADD COLUMN IF NOT EXISTS email TEXT,
    ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE INDEX IF NOT EXISTS idx_chanikya_accounts_email
    ON chanikya_accounts (lower(email))
    WHERE email IS NOT NULL;

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS sabha_membership_status TEXT NOT NULL DEFAULT 'approved'
        CHECK (sabha_membership_status IN ('pending', 'approved', 'rejected')),
    ADD COLUMN IF NOT EXISTS membership_applied_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS membership_decided_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS membership_review_note TEXT,
    ADD COLUMN IF NOT EXISTS claimed_from_business_id UUID REFERENCES businesses(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_membership_sla
    ON business_profiles (sabha_membership_status, membership_applied_at);

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS subtitle TEXT,
    ADD COLUMN IF NOT EXISTS summary_bullets JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
    ADD COLUMN IF NOT EXISTS author_name TEXT,
    ADD COLUMN IF NOT EXISTS reading_time_min INTEGER NOT NULL DEFAULT 2,
    ADD COLUMN IF NOT EXISTS cta_label TEXT,
    ADD COLUMN IF NOT EXISTS article_slug TEXT,
    ADD COLUMN IF NOT EXISTS seo_title TEXT,
    ADD COLUMN IF NOT EXISTS seo_description TEXT,
    ADD COLUMN IF NOT EXISTS seo_keywords TEXT[] NOT NULL DEFAULT '{}'::text[],
    ADD COLUMN IF NOT EXISTS og_image_url TEXT,
    ADD COLUMN IF NOT EXISTS canonical_url TEXT,
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS renewed_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_varta_expires_at
    ON business_posts (post_type, expires_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_varta_article_slug
    ON business_posts (article_slug)
    WHERE article_slug IS NOT NULL;
