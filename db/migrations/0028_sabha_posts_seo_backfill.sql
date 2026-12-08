-- Migration 0028: Backfill Clean SEO Slugs & Index for All Chanikya Sabha Posts.

CREATE INDEX IF NOT EXISTS idx_sabha_seo_feed
    ON business_posts (post_type, created_at DESC)
    WHERE post_type <> 'company_news';

UPDATE business_posts
SET article_slug = LEFT(
        REGEXP_REPLACE(LOWER(COALESCE(NULLIF(TRIM(title), ''), 'sabha-offer')), '[^a-z0-9]+', '-', 'g'),
        64
    ) || '-' || LEFT(REPLACE(id::text, '-', ''), 6),
    seo_title = COALESCE(NULLIF(seo_title, ''), LEFT(title, 120)),
    seo_description = COALESCE(NULLIF(seo_description, ''), LEFT(body, 200)),
    seo_keywords = CASE
        WHEN COALESCE(array_length(seo_keywords, 1), 0) = 0 THEN COALESCE(tags, '{}'::text[])
        ELSE seo_keywords
    END
WHERE article_slug IS NULL
  AND post_type <> 'company_news';
