CREATE TABLE mf_activity_minutes (
    minute timestamptz NOT NULL,
    visitor_id uuid NOT NULL,
    user_id uuid REFERENCES mf_users ON DELETE CASCADE,
    session_id uuid,
    section text NOT NULL CHECK (section IN ('site', 'account', 'constructor', 'staff')),
    last_seen_at timestamptz NOT NULL,
    PRIMARY KEY (minute, visitor_id),
    CHECK ((user_id IS NULL) = (session_id IS NULL))
);
CREATE INDEX mf_activity_minutes_user ON mf_activity_minutes (user_id, minute DESC)
    WHERE user_id IS NOT NULL;

CREATE TABLE mf_activity_actions (
    at timestamptz NOT NULL DEFAULT statement_timestamp(),
    user_id uuid NOT NULL REFERENCES mf_users ON DELETE CASCADE,
    project_id uuid NOT NULL,
    action text NOT NULL CHECK (action IN (
        'project_opened', 'pdf', 'excel', 'bazis', 'photo_requested', 'photo_ready', 'photo_failed', 'photo_downloaded'
    )),
    occurrence uuid NOT NULL,
    UNIQUE (user_id, action, occurrence)
);
CREATE INDEX mf_activity_actions_date ON mf_activity_actions (at);
CREATE INDEX mf_activity_actions_user ON mf_activity_actions (user_id, at DESC);
CREATE INDEX mf_activity_audit_recent ON mf_audit (created_at DESC, actor_user_id)
    WHERE action IN ('3d.project.created', '3d.project.updated', '3d.project.duplicated');
