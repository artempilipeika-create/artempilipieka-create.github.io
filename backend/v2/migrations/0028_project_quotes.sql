CREATE TABLE mf_3d_sales_quotes (
    quote_id uuid PRIMARY KEY,
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
    number integer NOT NULL CHECK (number > 0),
    variant text NOT NULL CHECK (variant IN ('A', 'B')),
    public_token text NOT NULL UNIQUE CHECK (public_token ~ '^[A-Za-z0-9_-]{43}$'),
    snapshot jsonb NOT NULL,
    is_final boolean NOT NULL,
    pdf bytea NOT NULL,
    view_one bytea NOT NULL,
    view_two bytea NOT NULL,
    render_image bytea,
    created_by uuid NOT NULL REFERENCES mf_users(user_id),
    created_at timestamptz NOT NULL DEFAULT now(),
    accepted_at timestamptz,
    request_id uuid,
    request_hash text,
    CHECK ((request_id IS NULL) = (request_hash IS NULL)),
    UNIQUE (project_id, number),
    UNIQUE (project_id, request_id)
);

CREATE TABLE mf_3d_sales_quote_comments (
    comment_id uuid PRIMARY KEY,
    quote_id uuid NOT NULL REFERENCES mf_3d_sales_quotes(quote_id) ON DELETE CASCADE,
    module_number integer CHECK (module_number > 0),
    text text NOT NULL CHECK (length(text) BETWEEN 1 AND 1600),
    created_at timestamptz NOT NULL DEFAULT now(),
    request_id uuid,
    UNIQUE (quote_id, request_id)
);
CREATE INDEX mf_3d_sales_quote_comments_quote
    ON mf_3d_sales_quote_comments (quote_id, created_at);
