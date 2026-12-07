-- Chanikya v8: Indie App & Work Showcase Launchpad + Lead CRM Pipeline

ALTER TABLE showcase_profiles
  ADD COLUMN IF NOT EXISTS category_tag TEXT NOT NULL DEFAULT 'indie_app',
  ADD COLUMN IF NOT EXISTS live_url TEXT,
  ADD COLUMN IF NOT EXISTS pitch_summary TEXT,
  ADD COLUMN IF NOT EXISTS upvotes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS featured_demo_img TEXT;

ALTER TABLE store_inquiries
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'new';

ALTER TABLE store_inquiries DROP CONSTRAINT IF EXISTS store_inquiries_status_check;
ALTER TABLE store_inquiries
  ADD CONSTRAINT store_inquiries_status_check
  CHECK (status IN ('new', 'contacted', 'quoted', 'won'));

-- Seed rich indie app & startup showcase profiles if not present
INSERT INTO showcase_profiles (
    handle, profile_type, display_name, headline, bio, country, city,
    verification_level, skills, availability, is_published,
    category_tag, live_url, pitch_summary, upvotes
)
VALUES
  (
    'chanikya-erp',
    'business',
    'Kautilya GST & Inventory Copilot',
    'Zero-lag GST billing, barcode stock & WhatsApp invoice bot for Indian SMBs',
    'Built by indie engineers in Hyderabad & Bengaluru. Runs offline on any shop laptop or Android tablet with automatic HSN tax rules and 1-click e-Waybill export.',
    'IN',
    'Hyderabad',
    'registry_matched',
    ARRAY['SaaS App', 'GST Billing', 'WhatsApp API', 'Offline-First'],
    'open_for_projects',
    true,
    'saas_app',
    'https://chanikya.in',
    'Replaces clunky desktop accounting software with instant 2-second GST invoice generation & WhatsApp payment reminders.',
    42
  ),
  (
    'meera-ui-studio',
    'professional',
    'Meera Rao · Industrial & App UI/UX Studio',
    'Designing high-converting B2B dashboards, mobile apps & D2C storefronts',
    '9+ years crafting Figma design systems, interactive prototypes, and React frontends for manufacturing exporters and healthcare startups across India, UK & UAE.',
    'IN',
    'Bengaluru',
    'contact_verified',
    ARRAY['Product Design', 'React', 'Design Systems', 'B2B UX'],
    'consulting',
    true,
    'design_agency',
    NULL,
    'Book a 20-minute live UI teardown & redesign sprint on Chanikya HD Video Call — zero agency retainer lock-in.',
    29
  ),
  (
    'agrovision-ai',
    'student_researcher',
    'AgroVision Grain & Spice Quality Scanner',
    'Phone-camera moisture & grade estimation app for Guntur chilli & paddy traders',
    'Open-benchmark computer vision app trained on 18,000 agri yard samples to give farmers and exporters instant visual grade certificates in Telugu, Hindi & English.',
    'IN',
    'Guntur',
    'self_listed',
    ARRAY['AI Tool', 'Computer Vision', 'AgriTech', 'Mobile App'],
    'open_for_projects',
    true,
    'ai_tool',
    NULL,
    'Free pilot for Guntur, Warangal & Nashik spice & produce exporters — try live demo via Video Screen-Share.',
    37
  )
ON CONFLICT (handle) DO UPDATE
SET display_name = EXCLUDED.display_name,
    headline = EXCLUDED.headline,
    bio = EXCLUDED.bio,
    category_tag = EXCLUDED.category_tag,
    live_url = COALESCE(showcase_profiles.live_url, EXCLUDED.live_url),
    pitch_summary = EXCLUDED.pitch_summary,
    upvotes = GREATEST(showcase_profiles.upvotes, EXCLUDED.upvotes);
