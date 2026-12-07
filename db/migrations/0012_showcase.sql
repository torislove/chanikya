-- 0012: Verified Showcase.
-- Seeded index data stays in businesses/sourced_records; owner assertions live here.
-- Nothing in this schema can grant a badge by itself: the badge is derived from proofs.

CREATE TYPE showcase_profile_type AS ENUM ('business', 'professional', 'student_researcher');
CREATE TYPE showcase_link_kind AS ENUM (
    'linkedin', 'github', 'behance', 'dribbble', 'x', 'orcid', 'website', 'youtube', 'other'
);
CREATE TYPE showcase_media_kind AS ENUM ('image', 'pdf');
CREATE TYPE media_moderation AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE showcase_domain_method AS ENUM ('dns_txt', 'file');

CREATE TABLE showcase_profiles (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    handle             text NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9][a-z0-9_-]{2,39}$'),
    profile_type       showcase_profile_type NOT NULL,
    display_name       text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 120),
    headline           text CHECK (headline IS NULL OR char_length(headline) <= 160),
    bio                text CHECK (bio IS NULL OR char_length(bio) <= 2000),
    country            char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
    city               text,
    pincode            text,
    location           geography(Point, 4326),
    primary_phone      text CHECK (primary_phone IS NULL OR primary_phone ~ '^\+[1-9][0-9]{6,14}$'),
    whatsapp_enabled   boolean NOT NULL DEFAULT false,
    public_email       text,
    verification_level verification_level NOT NULL DEFAULT 'self_listed',
    registry_id_masked text,
    skills             text[] NOT NULL DEFAULT '{}',
    availability       text NOT NULL DEFAULT 'unknown'
        CHECK (availability IN ('open_for_projects', 'consulting', 'hiring', 'closed', 'unknown')),
    -- Rank is never for sale: this column exists so a paid slot cannot be added by accident.
    placement          text NOT NULL DEFAULT 'organic' CHECK (placement = 'organic'),
    is_published       boolean NOT NULL DEFAULT false,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN showcase_profiles.verification_level IS 'Derived from showcase_proofs rows, never typed by an owner.';

CREATE INDEX showcase_profiles_geo_idx ON showcase_profiles USING GIST (location);
CREATE INDEX showcase_profiles_country_idx ON showcase_profiles (country, availability) WHERE is_published;

CREATE TABLE showcase_links (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id  uuid NOT NULL REFERENCES showcase_profiles (id) ON DELETE CASCADE,
    kind        showcase_link_kind NOT NULL,
    url         text NOT NULL CHECK (url ~ '^https://'),
    label       text CHECK (label IS NULL OR char_length(label) <= 80),
    position    integer NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 20),
    verified_at timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (profile_id, kind, url)
);

CREATE TABLE showcase_media (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id    uuid NOT NULL REFERENCES showcase_profiles (id) ON DELETE CASCADE,
    block_id      uuid,
    kind          showcase_media_kind NOT NULL,
    storage_key   text NOT NULL UNIQUE,
    sha256        char(64) NOT NULL,
    width         integer,
    height        integer,
    bytes         integer NOT NULL CHECK (bytes > 0 AND bytes <= 20971520),
    exif_stripped boolean NOT NULL DEFAULT true,
    state         media_moderation NOT NULL DEFAULT 'pending',
    created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN showcase_media.exif_stripped IS 'Images are re-encoded, so GPS and device metadata never survive.';

CREATE INDEX showcase_media_profile_idx ON showcase_media (profile_id, created_at DESC);

CREATE TABLE showcase_case_studies (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          uuid NOT NULL REFERENCES showcase_profiles (id) ON DELETE CASCADE,
    title               text NOT NULL CHECK (char_length(title) BETWEEN 4 AND 160),
    client_label        text CHECK (client_label IS NULL OR char_length(client_label) <= 120),
    problem             text CHECK (problem IS NULL OR char_length(problem) <= 1000),
    approach            text CHECK (approach IS NULL OR char_length(approach) <= 1000),
    outcome             text CHECK (outcome IS NULL OR char_length(outcome) <= 1000),
    metric              text CHECK (metric IS NULL OR char_length(metric) <= 120),
    cover_media_id      uuid REFERENCES showcase_media (id) ON DELETE SET NULL,
    client_confirmed_at timestamptz,
    position            integer NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE showcase_domains (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      uuid NOT NULL REFERENCES showcase_profiles (id) ON DELETE CASCADE,
    domain          text NOT NULL UNIQUE CHECK (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'),
    method          showcase_domain_method NOT NULL,
    verified_at     timestamptz,
    last_checked_at timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE showcase_domains IS 'One domain belongs to one profile. Verified only after DNS TXT or file control.';

CREATE TABLE showcase_proofs (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id    uuid NOT NULL REFERENCES showcase_profiles (id) ON DELETE CASCADE,
    proof_class   text NOT NULL CHECK (proof_class IN (
        'contact_otp', 'domain_control', 'registry_match', 'oauth_github', 'oauth_orcid',
        'work_sample', 'client_reference'
    )),
    outcome       text NOT NULL CHECK (outcome IN ('pending', 'passed', 'failed')),
    evidence_hash char(64),
    checked_at    timestamptz,
    expires_at    timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX showcase_proofs_profile_idx ON showcase_proofs (profile_id, proof_class);

-- A profile is capped at 12 showcase blocks and 24 media items.
CREATE OR REPLACE FUNCTION showcase_media_cap() RETURNS trigger AS $$
BEGIN
    IF (SELECT count(*) FROM showcase_media WHERE profile_id = NEW.profile_id) >= 24 THEN
        RAISE EXCEPTION 'media cap reached: 24 items per profile';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER showcase_media_cap_trigger
    BEFORE INSERT ON showcase_media
    FOR EACH ROW EXECUTE FUNCTION showcase_media_cap();
