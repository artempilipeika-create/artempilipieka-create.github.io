-- Optional, private presentation state. No changes to the immutable project history.
CREATE TABLE mf_3d_project_covers (
    project_id uuid PRIMARY KEY REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    product_kind text NOT NULL DEFAULT 'other' CHECK (product_kind IN ('kitchen','wardrobe','coupe','dressing','other')),
    preset text NOT NULL DEFAULT 'auto' CHECK (preset IN ('auto','kitchen','wardrobe','coupe','dressing','other')),
    favorite boolean NOT NULL DEFAULT false,
    scene_version integer,
    preview bytea CHECK (octet_length(preview) <= 245760),
    alternate bytea CHECK (octet_length(alternate) <= 245760),
    CHECK ((scene_version IS NULL) = (preview IS NULL))
);
