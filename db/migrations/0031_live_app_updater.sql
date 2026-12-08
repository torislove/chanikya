-- 0031: Live Auto-Updater, Force-Update & Anytime Release Control across Android, iOS, Windows, Linux & PWA.

ALTER TABLE download_assets
    ADD COLUMN IF NOT EXISTS min_supported_version TEXT NOT NULL DEFAULT '1.0.0',
    ADD COLUMN IF NOT EXISTS force_update          BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS release_notes         TEXT,
    ADD COLUMN IF NOT EXISTS updater_signature     TEXT;

CREATE INDEX IF NOT EXISTS idx_download_assets_updates
    ON download_assets (platform, is_active, updated_at DESC);
