-- 0002: canonical enums.
-- Never invent status strings in application code; extend these types instead.

-- Country is NOT an enum: the product works worldwide.
-- It is stored as ISO 3166-1 alpha-2 (char(2)); the five launch markets are
-- 'IN', 'US', 'GB', 'AU', 'AE'. The UI labels 'GB' as "UK".
-- Deeper modules (metro boxes, postcode rules, registry validators) currently
-- exist for those five; every other ISO country uses generic rules.

CREATE TYPE entity_kind AS ENUM ('business', 'practitioner', 'branch');

CREATE TYPE contact_type AS ENUM ('phone', 'whatsapp', 'email', 'website');

-- 'proxy' is a tracked or forwarded number owned by an aggregator, never shown as direct.
CREATE TYPE contact_trust AS ENUM ('direct_verified', 'proxy', 'unverified');

CREATE TYPE verification_level AS ENUM (
    'indexed',          -- from a dataset only
    'self_listed',      -- owner submitted, not reviewed
    'contact_verified', -- owner controls a listed channel
    'document_checked', -- human reviewed a registry document
    'registry_matched'  -- exact identifier match against a public lookup
);

CREATE TYPE registry_status AS ENUM (
    'active', 'dissolved', 'struck_off', 'suspended',
    'not_found', 'unavailable', 'unknown'
);

CREATE TYPE submission_state AS ENUM (
    'draft', 'submitted', 'in_review', 'needs_info', 'duplicate',
    'contact_verified', 'document_checked', 'registry_matched',
    'rejected', 'suspended'
);

CREATE TYPE moderation_state AS ENUM ('pending', 'approved', 'rejected', 'escalated');

CREATE TYPE media_state AS ENUM (
    'uploaded', 'processing', 'pending_review', 'published', 'rejected', 'deleted'
);

CREATE TYPE claim_state AS ENUM (
    'open', 'under_review', 'approved', 'rejected', 'disputed', 'transferred'
);

CREATE TYPE proof_class AS ENUM (
    'contact_otp', 'domain_control', 'registry_document',
    'storefront_photo', 'professional_membership'
);
