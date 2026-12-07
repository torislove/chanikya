-- Establish publishing authority for new listings without changing existing public profiles.
ALTER TABLE business_profiles ADD COLUMN IF NOT EXISTS publishing_owner_digest TEXT;

CREATE INDEX IF NOT EXISTS idx_business_profiles_publishing_owner
    ON business_profiles (publishing_owner_digest)
    WHERE publishing_owner_digest IS NOT NULL;
