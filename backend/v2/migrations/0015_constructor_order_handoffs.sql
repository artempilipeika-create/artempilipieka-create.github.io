-- A private copy of the exact 3D scene, pinned when the order is prepared.
-- Submission and the dispatch queue are committed in the same transaction.
CREATE TABLE mf_constructor_order_handoffs (
    order_id text PRIMARY KEY REFERENCES mf_orders(order_id),
    project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id),
    project_version integer NOT NULL CHECK (project_version > 0),
    project_name text NOT NULL,
    scene jsonb NOT NULL,
    catalogue_release_id uuid REFERENCES mf_catalogue_releases(release_id),
    revision_id uuid,
    sender_id uuid REFERENCES mf_users(user_id),
    sender_email text,
    sender_name text,
    sender_company text,
    submitted_at timestamptz,
    file_id uuid UNIQUE REFERENCES mf_files(file_id),
    status text NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft','pending','building','queued','sending','sent','failed','uncertain')
    ),
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    lease_id uuid,
    lease_until timestamptz,
    telegram_message_id bigint,
    delivery_error text,
    FOREIGN KEY (revision_id, order_id) REFERENCES mf_order_revisions(revision_id, order_id),
    CHECK ((status = 'draft') = (submitted_at IS NULL)),
    CHECK ((lease_id IS NULL) = (lease_until IS NULL)),
    CHECK ((status IN ('building','sending')) = (lease_id IS NOT NULL)),
    CHECK (status NOT IN ('queued','sending','sent','uncertain') OR file_id IS NOT NULL)
);

CREATE INDEX mf_constructor_archive_date ON mf_constructor_order_handoffs(submitted_at DESC, order_id DESC)
    WHERE submitted_at IS NOT NULL;
CREATE INDEX mf_constructor_dispatch_queue ON mf_constructor_order_handoffs(next_attempt_at, submitted_at)
    WHERE status IN ('pending','queued');
