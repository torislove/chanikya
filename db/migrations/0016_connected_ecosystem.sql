-- Migration 0016: Connected Business Directory <-> Hosted Website Sync,
-- Mobile & Email OTP Verification, Products with Photos, Sabha Visual Posts, & Guntur Seeds.

ALTER TABLE business_profiles
    ADD COLUMN IF NOT EXISTS business_id       UUID REFERENCES businesses(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS logo_url          TEXT,
    ADD COLUMN IF NOT EXISTS phone_verified    BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS email_verified    BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_business_profiles_business_id
    ON business_profiles (business_id) WHERE business_id IS NOT NULL;

ALTER TABLE store_items
    ADD COLUMN IF NOT EXISTS gallery_urls  JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS sku_code      TEXT,
    ADD COLUMN IF NOT EXISTS delivery_time TEXT,
    ADD COLUMN IF NOT EXISTS warranty_note TEXT,
    ADD COLUMN IF NOT EXISTS highlights    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE business_posts
    ADD COLUMN IF NOT EXISTS photo_url      TEXT,
    ADD COLUMN IF NOT EXISTS linked_item_id UUID REFERENCES store_items(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS contact_verifications (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel            TEXT NOT NULL CHECK (channel IN ('phone', 'email')),
    target             TEXT NOT NULL,
    code_hash          TEXT NOT NULL,
    verification_token TEXT,
    attempts           INT  NOT NULL DEFAULT 0,
    verified           BOOLEAN NOT NULL DEFAULT false,
    expires_at         TIMESTAMPTZ NOT NULL,
    verified_at        TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_verifications_lookup
    ON contact_verifications (channel, target, created_at DESC);

-- Mark existing flagship showcase sites as contact-verified for demo trust completeness
UPDATE business_profiles
SET phone_verified = true,
    email_verified = true,
    phone_verified_at = COALESCE(phone_verified_at, now()),
    email_verified_at = COALESCE(email_verified_at, now())
WHERE slug IN ('deccan-precision-cnc', 'koramangala-dental-studio', 'arjun-mehta-ca', 'narmada-eco-packaging');

-- Seed Connected Guntur Dentist & Spice Exporter into BOTH Directory (businesses) & Website (business_profiles)
DO $$
DECLARE
    v_dental_biz_id UUID;
    v_dental_site_id UUID;
    v_spice_biz_id UUID;
    v_spice_site_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM business_profiles WHERE slug = 'amaravati-dental-guntur') THEN
        INSERT INTO businesses (
            kind, name, name_local, description_owner, category_id, country, admin_area,
            city, suburb, postcode, address_line, landmark, location, phone_e164,
            website, verification_level
        )
        VALUES (
            'business',
            'Amaravati Dental & Implant Centre',
            'అమరావతి డెంటల్ & ఇంప్లాంట్ సెంటర్',
            'NABH-aligned multi-specialty dental clinic in Brodipet, Guntur offering digital X-ray, painless root canals, clear aligners, and titanium dental implants.',
            'dentists',
            'IN',
            'Andhra Pradesh',
            'Guntur',
            'Brodipet',
            '522002',
            '4/7 Brodipet Main Road, Above Lakshmi Diagnostics',
            'Near Arundelpet Signal',
            ST_SetSRID(ST_MakePoint(80.4365, 16.3067), 4326)::geography,
            '+918632245566',
            '/#/b/amaravati-dental-guntur',
            'registry_matched'
        )
        RETURNING id INTO v_dental_biz_id;

        INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary, last_verified_at)
        VALUES (v_dental_biz_id, 'phone', '+918632245566', '+91 863 224 5566', 'direct_verified', 'owner_otp', true, now());

        INSERT INTO business_profiles (
            business_id, slug, trade_name, legal_name, bilingual_name, business_type, entity_archetype,
            category, tagline, about, year_established, team_size, country, state_region, city, suburb,
            postcode, address_line, landmark, lat, lon, service_mode, service_radius_km,
            phone, whatsapp, email, phone_verified, email_verified, phone_verified_at, email_verified_at,
            registry_authority, registry_id, operating_hours, payment_methods,
            extended_details, country_verification, genuineness_accepted, genuineness_statement, verification_level
        )
        VALUES (
            v_dental_biz_id,
            'amaravati-dental-guntur',
            'Amaravati Dental & Implant Centre',
            'Amaravati Dental Healthcare LLP',
            'అమరావతి డెంటల్ & ఇంప్లాంట్ సెంటర్',
            'service_provider',
            'business',
            'Dentists',
            'Digital Implants, Clear Aligners & Painless Root Canals in Brodipet, Guntur',
            'Multi-specialty dental clinic in the heart of Guntur with 3D CBCT scanning, painless microscopic endodontics, pediatric dentistry, and transparent treatment pricing.',
            2017,
            '6-20',
            'IN',
            'Andhra Pradesh',
            'Guntur',
            'Brodipet',
            '522002',
            '4/7 Brodipet Main Road, Above Lakshmi Diagnostics',
            'Near Arundelpet Signal',
            16.3067,
            80.4365,
            'walk_in',
            35,
            '+918632245566',
            '+919848045566',
            'care@amaravatidental.example',
            true,
            true,
            now(),
            now(),
            'Dental Council of India',
            'AP-DCI-2017-4418',
            '{"schedule":"Mon-Sat 09:30 - 20:30 · Sun 10:00 - 13:30"}'::jsonb,
            ARRAY['UPI', 'Cards', 'Cash', 'EMI Available'],
            '{"business_model":"service_provider","certifications":["ISO 9001","DCI Registered"],"amenities":["Walk-in Welcome","Parking Available","Wheelchair Accessible","Online Booking"]}'::jsonb,
            '{"fssai_council":"AP-DCI-2017-4418","languages":"Telugu, English, Hindi"}'::jsonb,
            true,
            'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent, misleading, or prohibited content.',
            'registry_verified'
        )
        RETURNING id INTO v_dental_site_id;

        INSERT INTO store_items (profile_id, title, description, category, price_amount, currency, unit, moq, trade_mode, delivery_time, warranty_note)
        VALUES
            (v_dental_site_id, 'Complete Dental Checkup + Digital X-Ray', 'Full oral screening, digital RVG X-ray, and specialist treatment plan.', 'Diagnostics', 499, 'INR', 'visit', 1, 'b2c', 'Same-day appointment', 'Specialist consultation included'),
            (v_dental_site_id, 'Painless Microscopic Root Canal (Single Sitting)', 'Rotary endodontics with digital apex locator and zirconia crown option.', 'Endodontics', 4500, 'INR', 'tooth', 1, 'b2c', '1-2 visits', '5-year clinical warranty on crown');

        INSERT INTO business_proofs (profile_id, proof_type, title, issuing_authority, reference_number, is_public_on_site, verification_status, notes)
        VALUES (v_dental_site_id, 'professional_council_id', 'Andhra Pradesh Dental Council Clinic Registration', 'AP State Dental Council', 'AP-DCI-2017-4418', true, 'verified', 'Active dental clinic registration in Guntur.');

        INSERT INTO business_posts (profile_id, post_type, title, body, city, country, tags, price_hint, genuineness_confirmed)
        VALUES (v_dental_site_id, 'b2c_offer', 'Sunday Free Orthodontic & Clear Aligner Smile Scan in Guntur', 'Visit our Brodipet clinic this Sunday 10 AM–1:30 PM for a complimentary 3D smile scan and transparent aligner plan. Book directly on WhatsApp with zero agency fees.', 'Guntur', 'IN', ARRAY['dentist', 'guntur', 'aligners', 'brodipet'], 'INR 499 Checkup', true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM business_profiles WHERE slug = 'guntur-spice-exports') THEN
        INSERT INTO businesses (
            kind, name, name_local, description_owner, category_id, country, admin_area,
            city, suburb, postcode, address_line, landmark, location, phone_e164,
            website, verification_level
        )
        VALUES (
            'business',
            'Sri Venkateswara Guntur Chilli & Spice Exports',
            'శ్రీ వెంకటేశ్వర గుంటూరు మిర్చి ఎక్స్‌పోర్ట్స్',
            'Direct APMC Mirchi Yard exporter supplying Teja S17, Byadgi, and Guntur Sannam chillies, cold-ground turmeric, and export-grade spice packs worldwide.',
            (SELECT id FROM categories WHERE id = 'wholesalers' OR name ILIKE '%wholesale%' LIMIT 1),
            'IN',
            'Andhra Pradesh',
            'Guntur',
            'Mirchi Yard',
            '522004',
            'Plot 18, Guntur Agricultural Market Committee (Mirchi Yard)',
            'Near NH-16 Bypass',
            ST_SetSRID(ST_MakePoint(80.4192, 16.2894), 4326)::geography,
            '+918632319900',
            '/#/b/guntur-spice-exports',
            'registry_matched'
        )
        RETURNING id INTO v_spice_biz_id;

        INSERT INTO business_contacts (business_id, type, value, display_value, trust, source, is_primary, last_verified_at)
        VALUES (v_spice_biz_id, 'phone', '+918632319900', '+91 863 231 9900', 'direct_verified', 'owner_otp', true, now());

        INSERT INTO business_profiles (
            business_id, slug, trade_name, bilingual_name, business_type, entity_archetype,
            category, tagline, about, year_established, team_size, country, state_region, city, suburb,
            postcode, address_line, landmark, lat, lon, service_mode, service_radius_km,
            phone, whatsapp, email, phone_verified, email_verified, phone_verified_at, email_verified_at,
            registry_authority, registry_id, operating_hours, payment_methods,
            extended_details, country_verification, genuineness_accepted, genuineness_statement, verification_level
        )
        VALUES (
            v_spice_biz_id,
            'guntur-spice-exports',
            'Sri Venkateswara Guntur Chilli & Spice Exports',
            'శ్రీ వెంకటేశ్వర గుంటూరు మిర్చి ఎక్స్‌పోర్ట్స్',
            'exporter_importer',
            'business',
            'Spices & Agri Exports',
            'Direct Guntur Mirchi Yard Teja S17 & Sannam Red Chilli Wholesale & Global Exports',
            'Farm-direct grading, aflatoxin lab testing, steam sterilization, and container export from Guntur Mirchi Yard to UAE, UK, USA, and Southeast Asia.',
            2008,
            '21-50',
            'IN',
            'Andhra Pradesh',
            'Guntur',
            'Mirchi Yard',
            '522004',
            'Plot 18, Guntur Agricultural Market Committee (Mirchi Yard)',
            'Near NH-16 Bypass',
            16.2894,
            80.4192,
            'global_remote',
            500,
            '+918632319900',
            '+919848131990',
            'exports@gunturspices.example',
            true,
            true,
            now(),
            now(),
            'Spices Board / GSTN',
            '37AABCS9821K1Z4',
            '{"schedule":"Mon-Sat 08:00 - 19:00"}'::jsonb,
            ARRAY['Bank Transfer / NEFT', 'LC / Trade Finance', 'UPI'],
            '{"business_model":"exporter_importer","moq":"500 kg","monthly_capacity":"120 Metric Tons","lead_time":"4-6 business days","certifications":["FSSAI","Spices Board","ISO 22000","HALAL"]}'::jsonb,
            '{"gstin":"37AABCS9821K1Z4","fssai_council":"FSSAI-10119006000412","languages":"Telugu, English, Hindi"}'::jsonb,
            true,
            'I certify that this business is legally active, all contact/registration details and pricing are genuine, and I will not post fraudulent, misleading, or prohibited content.',
            'registry_verified'
        )
        RETURNING id INTO v_spice_site_id;

        INSERT INTO store_items (profile_id, title, description, category, price_amount, currency, unit, moq, trade_mode, delivery_time, warranty_note)
        VALUES
            (v_spice_site_id, 'Guntur Teja S17 Stemless Red Chilli (Export Grade)', '75,000–90,000 SHU, lab-tested moisture <10%, 25 kg vacuum PP bags.', 'Bulk Spices', 215, 'INR', 'kg', 500, 'b2b', '4 days dispatch', 'Lab COA & phytosanitary cert included');
    END IF;
END $$;
