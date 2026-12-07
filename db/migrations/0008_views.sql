-- 0008: indexes and the read view used by Phase 1 smoke queries.

CREATE INDEX businesses_location_gix ON businesses USING GIST (location);
CREATE INDEX businesses_country_city_category_idx
    ON businesses (country, city, category_id) WHERE is_active;
CREATE INDEX businesses_freshness_idx ON businesses (freshness_at DESC) WHERE is_active;
CREATE INDEX businesses_phone_idx ON businesses (phone_e164) WHERE phone_e164 IS NOT NULL;
CREATE INDEX businesses_domain_idx ON businesses (domain_root) WHERE domain_root IS NOT NULL;
CREATE INDEX businesses_canonical_idx ON businesses (canonical_id) WHERE canonical_id IS NOT NULL;

CREATE INDEX seeded_records_business_idx ON seeded_records (business_id);
CREATE INDEX seeded_records_source_idx ON seeded_records (source, fetched_at DESC);

CREATE INDEX business_contacts_business_idx ON business_contacts (business_id);
CREATE INDEX registry_refs_business_idx ON registry_refs (business_id, checked_at DESC);

-- One card per reachable business: best contact, best registry reference, freshness age.
CREATE OR REPLACE VIEW business_cards AS
SELECT
    b.id,
    b.kind,
    b.name,
    b.name_local,
    b.category_id,
    b.country,
    b.metro,
    b.city,
    b.suburb,
    b.postcode,
    b.verification_level,
    ST_Y(b.location::geometry) AS lat,
    ST_X(b.location::geometry) AS lon,
    c.type                  AS primary_contact_type,
    c.value                 AS primary_contact,
    c.trust                 AS primary_contact_trust,
    c.last_verified_at      AS contact_verified_at,
    r.authority             AS registry_authority,
    r.identifier            AS registry_identifier,
    r.status                AS registry_status,
    r.checked_at            AS registry_checked_at,
    b.freshness_at,
    round(EXTRACT(EPOCH FROM (now() - b.freshness_at)) / 86400.0, 1) AS freshness_days
FROM businesses b
LEFT JOIN LATERAL (
    SELECT *
    FROM business_contacts bc
    WHERE bc.business_id = b.id
    ORDER BY bc.is_primary DESC, bc.trust ASC, bc.last_verified_at DESC NULLS LAST
    LIMIT 1
) c ON true
LEFT JOIN LATERAL (
    SELECT *
    FROM registry_refs rr
    WHERE rr.business_id = b.id AND rr.status <> 'not_found'
    ORDER BY rr.checked_at DESC NULLS LAST
    LIMIT 1
) r ON true
WHERE b.is_active AND b.canonical_id IS NULL;
