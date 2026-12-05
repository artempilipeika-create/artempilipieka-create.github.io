ALTER TABLE mf_orders
    ADD COLUMN cut_taken_at timestamptz,
    ADD COLUMN cut_return_reason text CHECK (length(cut_return_reason) BETWEEN 3 AND 1000),
    ADD CONSTRAINT mf_cut_review_only CHECK (commercial_cut OR (cut_taken_at IS NULL AND cut_return_reason IS NULL));

ALTER TABLE mf_constructor_order_handoffs
    DROP CONSTRAINT mf_constructor_order_handoffs_status_check,
    ADD CONSTRAINT mf_constructor_order_handoffs_status_check CHECK (
        status IN ('draft','pending','building','queued','sending','sent','failed','uncertain')
        OR (kind='commercial_cut' AND status='returned'));
