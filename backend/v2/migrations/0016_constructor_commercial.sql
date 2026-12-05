ALTER TABLE mf_constructor_order_handoffs
    ADD COLUMN hardware_supply text CHECK (hardware_supply IN ('martin_forest', 'partner')),
    ADD COLUMN hardware_note text NOT NULL DEFAULT '' CHECK (length(hardware_note) <= 500);

ALTER TABLE mf_3d_estimates ADD COLUMN selling_snapshot jsonb;
