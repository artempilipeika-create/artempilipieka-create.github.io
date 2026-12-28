-- Explicit per-document assignments only. No account is granted access by this migration.
CREATE TABLE mf_workshop_documents (
    assignment_id uuid PRIMARY KEY,
    project_id uuid NOT NULL,
    file_id uuid NOT NULL,
    FOREIGN KEY(project_id,file_id) REFERENCES mf_project_card_files(project_id,file_id) ON DELETE CASCADE,
    recipient_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    project_version integer NOT NULL CHECK (project_version > 0),
    work_type text NOT NULL CHECK (work_type IN ('measure','factory','assembly','install')),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(project_id,file_id,recipient_id,work_type)
);
CREATE INDEX mf_workshop_inbox ON mf_workshop_documents(recipient_id,assigned_at DESC);
