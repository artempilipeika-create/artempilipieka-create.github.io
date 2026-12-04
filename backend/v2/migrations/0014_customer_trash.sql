ALTER TABLE mf_users ADD COLUMN archived_at timestamptz;

DROP INDEX mf_users_email_unique;
CREATE UNIQUE INDEX mf_users_email_unique ON mf_users (lower(email))
    WHERE email IS NOT NULL AND archived_at IS NULL;
