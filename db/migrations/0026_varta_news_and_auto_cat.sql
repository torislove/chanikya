-- Migration 0026: Chanikya Varta (Paid News & Event Articles at INR 199),
-- Admin Automated Legal Verification Metadata & Auto-Category Support.

CREATE TABLE IF NOT EXISTS varta_news_orders (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id        UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    post_id           UUID REFERENCES business_posts(id) ON DELETE SET NULL,
    article_kind      TEXT NOT NULL DEFAULT 'news'
                      CHECK (article_kind IN ('news', 'event', 'press_release', 'product_launch')),
    amount_paise      INT NOT NULL DEFAULT 19900 CHECK (amount_paise >= 19900),
    currency          CHAR(3) NOT NULL DEFAULT 'INR',
    payment_channel   TEXT NOT NULL DEFAULT 'upi_qr',
    payment_reference TEXT NOT NULL,
    payment_status    TEXT NOT NULL DEFAULT 'paid'
                      CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    event_date        TEXT,
    event_venue       TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at           TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_varta_orders_profile ON varta_news_orders (profile_id, created_at DESC);

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS is_varta_paid BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS varta_order_id UUID,
    ADD COLUMN IF NOT EXISTS article_kind TEXT,
    ADD COLUMN IF NOT EXISTS event_date TEXT,
    ADD COLUMN IF NOT EXISTS event_venue TEXT,
    ADD COLUMN IF NOT EXISTS external_url TEXT;

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS auto_verified_summary JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE showcase_profiles
    ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
