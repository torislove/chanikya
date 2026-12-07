-- 0005: trust pipeline.
-- submissions -> proofs -> claims -> verified_records, with an audit trail.
-- verified_records never overwrite seeded_records; they layer on top.

CREATE TABLE submissions (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id        uuid REFERENCES businesses (id) ON DELETE SET NULL,
    state              submission_state NOT NULL DEFAULT 'draft',
    submitted_by_hash  text,
    contact_phone_e164 text,
    payload            jsonb NOT NULL DEFAULT '{}'::jsonb,
    diff               jsonb,
    reviewer           text,
    review_note        text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    published_at       timestamptz,
    CONSTRAINT submissions_phone_fmt CHECK (
        contact_phone_e164 IS NULL OR contact_phone_e164 ~ '^\+[1-9][0-9]{6,14}$'
    )
);

CREATE INDEX submissions_state_idx ON submissions (state, created_at);

CREATE TABLE proofs (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id       uuid REFERENCES submissions (id) ON DELETE CASCADE,
    business_id         uuid REFERENCES businesses (id) ON DELETE CASCADE,
    proof_class         proof_class NOT NULL,
    identifier_class    text,
    evidence_hash       text NOT NULL,
    evidence            jsonb NOT NULL DEFAULT '{}'::jsonb,
    outcome             text NOT NULL CHECK (outcome IN ('passed', 'failed', 'unavailable')),
    checker             text,
    checked_at          timestamptz,
    expires_at          timestamptz,
    review_artifact_ref text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT proofs_evidence_hash_len CHECK (char_length(evidence_hash) BETWEEN 16 AND 128)
);

COMMENT ON COLUMN proofs.review_artifact_ref IS 'Restricted, redacted artefact. Never a public URL and never a raw identity document.';

CREATE TABLE claims (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id        uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    claimant_hash      text NOT NULL,
    state              claim_state NOT NULL DEFAULT 'open',
    method             text,
    evidence           jsonb NOT NULL DEFAULT '{}'::jsonb,
    reviewer           text,
    review_note        text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    decided_at         timestamptz
);

-- At most one approved claimant per business.
CREATE UNIQUE INDEX claims_one_approved
    ON claims (business_id) WHERE state = 'approved';

CREATE TABLE verified_records (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id        uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    claim_id           uuid REFERENCES claims (id) ON DELETE SET NULL,
    proof_id           uuid REFERENCES proofs (id) ON DELETE SET NULL,
    fields             jsonb NOT NULL DEFAULT '{}'::jsonb,
    verification_level verification_level NOT NULL,
    verified_by        text NOT NULL,
    verified_at        timestamptz NOT NULL DEFAULT now(),
    expires_at         timestamptz,
    created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX verified_records_business_idx ON verified_records (business_id, verified_at DESC);

CREATE TABLE disputes (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id  uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    claim_id     uuid REFERENCES claims (id) ON DELETE SET NULL,
    opened_by    text NOT NULL,
    reason       text NOT NULL,
    state        text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'under_review', 'resolved', 'rejected')),
    evidence     jsonb NOT NULL DEFAULT '{}'::jsonb,
    resolved_at  timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
    id           bigserial PRIMARY KEY,
    actor        text NOT NULL,
    action       text NOT NULL,
    subject_type text NOT NULL,
    subject_id   uuid,
    from_state   text,
    to_state     text,
    reason       text,
    evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_log_subject_idx ON audit_log (subject_type, subject_id, created_at DESC);
