-- Attach realistic business & product photography to Store Items, Business Stories & Sabha Posts

UPDATE store_items
SET image_url = '/media/demo/dental-clinic.jpg'
WHERE id IN ('ceb724c5-3559-467d-872c-5d0d080e5ef2', 'f2a4c4e3-b305-4ea8-89cd-ed57a449556c', 'd8956853-d28a-41f9-a10d-cd19e28fbe89', '2dbab994-707e-49c7-a6d0-11e8ae8ea39a')
  AND image_url IS NULL;

UPDATE store_items
SET image_url = '/media/demo/cnc-factory.jpg'
WHERE id IN ('508df112-d70d-4b4a-bdb2-b5dd79a1ead6', '4377971b-5b5d-4908-8e6e-7e41e69f2832')
  AND image_url IS NULL;

UPDATE store_items
SET image_url = '/media/demo/guntur-chilli.jpg'
WHERE id = '52feb81b-a506-40bc-8d8e-f7374bed840d'
  AND image_url IS NULL;

UPDATE business_profiles SET logo_url = '/media/demo/dental-clinic.jpg'
WHERE slug IN ('amaravati-dental-guntur', 'koramangala-dental-studio') AND logo_url IS NULL;

UPDATE business_profiles SET logo_url = '/media/demo/cnc-factory.jpg'
WHERE slug = 'deccan-precision-cnc' AND logo_url IS NULL;

UPDATE business_profiles SET logo_url = '/media/demo/guntur-chilli.jpg'
WHERE slug = 'guntur-spice-exports' AND logo_url IS NULL;

UPDATE business_stories SET media_url = '/media/demo/dental-clinic.jpg'
WHERE headline ILIKE '%Dental%' OR headline ILIKE '%Smile%' AND media_url IS NULL;

UPDATE business_stories SET media_url = '/media/demo/cnc-factory.jpg'
WHERE headline ILIKE '%CNC%' AND media_url IS NULL;

UPDATE business_stories SET media_url = '/media/demo/guntur-chilli.jpg'
WHERE headline ILIKE '%Teja S17%' AND media_url IS NULL;

UPDATE business_posts
SET photo_url = '/media/demo/dental-clinic.jpg',
    media_urls = '["/media/demo/dental-clinic.jpg","/media/demo/dental-aligner-detail.jpg"]'::jsonb
WHERE id IN ('7668bd11-c93d-4686-9103-cb6c1ffba4db', '40e830b8-d0f8-4102-b859-6634df8580ef')
  AND photo_url IS NULL;

UPDATE business_posts
SET photo_url = '/media/demo/dental-aligner-detail.jpg',
    media_urls = '["/media/demo/dental-aligner-detail.jpg"]'::jsonb
WHERE id = 'fd78f0bc-bb22-47dd-b145-e0411e5b9c44'
  AND photo_url IS NULL;

UPDATE business_posts
SET photo_url = '/media/demo/cnc-factory.jpg',
    media_urls = '["/media/demo/cnc-factory.jpg","/media/demo/cnc-parts-detail.jpg"]'::jsonb,
    linked_item_id = '508df112-d70d-4b4a-bdb2-b5dd79a1ead6',
    promo_badge = COALESCE(promo_badge, 'FACTORY DIRECT')
WHERE id = '3ea63b2a-631c-4748-a012-e2a60e5b7a05'
  AND photo_url IS NULL;

INSERT INTO business_posts (
    profile_id, post_type, title, body, city, country, tags,
    price_hint, moq_hint, photo_url, media_urls, promo_badge,
    category_name, linked_item_id, genuineness_confirmed, like_count
)
SELECT bp.id, 'b2b_trade',
       'Export Lot Ready: Teja S17 Guntur Red Chillies & Whole Turmeric Fingers',
       'Lab-tested 85,000+ SHU color & capsaicin grades packed in clean 25kg / 50kg jute export sacks directly from Guntur Mirchi Yard. Container dispatch ready.',
       'Guntur', 'IN', ARRAY['spices', 'guntur', 'export', 'chillies'],
       'INR 215 / kg', '500 kg',
       '/media/demo/guntur-chilli.jpg',
       '["/media/demo/guntur-chilli.jpg","/media/demo/guntur-turmeric-detail.jpg"]'::jsonb,
       'B2B EXPORT LOT', 'Spices & Agri Exports',
       '52feb81b-a506-40bc-8d8e-f7374bed840d'::uuid, true, 19
FROM business_profiles bp
WHERE bp.slug = 'guntur-spice-exports'
  AND NOT EXISTS (
    SELECT 1 FROM business_posts WHERE profile_id = bp.id AND title ILIKE 'Export Lot Ready: Teja S17%'
  );
