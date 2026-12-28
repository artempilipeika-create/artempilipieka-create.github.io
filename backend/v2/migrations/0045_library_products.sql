-- Extend only the type discriminator. Keep existing ids, owners and revisions.
ALTER TABLE mf_wardrobe_library
    ADD CONSTRAINT mf_library_product_kinds
    CHECK (kind IN ('wardrobe', 'section', 'kitchen', 'dresser', 'desk', 'mezzanine', 'module'));
ALTER TABLE mf_wardrobe_library DROP CONSTRAINT mf_wardrobe_library_kind_check;
ALTER TABLE mf_wardrobe_library RENAME CONSTRAINT mf_library_product_kinds TO mf_wardrobe_library_kind_check;
