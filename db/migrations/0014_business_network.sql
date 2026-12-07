-- 0014_business_network.sql
-- Pure Business Profiles, Mandatory Genuineness Declaration, Instant Websites & Storefronts,
-- Business-Only B2B/B2C Social Network, and City/Industry Business Community Groups.

CREATE TABLE IF NOT EXISTS business_profiles (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                    TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,48}$'),
    trade_name              TEXT NOT NULL CHECK (char_length(trade_name) BETWEEN 2 AND 160),
    legal_name              TEXT,
    business_type           TEXT NOT NULL DEFAULT 'service_provider' CHECK (
                                business_type IN (
                                    'manufacturer', 'wholesaler_b2b', 'retail_b2c',
                                    'service_provider', 'exporter_importer', 'contractor',
                                    'professional', 'freelancer'
                                )
                            ),
    category                TEXT NOT NULL DEFAULT 'General Business',
    tagline                 TEXT,
    about                   TEXT,
    year_established        INTEGER CHECK (year_established IS NULL OR year_established BETWEEN 1850 AND 2030),
    team_size               TEXT,
    country                 CHAR(2) NOT NULL,
    city                    TEXT NOT NULL,
    suburb                  TEXT,
    postcode                TEXT,
    address_line            TEXT,
    service_radius_km       INTEGER DEFAULT 25,
    phone                   TEXT,
    whatsapp                TEXT,
    email                   TEXT,
    external_website        TEXT,
    registry_authority      TEXT,
    registry_id             TEXT,
    entity_archetype        TEXT NOT NULL DEFAULT 'business',
    state_region            TEXT,
    landmark                TEXT,
    lat                     DOUBLE PRECISION,
    lon                     DOUBLE PRECISION,
    service_mode            TEXT DEFAULT 'local_radius',
    secondary_phone         TEXT,
    bilingual_name          TEXT,
    extended_details        JSONB NOT NULL DEFAULT '{}'::jsonb,
    country_verification    JSONB NOT NULL DEFAULT '{}'::jsonb,
    social_links            JSONB NOT NULL DEFAULT '{}'::jsonb,
    operating_hours         JSONB NOT NULL DEFAULT '{}'::jsonb,
    payment_methods         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    genuineness_accepted    BOOLEAN NOT NULL CHECK (genuineness_accepted = true),
    genuineness_accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    genuineness_statement   TEXT NOT NULL,
    verification_level      TEXT NOT NULL DEFAULT 'self_listed' CHECK (
                                verification_level IN (
                                    'self_listed', 'contact_verified', 'domain_verified', 'registry_verified'
                                )
                            ),
    placement               TEXT NOT NULL DEFAULT 'organic' CHECK (placement = 'organic'),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_profiles_loc ON business_profiles (country, lower(city));
CREATE INDEX IF NOT EXISTS idx_business_profiles_type ON business_profiles (business_type);

CREATE TABLE IF NOT EXISTS store_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
    description     TEXT,
    category        TEXT,
    price_amount    NUMERIC(14, 2) CHECK (price_amount IS NULL OR price_amount >= 0),
    currency        CHAR(3) NOT NULL DEFAULT 'INR',
    unit            TEXT NOT NULL DEFAULT 'unit',
    moq             INTEGER NOT NULL DEFAULT 1 CHECK (moq >= 1),
    trade_mode      TEXT NOT NULL DEFAULT 'both' CHECK (trade_mode IN ('b2c', 'b2b', 'both')),
    in_stock        BOOLEAN NOT NULL DEFAULT true,
    image_url       TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_items_profile ON store_items (profile_id, created_at DESC);

CREATE TABLE IF NOT EXISTS store_inquiries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    item_id         UUID REFERENCES store_items(id) ON DELETE SET NULL,
    buyer_name      TEXT NOT NULL CHECK (char_length(buyer_name) BETWEEN 2 AND 120),
    buyer_contact   TEXT NOT NULL CHECK (char_length(buyer_contact) BETWEEN 5 AND 200),
    quantity        INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
    inquiry_type    TEXT NOT NULL DEFAULT 'order' CHECK (inquiry_type IN ('order', 'b2b_quote', 'general')),
    message         TEXT NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_inquiries_profile ON store_inquiries (profile_id, created_at DESC);

CREATE TABLE IF NOT EXISTS business_posts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id              UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    post_type               TEXT NOT NULL CHECK (post_type IN ('company_news', 'b2b_trade', 'b2c_offer')),
    title                   TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
    body                    TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 3000),
    city                    TEXT,
    country                 CHAR(2) NOT NULL,
    tags                    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    price_hint              TEXT,
    moq_hint                TEXT,
    genuineness_confirmed   BOOLEAN NOT NULL CHECK (genuineness_confirmed = true),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_posts_feed ON business_posts (post_type, country, created_at DESC);

