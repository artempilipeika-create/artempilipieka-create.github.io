-- Preserve existing sheet, glass and edging prices. New hardware rows carry the
-- purchase unit in the key too, so a pair cannot shadow a single-piece price.
ALTER TABLE mf_material_prices DROP CONSTRAINT mf_material_prices_unit_check,
  ADD CONSTRAINT mf_material_prices_unit_check CHECK (
    CASE WHEN material_key LIKE 'hardware:%'
      THEN unit IN ('pcs','pair','set','stock','m') AND split_part(material_key, ':', 2)=unit
      ELSE unit IN ('m','m2','sheet')
    END
  );
