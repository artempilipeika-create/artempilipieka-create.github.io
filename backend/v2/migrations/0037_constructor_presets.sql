CREATE TABLE mf_constructor_presets (
    id uuid PRIMARY KEY,
    owner_user_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    product text NOT NULL CHECK (product IN ('wardrobe','coupe','dresser','bedside','desk','kitchen')),
    part text NOT NULL CHECK (part IN ('case','joints','hardware')),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    settings jsonb NOT NULL CHECK (jsonb_typeof(settings)='object'),
    preferred boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX mf_preferred_constructor_preset
    ON mf_constructor_presets(owner_user_id,product,part) WHERE preferred;
CREATE INDEX mf_presets_by_owner
    ON mf_constructor_presets(owner_user_id,product,part,updated_at DESC);
