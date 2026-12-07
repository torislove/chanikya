CREATE TABLE IF NOT EXISTS sabha_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES business_posts(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    parent_id UUID,
    body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, post_id),
    FOREIGN KEY (parent_id, post_id) REFERENCES sabha_comments(id, post_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS sabha_comments_threads
    ON sabha_comments (post_id, parent_id, created_at DESC, id DESC);
