-- 0003: category taxonomy.
-- One canonical tree; per-market aliases carry Hinglish, Arabic and regional spellings.

CREATE TABLE categories (
    id            text PRIMARY KEY,
    parent_id     text REFERENCES categories (id) ON DELETE SET NULL,
    name          text NOT NULL,
    sector        text NOT NULL,
    aliases       jsonb NOT NULL DEFAULT '{}'::jsonb,
    naics         text[],
    sic_uk        text[],
    anzsic        text[],
    nic_in        text[],
    uae_activity  text[],
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT categories_id_shape CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE INDEX categories_sector_idx ON categories (sector);
CREATE INDEX categories_parent_idx ON categories (parent_id);
