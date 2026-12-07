-- 0004: core entities.
-- businesses is the canonical entity (one per deduplicated cluster).
-- seeded_records holds every source record; verified_records holds owner/registry facts.
-- Seed data is never overwritten by owner data: the two live in separate tables.

CREATE TABLE businesses (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    canonical_id      uuid REFERENCES businesses (id) ON DELETE SET NULL,
    kind              entity_kind NOT NULL DEFAULT 'business',
    name              text NOT NULL,
    name_local        text,
    description_owner text,
    category_id       text REFERENCES categories (id) ON DELETE SET NULL,
    country           char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
    admin_area        text,
    city              text,
    metro             text,   -- resolved metro used by ingest validation and the read view
    suburb            text,
    postcode          text,
    address_line      text,
    landmark          text,
    location          geography(Point, 4326) NOT NULL,
    phone_e164        text,
    domain_root       text,
    website           text,
    hours             jsonb,
    hours_verified_at timestamptz,
    verification_level verification_level NOT NULL DEFAULT 'indexed',
    freshness_at      timestamptz NOT NULL DEFAULT now(),
    is_active         boolean NOT NULL DEFAULT true,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT businesses_not_own_canonical CHECK (canonical_id IS NULL OR canonical_id <> id),
    CONSTRAINT businesses_name_len CHECK (char_length(name) BETWEEN 1 AND 200),
    CONSTRAINT businesses_phone_fmt CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{6,14}$')
);

COMMENT ON COLUMN businesses.canonical_id IS 'NULL means this row is the cluster winner; otherwise it points at the surviving record.';
COMMENT ON COLUMN businesses.description_owner IS 'Owner-written text only. Never a copied directory description.';
COMMENT ON COLUMN businesses.country IS 'ISO 3166-1 alpha-2. Worldwide; GB is shown as UK in the UI.';

CREATE TABLE seeded_records (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id    uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    source         text NOT NULL CHECK (source IN ('overture', 'osm', 'scraper')),
    source_ref     text NOT NULL,
    source_license text,
    payload        jsonb NOT NULL DEFAULT '{}'::jsonb,
    fetched_at     timestamptz NOT NULL DEFAULT now(),
    is_stale       boolean NOT NULL DEFAULT false,
    UNIQUE (source, source_ref)
);

COMMENT ON TABLE seeded_records IS 'Append-only provenance for dataset rows. Owner edits never mutate these.';

CREATE TABLE business_contacts (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id         uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    type                contact_type NOT NULL,
    value               text NOT NULL,
    display_value       text,
    trust               contact_trust NOT NULL DEFAULT 'unverified',
    source              text NOT NULL DEFAULT 'seeded',
    is_primary          boolean NOT NULL DEFAULT false,
    last_verified_at    timestamptz,
    verification_method text,
    verified_by         text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT business_contacts_value_len CHECK (char_length(value) BETWEEN 3 AND 320),
    CONSTRAINT business_contacts_phone_fmt CHECK (
        type NOT IN ('phone', 'whatsapp') OR value ~ '^\+[1-9][0-9]{6,14}$'
    ),
    UNIQUE (business_id, type, value)
);

CREATE UNIQUE INDEX business_contacts_one_primary
    ON business_contacts (business_id) WHERE is_primary;

CREATE TABLE registry_refs (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id      uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    authority        text NOT NULL,
    identifier       text NOT NULL,
    identifier_class text,
    status           registry_status NOT NULL DEFAULT 'unknown',
    raw_status       text,
    source           text,
    checked_at       timestamptz,
    lookup_url       text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (business_id, authority, identifier)
);

COMMENT ON TABLE registry_refs IS 'Facts with a source and a date. Never a guarantee of legality or creditworthiness.';
