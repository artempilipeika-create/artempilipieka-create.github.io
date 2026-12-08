ALTER TABLE mf_sessions ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX mf_sessions_user_latest ON mf_sessions (user_id, created_at DESC, session_id DESC);

-- Keep the latest issued session for existing customer accounts.
WITH issued AS (
    SELECT s.session_id, row_number() OVER (
        PARTITION BY s.user_id ORDER BY s.created_at DESC, s.session_id DESC
    ) AS position
    FROM mf_sessions s
    JOIN mf_user_roles r ON r.user_id=s.user_id AND r.role='client'
    WHERE NOT EXISTS (
        SELECT 1 FROM mf_user_roles other WHERE other.user_id=s.user_id AND other.role<>'client'
    )
)
UPDATE mf_sessions s SET revoked_at=now()
FROM issued WHERE s.session_id=issued.session_id AND issued.position>1 AND s.revoked_at IS NULL;
