-- Checked native releases are independent of the temporary station queue.
CREATE TABLE mf_label_releases (
    release_id uuid PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES mf_users(user_id),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    source_bytes integer NOT NULL CHECK (source_bytes > 0),
    store text NOT NULL CHECK (store IN ('volume','s3')),
    created_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    revoked_at timestamptz,
    parts jsonb NOT NULL CHECK (jsonb_typeof(parts)='array' AND jsonb_array_length(parts)>0)
);
CREATE INDEX mf_label_releases_owner ON mf_label_releases(owner_id,created_at DESC);
CREATE TABLE mf_label_links (
    digest text PRIMARY KEY,
    release_id uuid NOT NULL REFERENCES mf_label_releases(release_id) ON DELETE CASCADE,
    part_no integer NOT NULL CHECK (part_no>0),
    UNIQUE (release_id,part_no)
);