CREATE TABLE IF NOT EXISTS business_groups (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                  TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,60}$'),
    name                  TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 140),
    industry              TEXT NOT NULL,
    city                  TEXT NOT NULL,
    country               CHAR(2) NOT NULL,
    description           TEXT NOT NULL,
    created_by_profile_id UUID REFERENCES business_profiles(id) ON DELETE SET NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_groups_loc ON business_groups (country, lower(city));

CREATE TABLE IF NOT EXISTS group_members (
    group_id    UUID NOT NULL REFERENCES business_groups(id) ON DELETE CASCADE,
    profile_id  UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('founder', 'member')),
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (group_id, profile_id)
);

CREATE TABLE IF NOT EXISTS group_threads (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id    UUID NOT NULL REFERENCES business_groups(id) ON DELETE CASCADE,
    profile_id  UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    thread_type TEXT NOT NULL DEFAULT 'sourcing_rfq' CHECK (
                    thread_type IN ('sourcing_rfq', 'announcement', 'referral', 'discussion')
                ),
    title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
    body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 3000),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_group_threads_group ON group_threads (group_id, created_at DESC);

-- Seed verified genuine businesses, storefronts, B2B/B2C posts, and city/industry groups
INSERT INTO business_profiles (
    slug, trade_name, legal_name, business_type, category, tagline, about,
    year_established, team_size, country, city, suburb, postcode, address_line,
    phone, whatsapp, email, external_website, registry_authority, registry_id,
    operating_hours, payment_methods, genuineness_accepted, genuineness_statement, verification_level
) VALUES
(
    'deccan-precision-cnc',
    'Deccan Precision CNC Works',
    'Deccan Precision Engineering Pvt Ltd',
    'manufacturer',
    'CNC Machining & Metal Parts',
    'ISO-grade 5-axis CNC turning, milling & custom industrial components',
    'Family-owned precision machining plant in Pimpri-Chinchwad supplying automotive, medical, and robotics OEMs across India and Europe with full CMM inspection reports.',
    2014, '25-50', 'IN', 'Pune', 'Pimpri-Chinchwad', '411018', 'Plot 42, MIDC Sector 7, Pimpri-Chinchwad',
    '+912026123456', '+919822011223', 'sales@deccanprecision.example', 'https://deccanprecision.example',
    'GSTIN', '27AABCD1234E1Z9',
    '{"mon_sat": "08:30 - 19:30", "sun": "Closed"}'::jsonb,
    ARRAY['Bank Transfer / NEFT', 'UPI', 'Letter of Credit'],
    true,
    'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent content.',
    'registry_verified'
),
(
    'koramangala-dental-studio',
    'Koramangala Dental Studio',
    'Koramangala Dental Care LLP',
    'service_provider',
    'Dentists & Orthodontics',
    'Transparent pricing, digital X-rays & same-day appointments',
    'Modern neighbourhood dental clinic in Koramangala 4th Block offering root canal therapy, invisible aligners, implants, and preventive care with direct doctor consultation.',
    2018, '10-20', 'IN', 'Bengaluru', 'Koramangala', '560034', '80 Feet Road, 4th Block, Koramangala',
    '+919876543210', '+919876543210', 'care@koramangaladental.example', 'https://koramangala.example',
    'GSTIN', '29AABCK5678F1Z2',
    '{"mon_sat": "09:30 - 20:00", "sun": "10:00 - 14:00"}'::jsonb,
    ARRAY['UPI', 'Cards', 'Cash', 'Insurance'],
    true,
    'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent content.',
    'domain_verified'
),
(
    'narmada-eco-packaging',
    'Narmada Eco Packaging',
    'Narmada Corrugated & Kraft Packaging Co',
    'wholesaler_b2b',
    'Packaging & Corrugated Boxes',
    'Custom-printed kraft boxes, food-grade cartons & bulk export packaging',
    'Direct factory supplier of 3-ply/5-ply shipping cartons, mailer boxes, and biodegradable food containers for D2C brands and exporters across India and the UAE.',
    2016, '50-100', 'IN', 'Mumbai', 'Andheri East', '400059', 'Unit 14, Saki Vihar Industrial Estate',
    '+912240112233', '+919820044556', 'orders@narmadapack.example', 'https://narmadapack.example',
    'GSTIN', '27AABCN9012K1Z4',
    '{"mon_sat": "09:00 - 19:00", "sun": "Closed"}'::jsonb,
    ARRAY['Bank Transfer / NEFT', 'UPI', 'Net 30 (Verified B2B)'],
    true,
    'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent content.',
    'registry_verified'
),
(
    'desert-star-logistics',
    'Desert Star Freight & Cold Chain',
    'Desert Star Logistics LLC',
    'exporter_importer',
    'Logistics & Freight Forwarding',
    'GCC to India & Europe air/sea freight, customs clearance & cold storage',
    'Licensed freight forwarder based in Jebel Ali handling temperature-controlled produce, industrial spares, and express B2B commercial shipments.',
    2015, '50-100', 'AE', 'Dubai', 'Jebel Ali', NULL, 'Warehouse B-19, Jebel Ali Free Zone',
    '+97148811223', '+971501122334', 'desk@desertstar.example', 'https://desertstar.example',
    'UAE Trade License', 'DED-774821',
    '{"mon_sat": "08:00 - 18:00", "sun": "On-call"}'::jsonb,
    ARRAY['Bank Wire', 'Corporate Invoice'],
    true,
    'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent content.',
    'registry_verified'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO store_items (profile_id, title, description, category, price_amount, currency, unit, moq, trade_mode, in_stock)
SELECT p.id, v.title, v.description, v.category, v.price_amount, v.currency, v.unit, v.moq, v.trade_mode, true
FROM business_profiles p
JOIN (VALUES
    ('deccan-precision-cnc', '5-Axis Aluminium Enclosure Machining', 'Precision CNC milled 6061-T6 aluminium housings with +/-0.01mm tolerance and anodizing.', 'CNC Parts', 850.00, 'INR', 'piece', 25, 'b2b'),
    ('deccan-precision-cnc', 'Stainless Steel 316 Turned Shafts', 'Batch CNC turning for pumps and robotics with full CMM quality sheet.', 'CNC Parts', 420.00, 'INR', 'piece', 50, 'b2b'),
    ('koramangala-dental-studio', 'Complete Dental Checkup & Digital X-Ray', 'Full oral examination, scaling & polishing, and digital intraoral scan.', 'Preventive Care', 999.00, 'INR', 'visit', 1, 'b2c'),
    ('koramangala-dental-studio', 'Clear Aligner Consultation & 3D Scan', '3D smile simulation and transparent treatment timeline.', 'Orthodontics', 1500.00, 'INR', 'session', 1, 'b2c'),
    ('narmada-eco-packaging', 'Custom Printed D2C Mailer Box (10x8x4 in)', '3-ply E-flute virgin kraft mailer box with 2-color brand logo print.', 'Shipping Boxes', 24.00, 'INR', 'box', 500, 'b2b'),
    ('narmada-eco-packaging', 'Export Grade 5-Ply Heavy Duty Carton', 'Moisture-resistant master carton rated for sea and air freight.', 'Export Cartons', 68.00, 'INR', 'carton', 250, 'b2b'),
    ('desert-star-logistics', 'Dubai to Mumbai Express Air Freight (100 kg+)', 'Door-to-airport commercial freight with export customs filing included.', 'Air Freight', 1150.00, 'AED', 'shipment', 1, 'b2b')
) AS v(slug, title, description, category, price_amount, currency, unit, moq, trade_mode)
  ON p.slug = v.slug
WHERE NOT EXISTS (
    SELECT 1 FROM store_items si WHERE si.profile_id = p.id AND si.title = v.title
);

INSERT INTO business_posts (profile_id, post_type, title, body, city, country, tags, price_hint, moq_hint, genuineness_confirmed)
SELECT p.id, v.post_type, v.title, v.body, v.city, v.country, v.tags, v.price_hint, v.moq_hint, true
FROM business_profiles p
JOIN (VALUES
    ('deccan-precision-cnc', 'company_news', 'Commissioned Two New 5-Axis Mazak CNC Centers in Pune', 'We have expanded our Pimpri-Chinchwad plant with two new 5-axis machining centers, cutting lead times for prototype and batch aluminium/SS orders down to 5 business days.', 'Pune', 'IN', ARRAY['cnc', 'manufacturing', 'pune'], NULL, 'MOQ 25 pcs'),
    ('narmada-eco-packaging', 'b2b_trade', 'Ready Stock: 50,000 Food-Grade Kraft Mailer Boxes for D2C Brands', 'Direct factory batch available for immediate dispatch from Mumbai with optional 2-day custom flexo logo printing. Pan-India & UAE export shipping ready.', 'Mumbai', 'IN', ARRAY['packaging', 'b2b', 'wholesale'], 'INR 24 / box', 'MOQ 500 boxes'),
    ('koramangala-dental-studio', 'b2c_offer', 'Weekend Family Preventive Dental Screening in Koramangala', 'Book direct WhatsApp slots this Saturday and Sunday for complete dental scaling, digital X-ray, and pediatric checkups with zero booking platform fees.', 'Bengaluru', 'IN', ARRAY['dental', 'bengaluru', 'b2c'], 'INR 999', '1 visit'),
    ('desert-star-logistics', 'b2b_trade', 'Weekly Consolidated Cold-Chain Container: Dubai Jebel Ali to Nhava Sheva', 'Dedicated LCL pallet space open every Thursday for agro exporters, pharma distributors, and specialty food traders. Direct desk clearance.', 'Dubai', 'AE', ARRAY['logistics', 'export', 'cold-chain'], 'AED 1,150+', '1 pallet min')
) AS v(slug, post_type, title, body, city, country, tags, price_hint, moq_hint)
  ON p.slug = v.slug
WHERE NOT EXISTS (
    SELECT 1 FROM business_posts bp WHERE bp.profile_id = p.id AND bp.title = v.title
);

INSERT INTO business_groups (slug, name, industry, city, country, description, created_by_profile_id)
SELECT v.slug, v.name, v.industry, v.city, v.country, v.description, p.id
FROM (VALUES
    ('pune-cnc-manufacturing-guild', 'Pune CNC & Industrial Manufacturing Network', 'Manufacturing & Engineering', 'Pune', 'IN', 'Verified machine shops, toolmakers, foundries, and OEM buyers in Pune & Pimpri-Chinchwad sharing B2B RFQs, capacity, and supplier referrals.', 'deccan-precision-cnc'),
    ('mumbai-d2c-packaging-trade', 'Mumbai Packaging, Wholesale & D2C Suppliers', 'Packaging & Wholesale', 'Mumbai', 'IN', 'Direct manufacturers, carton mills, print houses, and retail brands collaborating on bulk sourcing and zero-middleman trade.', 'narmada-eco-packaging'),
    ('bengaluru-healthcare-clinics', 'Bengaluru Verified Clinics & Diagnostics Network', 'Healthcare & Medical', 'Bengaluru', 'IN', 'Independent doctors, dental studios, diagnostic labs, and medical equipment vendors in Bengaluru sharing referrals and compliance updates.', 'koramangala-dental-studio'),
    ('dubai-india-trade-logistics', 'Dubai – India Import, Export & Logistics Circle', 'Logistics & Trade', 'Dubai', 'AE', 'Freight forwarders, customs brokers, and exporters moving commercial cargo between GCC ports and Indian industrial hubs.', 'desert-star-logistics')
) AS v(slug, name, industry, city, country, description, founder_slug)
LEFT JOIN business_profiles p ON p.slug = v.founder_slug
ON CONFLICT (slug) DO NOTHING;

INSERT INTO group_members (group_id, profile_id, role)
SELECT g.id, g.created_by_profile_id, 'founder'
FROM business_groups g
WHERE g.created_by_profile_id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO group_threads (group_id, profile_id, thread_type, title, body)
SELECT g.id, p.id, v.thread_type, v.title, v.body
FROM business_groups g
JOIN business_profiles p ON p.id = g.created_by_profile_id
JOIN (VALUES
    ('pune-cnc-manufacturing-guild', 'sourcing_rfq', 'Looking for Hard Anodizing Partner in Bhosari / Pimpri', 'Need reliable Type-III black hard anodizing for 600 aluminium enclosures per month. Direct factory quotes welcome — reply with capacity and turnaround time.'),
    ('mumbai-d2c-packaging-trade', 'announcement', 'Kraft Paper Mill Rate Update & Bulk Group Buying', 'Sharing current 180 GSM virgin kraft board rates for Q4 so smaller D2C brands in Mumbai can pool print runs without paying broker markups.'),
    ('dubai-india-trade-logistics', 'sourcing_rfq', 'Seeking Verified Cold-Storage Warehouse Partner near JNPT / Navi Mumbai', 'Handling weekly perishable imports from Dubai and need a licensed FSSAI cold-room partner near Nhava Sheva for 15-pallet cross-docking.')
) AS v(gslug, thread_type, title, body)
  ON g.slug = v.gslug
WHERE NOT EXISTS (
    SELECT 1 FROM group_threads gt WHERE gt.group_id = g.id AND gt.title = v.title
);
