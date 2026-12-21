ALTER TABLE mf_wardrobe_library DROP CONSTRAINT mf_wardrobe_library_kind_check;
ALTER TABLE mf_wardrobe_library ADD CONSTRAINT mf_wardrobe_library_kind_check
    CHECK (kind IN ('wardrobe', 'section', 'kitchen'));
