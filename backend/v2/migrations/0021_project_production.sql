ALTER TABLE mf_orders
    ADD COLUMN project_production_route text,
    ADD CONSTRAINT mf_project_production_route CHECK (
        project_production_route IS NULL
        OR (project_production_route='cut' AND commercial_cut)
        OR (project_production_route='cut_with_drilling' AND NOT commercial_cut)
    ),
    DROP CONSTRAINT mf_cut_review_only,
    ADD CONSTRAINT mf_cut_review_only CHECK (
        commercial_cut OR project_production_route IS NOT NULL OR (cut_taken_at IS NULL AND cut_return_reason IS NULL)
    );

ALTER TABLE mf_constructor_order_handoffs
    DROP CONSTRAINT mf_handoff_kind,
    ADD CONSTRAINT mf_handoff_kind CHECK (
        (kind='constructor' AND project_id IS NOT NULL AND project_version IS NOT NULL
         AND scene IS NOT NULL AND calculation_id IS NULL)
        OR (kind='commercial_cut' AND (project_id IS NULL)=(project_version IS NULL)
            AND scene IS NULL AND calculation_id IS NOT NULL AND revision_id IS NOT NULL
            AND sender_id IS NOT NULL AND status<>'draft')
    ),
    DROP CONSTRAINT mf_constructor_order_handoffs_status_check,
    ADD CONSTRAINT mf_constructor_order_handoffs_status_check CHECK (
        status IN ('draft','pending','building','queued','sending','sent','failed','uncertain','returned')
    );

CREATE INDEX mf_project_production_orders ON mf_constructor_order_handoffs(project_id, submitted_at DESC)
    WHERE submitted_at IS NOT NULL;
DROP INDEX mf_cut_handoff_revision;
CREATE UNIQUE INDEX mf_review_handoff_revision ON mf_constructor_order_handoffs(revision_id) WHERE revision_id IS NOT NULL;
