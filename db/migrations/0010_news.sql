-- 0010: business-only news.
-- Metadata only: headline, source, timestamp, tags, canonical link.
-- No article bodies, no scraped descriptions, no paywall bypass.

CREATE TABLE news_items (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    headline      text NOT NULL CHECK (char_length(headline) BETWEEN 5 AND 400),
    source_name   text NOT NULL,
    canonical_url text NOT NULL UNIQUE,
    published_at  timestamptz,
    fetched_at    timestamptz NOT NULL DEFAULT now(),
    country_tag   char(2) CHECK (country_tag IS NULL OR country_tag ~ '^[A-Z]{2}$'),
    sector_tag    text,
    summary       text,
    confidence    numeric(3, 2) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    raw_meta      jsonb NOT NULL DEFAULT '{}'::jsonb
);

COMMENT ON COLUMN news_items.summary IS 'Our own one-line factual summary. NULL until generated; never a copied publisher description.';

CREATE INDEX news_items_recent_idx ON news_items (published_at DESC NULLS LAST, fetched_at DESC);
CREATE INDEX news_items_country_sector_idx ON news_items (country_tag, sector_tag, published_at DESC);
CREATE INDEX news_items_source_idx ON news_items (source_name, fetched_at DESC);

-- Feed health drives the Phase 3 alerts: a dead feed must be visible, not silent.
CREATE TABLE news_feeds (
    url                   text PRIMARY KEY,
    name                  text NOT NULL,
    country_tag           char(2),
    sector_hint           text,
    last_attempt_at       timestamptz,
    last_success_at       timestamptz,
    last_error            text,
    consecutive_failures  integer NOT NULL DEFAULT 0,
    enabled               boolean NOT NULL DEFAULT true
);
