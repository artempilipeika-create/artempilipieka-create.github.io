-- Occurrence-scoped changes from the owner's workshop and the released assembly labels.
-- A retry of the same offline edit must not add another issue or undo a later decision.
CREATE TABLE mf_label_worklog (
    release_id uuid NOT NULL REFERENCES mf_label_releases(release_id) ON DELETE CASCADE,
    serial bigint GENERATED ALWAYS AS IDENTITY,
    operation_id uuid NOT NULL,
    target text NOT NULL CHECK (length(target) BETWEEN 3 AND 80),
    entry jsonb NOT NULL CHECK (jsonb_typeof(entry)='object'),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (release_id,operation_id)
);
CREATE INDEX mf_label_worklog_latest ON mf_label_worklog(release_id,target,serial DESC);
