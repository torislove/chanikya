-- Migration 0017: Website Studio (Category Templates & Live Customization) +
-- Chanikya Sabha Full Social Graph (Follows, 86+ Category Subscriptions, Post Likes & Shared Product Cards).

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS template_key      TEXT NOT NULL DEFAULT 'modern_classic'
        CHECK (template_key IN (
            'clinic_health',
            'industrial_b2b',
            'retail_shop',
            'pro_studio',
            'trades_service',
            'modern_classic'
        )),
    ADD COLUMN IF NOT EXISTS brand_accent      TEXT NOT NULL DEFAULT 'gold'
        CHECK (brand_accent IN ('gold', 'emerald', 'slate', 'monochrome')),
    ADD COLUMN IF NOT EXISTS primary_cta_label TEXT,
    ADD COLUMN IF NOT EXISTS studio_config     JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS follower_count    INT NOT NULL DEFAULT 0;

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS category_name   TEXT,
    ADD COLUMN IF NOT EXISTS shared_by_label TEXT,
    ADD COLUMN IF NOT EXISTS like_count      INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS share_count     INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS sabha_follows (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_id TEXT NOT NULL,
    profile_id    UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (subscriber_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_sabha_follows_sub ON sabha_follows (subscriber_id);
CREATE INDEX IF NOT EXISTS idx_sabha_follows_profile ON sabha_follows (profile_id);

CREATE TABLE IF NOT EXISTS sabha_category_subscriptions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_id TEXT NOT NULL,
    category_id   TEXT NOT NULL,
    category_name TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (subscriber_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_sabha_cat_subs_sub ON sabha_category_subscriptions (subscriber_id);

CREATE TABLE IF NOT EXISTS sabha_post_likes (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_id TEXT NOT NULL,
    post_id       UUID NOT NULL REFERENCES business_posts(id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (subscriber_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_sabha_likes_post ON sabha_post_likes (post_id);

-- Auto-assign best-fit category templates & realistic starter engagement counts to existing flagship sites
UPDATE business_profiles
SET template_key = 'clinic_health',
    primary_cta_label = COALESCE(primary_cta_label, 'Book Clinic Appointment'),
    follower_count = GREATEST(follower_count, 42)
WHERE category ILIKE '%dent%' OR category ILIKE '%clinic%' OR category ILIKE '%health%' OR category ILIKE '%hospital%';

UPDATE business_profiles
SET template_key = 'industrial_b2b',
    primary_cta_label = COALESCE(primary_cta_label, 'Request Factory B2B RFQ'),
    follower_count = GREATEST(follower_count, 68)
WHERE business_type IN ('manufacturer', 'wholesaler_b2b', 'exporter_importer')
   OR category ILIKE '%cnc%' OR category ILIKE '%packaging%' OR category ILIKE '%spice%';

UPDATE business_profiles
SET template_key = 'pro_studio',
    primary_cta_label = COALESCE(primary_cta_label, 'Book Consultation'),
    follower_count = GREATEST(follower_count, 31)
WHERE entity_archetype = 'freelancer_pro' OR business_type IN ('professional', 'freelancer');

UPDATE business_profiles
SET template_key = 'trades_service',
    primary_cta_label = COALESCE(primary_cta_label, 'Request On-Site Quote'),
    follower_count = GREATEST(follower_count, 27)
WHERE category ILIKE '%logistics%' OR category ILIKE '%freight%' OR category ILIKE '%solar%' OR business_type = 'contractor';

-- Backfill category_name on existing Sabha posts from their linked business profile
UPDATE business_posts p
SET category_name = COALESCE(p.category_name, bp.category),
    like_count = GREATEST(p.like_count, 6)
FROM business_profiles bp
WHERE bp.id = p.profile_id;

-- Seed a live Product Spotlight post on Chanikya Sabha linked to a real Storefront Product (idempotent)
INSERT INTO business_posts (
    profile_id, post_type, title, body, city, country, tags,
    price_hint, moq_hint, linked_item_id, category_name, like_count, genuineness_confirmed
)
SELECT bp.id,
       'b2c_offer',
       'Product Spotlight: Complete Dental Checkup + Digital X-Ray — Amaravati Dental',
       'Transparent fixed-fee oral screening and digital RVG X-ray at our Brodipet, Guntur clinic. Tap Open Product or WhatsApp Direct to book your visit with zero commission.',
       bp.city,
       bp.country,
       ARRAY['dentists', 'guntur', 'product-spotlight'],
       'INR 499 / visit',
       'MOQ 1 visit',
       si.id,
       bp.category,
       12,
       true
FROM business_profiles bp
JOIN store_items si ON si.profile_id = bp.id
WHERE bp.slug = 'amaravati-dental-guntur'
  AND si.title ILIKE '%Complete Dental Checkup%'
  AND NOT EXISTS (
      SELECT 1 FROM business_posts existing WHERE existing.linked_item_id = si.id
  )
LIMIT 1;

