-- Attachments belong to the private sales card, not to the exported scene or public quote.
CREATE TABLE mf_project_card_files (
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    file_id uuid NOT NULL,
    uploaded_by uuid NOT NULL REFERENCES mf_users(user_id),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
    media text NOT NULL CHECK (media IN ('image/jpeg','image/png','image/webp','application/pdf')),
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 8388608),
    created_at timestamptz NOT NULL DEFAULT now(),
    removed_at timestamptz,
    PRIMARY KEY (project_id,file_id)
);
CREATE INDEX mf_card_files_by_date ON mf_project_card_files(project_id,created_at DESC);
