-- Keep a byte-for-byte copy of each released set, separately from editable projects.
CREATE TABLE mf_project_assembly_editions (
    version_id uuid PRIMARY KEY REFERENCES mf_3d_project_versions(version_id) ON DELETE CASCADE,
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    project_version integer NOT NULL CHECK (project_version > 0),
    language text NOT NULL,
    pdf bytea NOT NULL,
    UNIQUE (project_id, project_version, language)
);
