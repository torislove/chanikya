-- Chanikya v9: Sabha Peer Micro-Pods (5-15), Live Help Signals & Open Bounties

ALTER TABLE showcase_profiles
  ADD COLUMN IF NOT EXISTS help_signal TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS help_topic TEXT,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE showcase_profiles DROP CONSTRAINT IF EXISTS showcase_profiles_help_signal_check;
ALTER TABLE showcase_profiles
  ADD CONSTRAINT showcase_profiles_help_signal_check
  CHECK (help_signal IN ('none', 'need_backup', 'can_help', 'available_sprint'));

CREATE TABLE IF NOT EXISTS sabha_pods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  craft_focus TEXT NOT NULL,
  timezone_band TEXT NOT NULL DEFAULT 'IST / UTC+5:30',
  max_members INTEGER NOT NULL DEFAULT 15 CHECK (max_members BETWEEN 5 AND 15),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sabha_pod_members (
  pod_id UUID NOT NULL REFERENCES sabha_pods(id) ON DELETE CASCADE,
  handle TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'peer',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (pod_id, handle)
);

CREATE TABLE IF NOT EXISTS open_bounties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 4 AND 160),
  org_name TEXT NOT NULL CHECK (char_length(org_name) BETWEEN 2 AND 120),
  country CHAR(2) NOT NULL DEFAULT 'IN' CHECK (country ~ '^[A-Z]{2}$'),
  city TEXT,
  bounty_type TEXT NOT NULL DEFAULT 'sprint'
    CHECK (bounty_type IN ('sprint', 'vendor_rfp', 'audit', 'prototype')),
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  budget_band TEXT,
  summary TEXT NOT NULL CHECK (char_length(summary) BETWEEN 15 AND 2000),
  contact_handle TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'closed')),
  placement TEXT NOT NULL DEFAULT 'organic' CHECK (placement = 'organic'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS open_bounties_status_idx ON open_bounties (status, created_at DESC);

CREATE TABLE IF NOT EXISTS bounty_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bounty_id UUID NOT NULL REFERENCES open_bounties(id) ON DELETE CASCADE,
  applicant_handle TEXT NOT NULL,
  pitch TEXT NOT NULL CHECK (char_length(pitch) BETWEEN 10 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed 3 active Sabha Micro-Pods (5-15 members each)
INSERT INTO sabha_pods (id, slug, name, craft_focus, timezone_band, max_members)
VALUES
  ('00000000-0000-4000-9000-000000000101', 'indie-saas-builders', 'Indie SaaS & ERP Builders Pod #1', 'SaaS App · GST Billing · AI Tooling', 'IST / UTC+5:30', 12),
  ('00000000-0000-4000-9000-000000000102', 'b2b-ui-frontend-pod', 'B2B Product Design & Frontend Pod', 'Product Design · React · Design Systems', 'IST / GMT Overlap', 10),
  ('00000000-0000-4000-9000-000000000103', 'agritech-export-makers', 'AgriTech & Spice Exporters Pod', 'AgriTech · Computer Vision · Export QA', 'IST / Gulf Overlap', 12)
ON CONFLICT (slug) DO NOTHING;

-- Attach live Peer Signals onto our verified Showcase creators
UPDATE showcase_profiles
SET help_signal = 'can_help',
    help_topic = 'Free e-Waybill & GST HSN webhook review for fellow builders',
    last_active_at = now()
WHERE handle = 'chanikya-erp';

UPDATE showcase_profiles
SET help_signal = 'available_sprint',
    help_topic = '20-min live Figma + React storefront UI teardown via HD Video',
    last_active_at = now()
WHERE handle = 'meera-ui-studio';

UPDATE showcase_profiles
SET help_signal = 'need_backup',
    help_topic = 'Need Edge ONNX camera calibration benchmark on Android tablets',
    last_active_at = now()
WHERE handle = 'agrovision-ai';

INSERT INTO sabha_pod_members (pod_id, handle, role)
VALUES
  ('00000000-0000-4000-9000-000000000101', 'chanikya-erp', 'pod_anchor'),
  ('00000000-0000-4000-9000-000000000102', 'meera-ui-studio', 'pod_anchor'),
  ('00000000-0000-4000-9000-000000000103', 'agrovision-ai', 'pod_anchor')
ON CONFLICT (pod_id, handle) DO NOTHING;

-- Seed 3 organic Open Bounties & Vendor Shortlists (zero commissions)
INSERT INTO open_bounties (id, title, org_name, country, city, bounty_type, required_skills, budget_band, summary, contact_handle)
VALUES
  (
    '00000000-0000-4000-9100-000000000201',
    '48-Hour WhatsApp Invoice PDF Generator Sprint',
    'Veda Precision Works',
    'IN',
    'Pune',
    'sprint',
    ARRAY['SaaS App', 'GST Billing', 'WhatsApp API'],
    'INR 35,000 fixed sprint',
    'Connect existing CNC workshop job sheets to automated WhatsApp PDF proforma invoices with GST HSN totals.',
    'chanikya-erp'
  ),
  (
    '00000000-0000-4000-9100-000000000202',
    'B2B Export Catalog UX Audit & Redesign (5 Screens)',
    'Deccan Spice & Millers Co-op',
    'IN',
    'Guntur',
    'audit',
    ARRAY['Product Design', 'React', 'B2B UX'],
    'INR 25,000 fixed sprint',
    'Optimize bulk container pricing tables and mobile RFQ drawer flow for Middle East and UK wholesale buyers.',
    'meera-ui-studio'
  ),
  (
    '00000000-0000-4000-9100-000000000203',
    'ISO-22000 Cold-Chain Moisture Grading Pilot Vendor',
    'Nizamabad Agri Exports',
    'IN',
    'Hyderabad',
    'vendor_rfp',
    ARRAY['AI Tool', 'Computer Vision', 'AgriTech'],
    'Enterprise pilot PO',
    'Seeking verified vision QA partner for phone-camera grading certificates across 4 chilli & turmeric procurement yards.',
    'agrovision-ai'
  )
ON CONFLICT (id) DO NOTHING;
