-- 0007: governance.
-- Refuses identity/financial fields at the database boundary, not only in the app.
-- Records dedupe decisions so a merge is explainable and reversible.

CREATE TABLE dedupe_decisions (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    winner_id   uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    loser_id    uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    method      text NOT NULL,
    confidence  numeric(4, 3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    evidence    jsonb NOT NULL DEFAULT '{}'::jsonb,
    decided_by  text NOT NULL DEFAULT 'system',
    decided_at  timestamptz NOT NULL DEFAULT now(),
    reverted_at timestamptz,
    CONSTRAINT dedupe_distinct CHECK (winner_id <> loser_id)
);

CREATE INDEX dedupe_winner_idx ON dedupe_decisions (winner_id);

-- The forbidden set is a refusal list, not a validation rule: these fields are never
-- collected, stored or displayed. Matching is by whole key token so that
-- "company_pan" is refused while "company" is not.
CREATE OR REPLACE FUNCTION find_forbidden_field(payload jsonb, forbidden text[])
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    k     text;
    v     jsonb;
    token text;
    hit   text;
BEGIN
    IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
        RETURN NULL;
    END IF;

    FOR k, v IN SELECT key, value FROM jsonb_each(payload) LOOP
        IF lower(k) = ANY (forbidden) THEN
            RETURN k;
        END IF;
        FOR token IN SELECT lower(part) FROM regexp_split_to_table(k, '[^a-zA-Z0-9]+') AS part LOOP
            IF token <> '' AND token = ANY (forbidden) THEN
                RETURN k;
            END IF;
        END LOOP;
        IF jsonb_typeof(v) = 'object' THEN
            hit := find_forbidden_field(v, forbidden);
            IF hit IS NOT NULL THEN
                RETURN k || '.' || hit;
            END IF;
        ELSIF jsonb_typeof(v) = 'array' THEN
            FOR i IN 0 .. jsonb_array_length(v) - 1 LOOP
                IF jsonb_typeof(v -> i) = 'object' THEN
                    hit := find_forbidden_field(v -> i, forbidden);
                    IF hit IS NOT NULL THEN
                        RETURN k || '[' || i || '].' || hit;
                    END IF;
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION guard_forbidden_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    forbidden text[] := ARRAY[
        'pan', 'aadhaar', 'aadhar', 'ssn', 'social_security_number',
        'tfn', 'tax_file_number', 'emirates_id', 'passport',
        'passport_number', 'bank_account', 'account_number', 'iban',
        'routing_number', 'customer_list', 'employee_mobile'
    ];
    hit text;
BEGIN
    hit := find_forbidden_field(NEW.payload, forbidden);
    IF hit IS NOT NULL THEN
        RAISE EXCEPTION 'refused field %: never collected or stored', hit
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER submissions_forbidden_fields
    BEFORE INSERT OR UPDATE ON submissions
    FOR EACH ROW EXECUTE FUNCTION guard_forbidden_fields();

CREATE OR REPLACE FUNCTION guard_forbidden_evidence()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    forbidden text[] := ARRAY[
        'pan', 'aadhaar', 'aadhar', 'ssn', 'social_security_number',
        'tfn', 'tax_file_number', 'emirates_id', 'passport',
        'passport_number', 'bank_account', 'account_number', 'iban',
        'routing_number', 'customer_list', 'employee_mobile'
    ];
    hit text;
BEGIN
    hit := find_forbidden_field(NEW.evidence, forbidden);
    IF hit IS NOT NULL THEN
        RAISE EXCEPTION 'refused field %: never collected or stored', hit
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER proofs_forbidden_fields
    BEFORE INSERT OR UPDATE ON proofs
    FOR EACH ROW EXECUTE FUNCTION guard_forbidden_evidence();

CREATE TRIGGER claims_forbidden_fields
    BEFORE INSERT OR UPDATE ON claims
    FOR EACH ROW EXECUTE FUNCTION guard_forbidden_evidence();

CREATE TRIGGER disputes_forbidden_fields
    BEFORE INSERT OR UPDATE ON disputes
    FOR EACH ROW EXECUTE FUNCTION guard_forbidden_evidence();

-- updated_at maintenance, one function reused by every table that has the column.
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER businesses_touch_updated_at
    BEFORE UPDATE ON businesses
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER submissions_touch_updated_at
    BEFORE UPDATE ON submissions
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
