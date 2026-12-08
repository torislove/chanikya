-- 0030: Executive Admin Workbench, Public Downloads Center, Contact Inquiries & Audit Trail.

CREATE TABLE IF NOT EXISTS download_assets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,70}$'),
    title           TEXT NOT NULL CHECK (char_length(title) >= 3 AND char_length(title) <= 140),
    platform        TEXT NOT NULL CHECK (platform IN ('windows', 'macos', 'linux', 'android', 'pwa', 'pdf_guide', 'press_kit', 'dataset')),
    version         TEXT NOT NULL DEFAULT '1.0.0',
    summary         TEXT NOT NULL DEFAULT '',
    file_url        TEXT,
    external_url    TEXT,
    file_size_label TEXT NOT NULL DEFAULT 'Web App',
    sha256_checksum TEXT,
    is_featured     BOOLEAN NOT NULL DEFAULT false,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    download_count  INTEGER NOT NULL DEFAULT 0,
    sort_order      INTEGER NOT NULL DEFAULT 10,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_download_assets_active ON download_assets (is_active, is_featured DESC, sort_order ASC);

CREATE TABLE IF NOT EXISTS contact_inquiries (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_code      TEXT NOT NULL UNIQUE,
    sender_name      TEXT NOT NULL CHECK (char_length(sender_name) >= 2 AND char_length(sender_name) <= 120),
    sender_email     TEXT,
    sender_phone     TEXT,
    subject_category TEXT NOT NULL DEFAULT 'general'
                     CHECK (subject_category IN ('general', 'verification_compliance', 'claim_business', 'varta_press', 'bug_feature', 'partnership')),
    city             TEXT,
    country          CHAR(2) NOT NULL DEFAULT 'IN',
    related_slug     TEXT,
    message          TEXT NOT NULL CHECK (char_length(message) >= 10 AND char_length(message) <= 3000),
    status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'archived')),
    admin_notes      TEXT,
    resolved_by      TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status ON contact_inquiries (status, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_email TEXT NOT NULL,
    action      TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id   TEXT,
    detail_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs (created_at DESC);

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS is_active   BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE chanikya_accounts
    ADD COLUMN IF NOT EXISTS is_active   BOOLEAN NOT NULL DEFAULT true;

INSERT INTO download_assets (
    slug, title, platform, version, summary, file_url, external_url, file_size_label, is_featured, sort_order
) VALUES
    (
        'chanikya-pwa-desktop-mobile',
        'Chanikya App (Windows, macOS, Android PWA)',
        'pwa',
        '2.5.0',
        'Install Chanikya directly to Chrome, Edge, Windows Start Menu, or Android Home Screen with offline Vault & fast trade search.',
        NULL,
        '/#/downloads?install=pwa',
        '1.2 MB Web App',
        true,
        1
    ),
    (
        'india-labour-shop-act-compliance-guide',
        'India Labour Licence, CLRA & Shop Act Onboarding Kit',
        'pdf_guide',
        '2026.1',
        'Complete reference checklist for Indian factories, contractors & shops: GSTIN, Udyam, CLRA Labour Licence, Municipal Shop & Establishment Act, FSSAI & IEC.',
        '/brand/chanikya-emblem.svg',
        '/#/add?country=IN',
        'Checklist & Form Guide',
        true,
        2
    ),
    (
        'chanikya-varta-journalist-press-kit',
        'Chanikya & Vārtā Official Brand & Press Kit',
        'press_kit',
        '2026.1',
        'Official vector gold emblems, editorial citation standards, Google News RSS links, and newsroom attribution guidelines for journalists.',
        '/brand/chanikya-emblem.svg',
        '/varta/rss.xml',
        'SVG + Media Specs',
        true,
        3
    ),
    (
        'verified-trade-directory-csv-export',
        'Chanikya Verified Directory Export (CSV / vCard)',
        'dataset',
        'Live',
        'Export direct business & professional owner contacts cleanly as CSV spreadsheets or phone-ready .vcf vCard contacts.',
        '/export/csv?q=verified&limit=50',
        '/export/vcf?q=verified&limit=50',
        'CSV / VCF Live Export',
        false,
        4
    )
ON CONFLICT (slug) DO NOTHING;
