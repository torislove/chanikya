-- 0032: Rs 200 Startup Pitches, Angel Investor / VC Hub, Storefront Retention Analytics & Admin Local LLM Audits.

ALTER TABLE chanikya_accounts
    DROP CONSTRAINT IF EXISTS chanikya_accounts_role_type_check;

ALTER TABLE chanikya_accounts
    ADD CONSTRAINT chanikya_accounts_role_type_check
    CHECK (role_type IN ('buyer', 'business', 'professional', 'startup', 'investor'));

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS views_count     INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS call_clicks     INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS whatsapp_clicks INTEGER NOT NULL DEFAULT 0;

ALTER TABLE showcase_profiles
    ADD COLUMN IF NOT EXISTS startup_stage        TEXT DEFAULT 'mvp',
    ADD COLUMN IF NOT EXISTS raising_amount_label TEXT,
    ADD COLUMN IF NOT EXISTS traction_summary     TEXT,
    ADD COLUMN IF NOT EXISTS problem_statement    TEXT,
    ADD COLUMN IF NOT EXISTS pitch_deck_url       TEXT,
    ADD COLUMN IF NOT EXISTS demo_video_url       TEXT,
    ADD COLUMN IF NOT EXISTS umbrella_id          TEXT,
    ADD COLUMN IF NOT EXISTS is_pitch_paid        BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS pitch_order_id       UUID,
    ADD COLUMN IF NOT EXISTS pitch_expires_at     TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS startup_pitch_orders (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    handle            TEXT,
    startup_name      TEXT NOT NULL CHECK (char_length(startup_name) >= 2 AND char_length(startup_name) <= 140),
    amount_paise      INTEGER NOT NULL DEFAULT 20000 CHECK (amount_paise >= 20000),
    currency          CHAR(3) NOT NULL DEFAULT 'INR',
    payment_channel   TEXT NOT NULL DEFAULT 'upi_qr'
                      CHECK (payment_channel IN ('upi_qr', 'razorpay', 'stripe', 'card', 'sandbox_upi')),
    payment_reference TEXT NOT NULL,
    payment_status    TEXT NOT NULL DEFAULT 'paid'
                      CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_startup_pitch_orders_handle ON startup_pitch_orders (handle, created_at DESC);

CREATE TABLE IF NOT EXISTS angel_investors (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id           UUID REFERENCES chanikya_accounts(id) ON DELETE SET NULL,
    slug                 TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,60}$'),
    investor_name        TEXT NOT NULL CHECK (char_length(investor_name) >= 2 AND char_length(investor_name) <= 120),
    investor_type        TEXT NOT NULL DEFAULT 'angel'
                         CHECK (investor_type IN ('angel', 'syndicate', 'vc_fund', 'incubator', 'family_office')),
    firm_or_fund         TEXT,
    city                 TEXT NOT NULL,
    country              CHAR(2) NOT NULL DEFAULT 'IN',
    ticket_min_inr       INTEGER NOT NULL DEFAULT 200000,
    ticket_max_inr       INTEGER NOT NULL DEFAULT 5000000,
    preferred_sectors    TEXT[] NOT NULL DEFAULT '{}',
    preferred_stages     TEXT[] NOT NULL DEFAULT '{}',
    thesis_summary       TEXT NOT NULL CHECK (char_length(thesis_summary) >= 10 AND char_length(thesis_summary) <= 2000),
    linkedin_or_fund_url TEXT,
    contact_email        TEXT,
    contact_whatsapp     TEXT,
    verification_status  TEXT NOT NULL DEFAULT 'pending'
                         CHECK (verification_status IN ('pending', 'verified', 'needs_update')),
    ai_audit_summary     JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active            BOOLEAN NOT NULL DEFAULT true,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_angel_investors_country ON angel_investors (country, verification_status, created_at DESC);

INSERT INTO angel_investors (
    slug, investor_name, investor_type, firm_or_fund, city, country,
    ticket_min_inr, ticket_max_inr, preferred_sectors, preferred_stages,
    thesis_summary, linkedin_or_fund_url, verification_status
) VALUES
    (
        'deccan-seed-angels',
        'Deccan Seed Angels',
        'syndicate',
        'Deccan Operators Syndicate',
        'Hyderabad',
        'IN',
        500000,
        5000000,
        ARRAY['saas', 'manufacturing', 'agritech', 'healthcare'],
        ARRAY['idea', 'mvp', 'revenue'],
        'Backing profitable MSME tech, B2B commerce, clinical SaaS, and industrial automation startups across Andhra Pradesh, Telangana & South India.',
        'https://chanikya.co.in/investors/deccan-seed-angels',
        'verified'
    ),
    (
        'bharat-builders-fund',
        'Bharat Builders Micro-VC',
        'vc_fund',
        'Bharat Builders Capital',
        'Bengaluru',
        'IN',
        1000000,
        25000000,
        ARRAY['fintech', 'logistics', 'hardware', 'd2c'],
        ARRAY['mvp', 'revenue', 'seed'],
        'Pre-seed & seed operator checks for India-first manufacturing software, supply chain, and regional consumer brands.',
        'https://chanikya.co.in/investors/bharat-builders-fund',
        'verified'
    )
ON CONFLICT (slug) DO NOTHING;
