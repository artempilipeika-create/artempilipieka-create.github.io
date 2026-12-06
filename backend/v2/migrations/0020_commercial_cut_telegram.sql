INSERT INTO mf_users(user_id,account_status) VALUES ('ae34cd88-d7ae-4402-baf0-46c47fb11fde','disabled');

ALTER TABLE mf_constructor_order_handoffs
    ADD COLUMN cut_uncertain_retried boolean NOT NULL DEFAULT false,
    ADD COLUMN cut_return_prompt_id bigint;

CREATE UNIQUE INDEX mf_cut_handoff_revision ON mf_constructor_order_handoffs(revision_id)
    WHERE kind='commercial_cut';

CREATE TABLE mf_cut_excel_delivery (
    order_id text NOT NULL,
    revision_id uuid NOT NULL,
    file_id uuid NOT NULL REFERENCES mf_files(file_id),
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sending','sent','failed','uncertain')),
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    lease_id uuid,
    lease_until timestamptz,
    telegram_message_id bigint,
    uncertain_retried boolean NOT NULL DEFAULT false,
    PRIMARY KEY (revision_id,file_id),
    FOREIGN KEY (revision_id,order_id) REFERENCES mf_order_revisions(revision_id,order_id),
    CHECK ((lease_id IS NULL) = (lease_until IS NULL)),
    CHECK ((status='sending') = (lease_id IS NOT NULL))
);

CREATE INDEX mf_cut_excel_delivery_queue ON mf_cut_excel_delivery(next_attempt_at) WHERE status='queued';
