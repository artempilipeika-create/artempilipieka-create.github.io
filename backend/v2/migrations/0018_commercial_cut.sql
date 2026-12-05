ALTER TABLE mf_orders ADD COLUMN commercial_cut boolean NOT NULL DEFAULT false;
ALTER TABLE mf_orders ADD CONSTRAINT mf_commercial_cut_self_prepared
    CHECK (NOT commercial_cut OR preparation_mode='self_prepared');

ALTER TABLE mf_constructor_order_handoffs
    ADD COLUMN kind text NOT NULL DEFAULT 'constructor',
    ADD COLUMN calculation_id uuid REFERENCES mf_calculations(calculation_id),
    ALTER COLUMN project_id DROP NOT NULL,
    ALTER COLUMN project_version DROP NOT NULL,
    ALTER COLUMN scene DROP NOT NULL,
    ADD CONSTRAINT mf_handoff_kind CHECK (
        (kind='constructor' AND project_id IS NOT NULL AND project_version IS NOT NULL
         AND scene IS NOT NULL AND calculation_id IS NULL)
        OR (kind='commercial_cut' AND project_id IS NULL AND project_version IS NULL
            AND scene IS NULL AND calculation_id IS NOT NULL AND revision_id IS NOT NULL
            AND sender_id IS NOT NULL AND status<>'draft')
    );
