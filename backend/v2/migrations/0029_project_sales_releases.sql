CREATE TABLE mf_3d_sales_releases (
    release_id uuid PRIMARY KEY,
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id),
    quote_id uuid NOT NULL REFERENCES mf_3d_sales_quotes(quote_id),
    number integer NOT NULL CHECK (number > 0),
    created_by uuid NOT NULL REFERENCES mf_users(user_id),
    created_at timestamptz NOT NULL DEFAULT now(),
    native_verified boolean NOT NULL,
    archive bytea NOT NULL CHECK (octet_length(archive) > 0),
    archive_sha256 text NOT NULL CHECK (archive_sha256 ~ '^[0-9a-f]{64}$'),
    UNIQUE (project_id,number),
    UNIQUE (quote_id)
);
