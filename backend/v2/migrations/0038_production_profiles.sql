-- A complete snapshot is versioned like a single category, independently for each owner.
ALTER TABLE mf_constructor_presets
    DROP CONSTRAINT mf_constructor_presets_part_check,
    ADD CONSTRAINT mf_constructor_presets_part_check CHECK (part IN ('case','joints','hardware','production'));
