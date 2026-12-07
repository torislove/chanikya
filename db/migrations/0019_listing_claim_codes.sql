ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS claim_code_digest TEXT,
    ADD COLUMN IF NOT EXISTS claim_expires_at TIMESTAMPTZ;
