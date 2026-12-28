-- Immutable stock identities. Hiding an entry never detaches it from saved projects.
CREATE TABLE mf_personal_materials (
    variant_id uuid PRIMARY KEY,
    owner_user_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    card jsonb NOT NULL CHECK (jsonb_typeof(card) = 'object'),
    photo bytea CHECK (octet_length(photo) <= 524288),
    texture bytea CHECK (octet_length(texture) <= 2097152),
    archived boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mf_personal_materials_owner ON mf_personal_materials(owner_user_id, archived, created_at DESC);
