-- 0013: Karma jobs.
-- Anyone may post; verification raises the badge, never the permission to post.
-- Every post expires, so the board cannot fill with dead jobs.

CREATE TYPE job_type AS ENUM ('full_time', 'part_time', 'contract', 'internship', 'gig');
CREATE TYPE job_state AS ENUM ('unverified', 'contact_verified', 'employer_verified', 'removed');
CREATE TYPE apply_channel AS ENUM ('in_app', 'email', 'whatsapp', 'link');

CREATE TABLE jobs (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title             text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 140),
    employer_name     text NOT NULL CHECK (char_length(employer_name) BETWEEN 2 AND 120),
    -- Free text on purpose: a trade not in our tree is still a real job.
    category_id       text CHECK (category_id IS NULL OR char_length(category_id) <= 120),
    description       text NOT NULL CHECK (char_length(description) BETWEEN 20 AND 4000),
    country           char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
    city              text,
    postcode          text,
    location          geography(Point, 4326),
    is_remote         boolean NOT NULL DEFAULT false,
    job_type          job_type NOT NULL DEFAULT 'full_time',
    salary_min        integer CHECK (salary_min IS NULL OR salary_min BETWEEN 0 AND 1000000000),
    salary_max        integer CHECK (salary_max IS NULL OR salary_max BETWEEN 0 AND 1000000000),
    salary_currency   char(3) CHECK (salary_currency IS NULL OR salary_currency ~ '^[A-Z]{3}$'),
    salary_period     text CHECK (salary_period IS NULL OR salary_period IN ('month', 'year', 'day', 'hour')),
    experience_min    smallint CHECK (experience_min IS NULL OR experience_min BETWEEN 0 AND 60),
    apply_channel     apply_channel NOT NULL DEFAULT 'in_app',
    apply_value       text CHECK (apply_value IS NULL OR char_length(apply_value) <= 400),
    verification_state job_state NOT NULL DEFAULT 'unverified',
    poster_phone      text CHECK (poster_phone IS NULL OR poster_phone ~ '^\+[1-9][0-9]{6,14}$'),
    -- Rank is never for sale; the constraint makes a paid slot impossible to add.
    placement         text NOT NULL DEFAULT 'organic' CHECK (placement = 'organic'),
    is_live           boolean NOT NULL DEFAULT true,
    expires_at        timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT salary_order CHECK (
        salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min
    ),
    CONSTRAINT salary_needs_currency CHECK (
        salary_min IS NULL OR (salary_currency IS NOT NULL AND salary_period IS NOT NULL)
    )
);

CREATE INDEX jobs_geo_idx ON jobs USING GIST (location);
CREATE INDEX jobs_live_idx ON jobs (country, city, created_at DESC)
    WHERE is_live AND verification_state <> 'removed';
CREATE INDEX jobs_expiry_idx ON jobs (expires_at) WHERE is_live;
CREATE INDEX jobs_category_idx ON jobs (category_id) WHERE is_live;

COMMENT ON COLUMN jobs.verification_state IS 'Derived from proof: phone OTP then employer domain or registry. Never typed.';
COMMENT ON COLUMN jobs.placement IS 'Always organic. Paid ranking is not a feature and cannot be inserted later.';

CREATE TABLE job_applications (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id       uuid NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
    applicant_name text NOT NULL CHECK (char_length(applicant_name) BETWEEN 2 AND 120),
    contact      text NOT NULL CHECK (char_length(contact) BETWEEN 5 AND 200),
    message      text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
    portfolio_url text CHECK (portfolio_url IS NULL OR portfolio_url ~ '^https://'),
    cv_storage_key text,
    state        text NOT NULL DEFAULT 'received'
        CHECK (state IN ('received', 'viewed', 'shortlisted', 'closed')),
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_applications_job_idx ON job_applications (job_id, created_at DESC);
