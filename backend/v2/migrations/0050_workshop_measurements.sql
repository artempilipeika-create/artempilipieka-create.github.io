-- Existing document assignments remain download-only.
ALTER TABLE mf_workshop_documents
    ADD COLUMN allow_measurement boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT mf_files_measure_only CHECK (NOT allow_measurement OR work_type='measure');
CREATE TABLE mf_workshop_measurements (
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    report_id uuid NOT NULL,
    assignment_id uuid NOT NULL,
    source_file uuid NOT NULL,
    author_id uuid NOT NULL REFERENCES mf_users(user_id),
    project_version integer NOT NULL CHECK (project_version > 0),
    measured_size text NOT NULL CHECK (length(measured_size) BETWEEN 1 AND 600),
    comment text NOT NULL CHECK (length(comment) <= 1200),
    photo_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id,report_id),
    FOREIGN KEY(project_id,source_file) REFERENCES mf_project_card_files(project_id,file_id) ON DELETE CASCADE,
    FOREIGN KEY(project_id,photo_id) REFERENCES mf_project_card_files(project_id,file_id) ON DELETE CASCADE
);
CREATE INDEX mf_workshop_measures_date ON mf_workshop_measurements(project_id,created_at DESC);
