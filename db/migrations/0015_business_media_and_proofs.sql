-- Migration 0015: Business Photo Gallery (Up to 50 Photos) & Commercial Business Proofs of Any Kind
-- Strictly commercial assets only: personal identity numbers and bank details remain refused at API layer.

CREATE TABLE IF NOT EXISTS business_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    category        TEXT NOT NULL DEFAULT 'products_catalog'
                    CHECK (category IN (
                        'logo',
                        'cover',
                        'storefront_exterior',
                        'interior_workspace',
                        'products_catalog',
                        'factory_equipment',
                        'completed_work',
                        'team',
                        'certificates_awards'
                    )),
    caption         TEXT,
    image_url       TEXT NOT NULL,
    mime_type       TEXT NOT NULL DEFAULT 'image/webp',
    file_size_bytes INT  NOT NULL DEFAULT 0,
    sort_order      INT  NOT NULL DEFAULT 0,
    is_cover        BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_photos_profile
    ON business_photos (profile_id, is_cover DESC, sort_order ASC, created_at DESC);

CREATE TABLE IF NOT EXISTS business_proofs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    proof_type          TEXT NOT NULL DEFAULT 'other_commercial_proof'
                        CHECK (proof_type IN (
                            'business_registration',
                            'tax_gst_vat_trn',
                            'trade_license',
                            'quality_certification',
                            'professional_council_id',
                            'storefront_signboard_photo',
                            'commercial_premises_proof',
                            'export_chamber_membership',
                            'award_press_recognition',
                            'brochure_catalog_pdf',
                            'other_commercial_proof'
                        )),
    title               TEXT NOT NULL,
    issuing_authority   TEXT,
    reference_number    TEXT,
    file_url            TEXT,
    mime_type           TEXT,
    is_public_on_site   BOOLEAN NOT NULL DEFAULT true,
    verification_status TEXT NOT NULL DEFAULT 'submitted'
                        CHECK (verification_status IN ('submitted', 'verified', 'needs_update')),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_proofs_profile
    ON business_proofs (profile_id, created_at DESC);

-- Seed verified commercial proofs for existing showcase businesses (idempotent)
INSERT INTO business_proofs (
    profile_id, proof_type, title, issuing_authority, reference_number,
    is_public_on_site, verification_status, notes
)
SELECT bp.id, 'tax_gst_vat_trn', 'Active GST Registration Certificate', 'GSTN India', '27AABCD1234F1Z5',
       true, 'verified', 'Verified public GSTIN for Pune manufacturing facility.'
FROM business_profiles bp
WHERE bp.slug = 'deccan-precision-cnc'
  AND NOT EXISTS (
      SELECT 1 FROM business_proofs pr WHERE pr.profile_id = bp.id AND pr.reference_number = '27AABCD1234F1Z5'
  );

INSERT INTO business_proofs (
    profile_id, proof_type, title, issuing_authority, reference_number,
    is_public_on_site, verification_status, notes
)
SELECT bp.id, 'quality_certification', 'ISO 9001:2015 Quality Management Certificate', 'TUV India', 'ISO-9001-2025-DP88',
       true, 'verified', 'Audited precision CNC machining quality system.'
FROM business_profiles bp
WHERE bp.slug = 'deccan-precision-cnc'
  AND NOT EXISTS (
      SELECT 1 FROM business_proofs pr WHERE pr.profile_id = bp.id AND pr.reference_number = 'ISO-9001-2025-DP88'
  );

INSERT INTO business_proofs (
    profile_id, proof_type, title, issuing_authority, reference_number,
    is_public_on_site, verification_status, notes
)
SELECT bp.id, 'professional_council_id', 'ICAI Chartered Accountant Practice Certificate', 'ICAI', 'ICAI-M-192844',
       true, 'verified', 'Active Chartered Accountant practice certificate.'
FROM business_profiles bp
WHERE bp.slug = 'arjun-mehta-ca'
  AND NOT EXISTS (
      SELECT 1 FROM business_proofs pr WHERE pr.profile_id = bp.id AND pr.reference_number = 'ICAI-M-192844'
  );

INSERT INTO business_proofs (
    profile_id, proof_type, title, issuing_authority, reference_number,
    is_public_on_site, verification_status, notes
)
SELECT bp.id, 'trade_license', 'DMCC Commercial Trade License', 'DMCC Dubai', 'DMCC-889241',
       true, 'verified', 'Active Dubai trading & solar logistics license.'
FROM business_profiles bp
WHERE bp.slug = 'gulf-solar-trading'
  AND NOT EXISTS (
      SELECT 1 FROM business_proofs pr WHERE pr.profile_id = bp.id AND pr.reference_number = 'DMCC-889241'
  );

-- Seed exact coordinates & landmarks on demo sites if not yet set
UPDATE business_profiles
SET lat = COALESCE(lat, 18.6298),
    lon = COALESCE(lon, 73.8475),
    state_region = COALESCE(state_region, 'Maharashtra'),
    landmark = COALESCE(landmark, 'Near Bhosari MIDC Sector 7 Gate'),
    extended_details = CASE WHEN extended_details = '{}'::jsonb THEN
      '{"business_model":"manufacturer","moq":"25 pcs","monthly_capacity":"12,000 machined parts/month","lead_time":"5-7 business days","certifications":["ISO 9001","IATF 16949"]}'::jsonb
      ELSE extended_details END,
    country_verification = CASE WHEN country_verification = '{}'::jsonb THEN
      '{"gstin":"27AABCD1234F1Z5","udyam":"UDYAM-MH-26-0041928","languages":"English, Hindi, Marathi"}'::jsonb
      ELSE country_verification END
WHERE slug = 'deccan-precision-cnc';

UPDATE business_profiles
SET lat = COALESCE(lat, 12.9716),
    lon = COALESCE(lon, 77.5946),
    state_region = COALESCE(state_region, 'Karnataka'),
    landmark = COALESCE(landmark, 'Indiranagar 100 Feet Road')
WHERE slug = 'kaveri-organic-spices';

UPDATE business_profiles
SET lat = COALESCE(lat, 19.0760),
    lon = COALESCE(lon, 72.8777),
    state_region = COALESCE(state_region, 'Maharashtra'),
    entity_archetype = 'freelancer_pro',
    landmark = COALESCE(landmark, 'Bandra Kurla Complex (BKC)')
WHERE slug = 'arjun-mehta-ca';

UPDATE business_profiles
SET lat = COALESCE(lat, 25.0700),
    lon = COALESCE(lon, 55.1403),
    state_region = COALESCE(state_region, 'Dubai'),
    landmark = COALESCE(landmark, 'JLT Cluster I, Almas Tower District'),
    bilingual_name = COALESCE(bilingual_name, 'الخليج للتجارة الشمسية')
WHERE slug = 'gulf-solar-trading';
