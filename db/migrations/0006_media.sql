-- 0006: owner media and the moderation queue.
-- Images are owner-supplied or openly licensed only. Never scraped, never hotlinked.

CREATE TABLE media (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id      uuid NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
    submission_id    uuid REFERENCES submissions (id) ON DELETE SET NULL,
    object_key       text NOT NULL UNIQUE,
    content_type     text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    bytes            integer NOT NULL CHECK (bytes > 0 AND bytes <= 5242880),
    width            integer CHECK (width IS NULL OR width > 0),
    height           integer CHECK (height IS NULL OR height > 0),
    phash            text,
    state            media_state NOT NULL DEFAULT 'uploaded',
    exif_stripped    boolean NOT NULL DEFAULT false,
    licence_granted_at timestamptz,
    licence_scope    text NOT NULL DEFAULT 'display_non_exclusive',
    moderation_note  text,
    uploaded_by_hash text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    deleted_at       timestamptz,
    CONSTRAINT media_exif_required_before_publish CHECK (
        state <> 'published' OR exif_stripped
    )
);

COMMENT ON COLUMN media.object_key IS 'Opaque key in our own object storage. No hotlinking, no public bucket listing.';

CREATE INDEX media_business_idx ON media (business_id, state);
CREATE INDEX media_state_idx ON media (state, created_at);

CREATE TABLE moderation_queue (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_type  text NOT NULL CHECK (subject_type IN ('media', 'submission', 'proof', 'claim', 'dispute')),
    subject_id    uuid NOT NULL,
    state         moderation_state NOT NULL DEFAULT 'pending',
    priority      smallint NOT NULL DEFAULT 100,
    assigned_to   text,
    decision_note text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    decided_at    timestamptz,
    UNIQUE (subject_type, subject_id)
);

CREATE INDEX moderation_queue_pending_idx ON moderation_queue (state, priority, created_at);
