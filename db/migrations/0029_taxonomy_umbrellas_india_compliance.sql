-- 0029: Complete umbrella / sub-umbrella taxonomy sync & India Labour / Statutory compliance proofs.

ALTER TABLE business_proofs
    DROP CONSTRAINT IF EXISTS business_proofs_proof_type_check;

ALTER TABLE business_proofs
    ADD CONSTRAINT business_proofs_proof_type_check CHECK (
        proof_type IN (
            'business_registration',
            'tax_gst_vat_trn',
            'trade_license',
            'labour_licence',
            'shop_establishment_act',
            'factory_industrial_licence',
            'drug_clinical_licence',
            'quality_certification',
            'professional_council_id',
            'storefront_signboard_photo',
            'commercial_premises_proof',
            'export_chamber_membership',
            'award_press_recognition',
            'brochure_catalog_pdf',
            'other_commercial_proof'
        )
    );

ALTER TABLE categories
    ADD COLUMN IF NOT EXISTS is_umbrella        BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS parent_umbrella_id TEXT REFERENCES categories (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS sub_umbrella_name  TEXT,
    ADD COLUMN IF NOT EXISTS country_code       TEXT,
    ADD COLUMN IF NOT EXISTS lane               TEXT NOT NULL DEFAULT 'b2c',
    ADD COLUMN IF NOT EXISTS subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS sub_umbrellas_json JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS categories_parent_umbrella_idx ON categories (parent_umbrella_id);
CREATE INDEX IF NOT EXISTS categories_lane_idx ON categories (lane);
CREATE INDEX IF NOT EXISTS categories_is_umbrella_idx ON categories (is_umbrella);
