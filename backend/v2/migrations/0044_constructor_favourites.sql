-- Independent personal catalogue references. No changes to projects or defaults.
CREATE TABLE mf_constructor_favourites (
    owner_user_id uuid PRIMARY KEY REFERENCES mf_users(user_id) ON DELETE CASCADE,
    entries jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(entries)='array'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only the last selection of the manager and assigned reviewer is relevant.
CREATE TABLE mf_constructor_review_activity (
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    actor_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    unit_key text NOT NULL CHECK (length(unit_key)<=240),
    version integer NOT NULL,
    active_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(project_id, actor_id)
);
