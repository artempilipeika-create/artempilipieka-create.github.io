-- Editable templates belong to an account, independently of any project or order.
CREATE TABLE mf_wardrobe_library (
    id uuid PRIMARY KEY,
    owner_user_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('wardrobe', 'section')),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    design jsonb NOT NULL CHECK (jsonb_typeof(design) = 'object'),
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mf_wardrobe_library_by_owner
    ON mf_wardrobe_library (owner_user_id, kind, updated_at DESC, id);
