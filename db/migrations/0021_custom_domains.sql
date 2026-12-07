-- Migration 0021: Custom Domains (Cloudflare for SaaS Hostnames + DNS Verification)
-- Lets any Chanikya Business Website connect www.theirbusiness.com with ₹0 hosting cost.

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS custom_domain                    TEXT UNIQUE,
    ADD COLUMN IF NOT EXISTS custom_domain_status             TEXT NOT NULL DEFAULT 'none'
        CHECK (custom_domain_status IN ('none', 'pending_dns', 'ssl_provisioning', 'active')),
    ADD COLUMN IF NOT EXISTS custom_domain_verification_token TEXT,
    ADD COLUMN IF NOT EXISTS custom_domain_cf_id              TEXT,
    ADD COLUMN IF NOT EXISTS custom_domain_connected_at       TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_business_profiles_custom_domain
    ON business_profiles (lower(custom_domain))
    WHERE custom_domain IS NOT NULL;
