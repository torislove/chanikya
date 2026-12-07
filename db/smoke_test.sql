-- Phase 1 database smoke test. Fails loudly rather than reporting a false pass.
-- Pure SQL: runnable through psql and through asyncpg (no psql meta-commands).
-- Every row is named with the __smoke prefix, so the checks are deterministic
-- whether the database is empty or already seeded. Everything rolls back.

BEGIN;

-- 1. Worldwide country: an ISO code outside the launch five is accepted.
INSERT INTO businesses (name, country, city, location)
VALUES ('__smoke_Berlin Box Co', 'DE', 'Berlin',
        ST_SetSRID(ST_MakePoint(13.4050, 52.5200), 4326)::geography);

-- 2. A malformed country is refused before it can be stored.
SAVEPOINT bad_country;
DO $$
BEGIN
    INSERT INTO businesses (name, country, location)
    VALUES ('__smoke_Nowhere Ltd', 'DEU', ST_SetSRID(ST_MakePoint(0, 0), 4326)::geography);
    RAISE EXCEPTION 'expected the country CHECK to reject DEU';
-- A 3-letter code fails the char(2) shape before the CHECK can see it.
EXCEPTION WHEN check_violation OR string_data_right_truncation THEN
    NULL;
END $$;
RELEASE SAVEPOINT bad_country;

-- 3. Forbidden identity fields are refused inside submission payloads.
SAVEPOINT forbidden;
DO $$
BEGIN
    INSERT INTO submissions (state, payload)
    VALUES ('draft', '{"name":"Acme","company_pan":"ABCDE1234F"}'::jsonb);
    RAISE EXCEPTION 'expected the forbidden-field trigger to refuse company_pan';
EXCEPTION WHEN check_violation THEN
    NULL;
END $$;
RELEASE SAVEPOINT forbidden;

-- 4. Nested forbidden fields are refused too.
SAVEPOINT forbidden_nested;
DO $$
BEGIN
    INSERT INTO submissions (state, payload)
    VALUES ('draft', '{"owner":{"documents":[{"passport_number":"X1234567"}]}}'::jsonb);
    RAISE EXCEPTION 'expected the forbidden-field trigger to refuse a nested passport_number';
EXCEPTION WHEN check_violation THEN
    NULL;
END $$;
RELEASE SAVEPOINT forbidden_nested;

-- 5. A clean submission is accepted.
INSERT INTO submissions (state, payload)
VALUES ('submitted', '{"name":"Acme","phone":"+919876543210"}'::jsonb);

-- 6. Geo: a 2 km radius returns the in-range smoke business only.
INSERT INTO businesses (name, country, city, location) VALUES
    ('__smoke_Koramangala Dental', 'IN', 'Bengaluru',
     ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography),
    ('__smoke_Whitefield Dental', 'IN', 'Bengaluru',
     ST_SetSRID(ST_MakePoint(77.7500, 12.9698), 4326)::geography);

DO $$
DECLARE
    hits int;
BEGIN
    SELECT count(*) INTO hits
    FROM businesses
    WHERE starts_with(name, '__smoke')
      AND country = 'IN'
      AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, 2000);
    IF hits <> 1 THEN
        RAISE EXCEPTION 'expected 1 smoke business within 2 km of Koramangala, got %', hits;
    END IF;
END $$;

-- 7. Duplicate contacts are refused; the first row survives its nested savepoint.
SAVEPOINT dup_contact;
DO $$
DECLARE
    biz uuid;
BEGIN
    SELECT id INTO biz FROM businesses WHERE name = '__smoke_Koramangala Dental';
    INSERT INTO business_contacts (business_id, type, value, trust, is_primary)
    VALUES (biz, 'phone', '+919876543210', 'direct_verified', true);
    BEGIN
        INSERT INTO business_contacts (business_id, type, value, trust)
        VALUES (biz, 'phone', '+919876543210', 'unverified');
        RAISE EXCEPTION 'expected the unique contact constraint to reject a duplicate';
    EXCEPTION WHEN unique_violation THEN
        NULL;
    END;
END $$;
RELEASE SAVEPOINT dup_contact;

-- 8. Media cannot be published before EXIF is stripped.
SAVEPOINT media_guard;
DO $$
DECLARE
    biz uuid;
BEGIN
    SELECT id INTO biz FROM businesses WHERE name = '__smoke_Koramangala Dental';
    BEGIN
        INSERT INTO media (business_id, object_key, content_type, bytes, state, exif_stripped)
        VALUES (biz, 'smoke/raw.jpg', 'image/jpeg', 1000, 'published', false);
        RAISE EXCEPTION 'expected the EXIF publishing guard to reject this row';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;
END $$;
RELEASE SAVEPOINT media_guard;

-- 9. The read view returns one card per reachable business, with the best contact.
DO $$
DECLARE
    card record;
BEGIN
    SELECT * INTO card FROM business_cards WHERE name = '__smoke_Koramangala Dental';
    IF card IS NULL THEN
        RAISE EXCEPTION 'expected a business_cards row for the smoke business';
    END IF;
    IF card.primary_contact_trust <> 'direct_verified' THEN
        RAISE EXCEPTION 'expected the verified contact to win, got %', card.primary_contact_trust;
    END IF;
    IF card.freshness_days IS NULL OR card.freshness_days > 1 THEN
        RAISE EXCEPTION 'expected a fresh card, got % days', card.freshness_days;
    END IF;
END $$;

-- 10. A merged loser disappears from cards.
DO $$
DECLARE
    winner uuid;
    loser uuid;
BEGIN
    SELECT id INTO winner FROM businesses WHERE name = '__smoke_Whitefield Dental';
    INSERT INTO businesses (name, country, city, location, canonical_id)
    VALUES ('__smoke_Whitefield Dental Clinic', 'IN', 'Bengaluru',
            ST_SetSRID(ST_MakePoint(77.7501, 12.9699), 4326)::geography, winner)
    RETURNING id INTO loser;
    IF EXISTS (SELECT 1 FROM business_cards WHERE id = loser) THEN
        RAISE EXCEPTION 'a merged duplicate must not appear in business_cards';
    END IF;
END $$;

ROLLBACK;
-- Caller reports success only when no statement above raised.
