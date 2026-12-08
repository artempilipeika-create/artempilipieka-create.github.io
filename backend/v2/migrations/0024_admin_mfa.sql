ALTER TABLE mf_sessions ADD COLUMN admin_mfa_verified boolean NOT NULL DEFAULT false;

CREATE TABLE mf_admin_mfa (
    user_id uuid PRIMARY KEY REFERENCES mf_users(user_id) ON DELETE CASCADE,
    sealed_secret bytea NOT NULL,
    last_step bigint NOT NULL CHECK (last_step >= 0),
    recovery_hashes text[] NOT NULL
);

CREATE TABLE mf_admin_mfa_setup (
    user_id uuid PRIMARY KEY REFERENCES mf_users(user_id) ON DELETE CASCADE,
    session_id uuid NOT NULL REFERENCES mf_sessions(session_id) ON DELETE CASCADE,
    sealed_secret bytea NOT NULL,
    expires_at timestamptz NOT NULL
);
