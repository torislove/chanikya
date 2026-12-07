-- 0009: trigram search support.
-- Meilisearch ranks in Phase 2, but Postgres must answer a name query even when
-- the search index is cold or the service is down.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX businesses_name_trgm
    ON businesses USING gin (name gin_trgm_ops);

CREATE INDEX business_contacts_value_trgm
    ON business_contacts USING gin (value gin_trgm_ops);
