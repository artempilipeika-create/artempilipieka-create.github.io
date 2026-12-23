-- Keep owner, optimistic version and the unique preferred row per product.
ALTER TABLE mf_constructor_presets
    DROP CONSTRAINT mf_constructor_presets_part_check,
    ADD CONSTRAINT mf_constructor_presets_part_check CHECK (
        part IN ('case','joints','hardware','production')
        OR (part='modus' AND product IN ('wardrobe','kitchen'))
    );
