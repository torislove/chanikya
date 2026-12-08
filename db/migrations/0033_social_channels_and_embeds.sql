-- Chanikya v29: Admin Social Channels (LinkedIn, YouTube, Facebook, Instagram) & Varta/Sabha Embeds

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS source_platform TEXT,
    ADD COLUMN IF NOT EXISTS embed_url TEXT;

CREATE INDEX IF NOT EXISTS idx_business_posts_source_platform
    ON business_posts (source_platform)
    WHERE source_platform IS NOT NULL;

CREATE TABLE IF NOT EXISTS social_channels (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform            TEXT NOT NULL CHECK (platform IN ('youtube', 'linkedin', 'facebook', 'instagram', 'x')),
    channel_label       TEXT NOT NULL CHECK (char_length(channel_label) BETWEEN 2 AND 120),
    handle_or_url       TEXT NOT NULL,
    rss_feed_url        TEXT,
    default_country     CHAR(2) NOT NULL DEFAULT 'IN',
    default_city        TEXT NOT NULL DEFAULT 'Hyderabad',
    auto_publish_varta  BOOLEAN NOT NULL DEFAULT true,
    auto_publish_sabha  BOOLEAN NOT NULL DEFAULT true,
    is_active           BOOLEAN NOT NULL DEFAULT true,
    last_synced_at      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure an official verified system publisher profile exists for Admin Social -> Varta & Sabha broadcasts
INSERT INTO business_profiles (
    slug, trade_name, tagline, category, business_type, entity_archetype,
    country, city, state_region, address_line, about,
    verification_level, sabha_membership_status, genuineness_accepted, genuineness_statement
)
VALUES (
    'chanikya-official',
    'Chanikya Official Media',
    'Verified Trade Updates, Startup Videos & Community Briefings',
    'Business News & Media',
    'service_provider',
    'business',
    'IN',
    'Hyderabad',
    'Telangana',
    'Chanikya Newsroom & Sabha Desk, chanikya.co.in',
    'Official verified media channel publishing curated LinkedIn, YouTube, Instagram, and Facebook briefings directly into Varta and Sabha.',
    'registry_verified',
    'approved',
    true,
    'Official verified Chanikya publishing desk syndicating curated business briefings.'
)
ON CONFLICT (slug) DO NOTHING;
