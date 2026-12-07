INSERT INTO mf_permissions (permission) VALUES ('constructor.assembly.pdf');

CREATE TABLE mf_assembly_order_snapshots (
    order_id text PRIMARY KEY REFERENCES mf_orders(order_id),
    revision_id uuid NOT NULL REFERENCES mf_order_revisions(revision_id),
    project_version integer NOT NULL,
    project_name text NOT NULL,
    scene jsonb NOT NULL
);

CREATE TABLE mf_assembly_native_reports (
    order_id text NOT NULL REFERENCES mf_orders(order_id),
    revision_id uuid NOT NULL REFERENCES mf_order_revisions(revision_id),
    token_digest char(64) NOT NULL,
    expires_at timestamptz NOT NULL DEFAULT (now() + interval '60 days'),
    report jsonb,
    PRIMARY KEY (order_id, revision_id)
);
