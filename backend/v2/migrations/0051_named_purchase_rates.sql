-- Extend the account tariff unit check to a quote line identified without a SKU.
-- Existing catalogue, shop operation and material rates retain their units.
ALTER TABLE mf_material_prices DROP CONSTRAINT mf_material_prices_unit_check,
  ADD CONSTRAINT mf_material_prices_unit_check CHECK (
    CASE
      WHEN material_key LIKE 'line:%'
        THEN material_key ~ '^line:(hardware|materials|work):(pcs|pair|set|stock|m2|m):[a-f0-9]{64}$'
             AND split_part(material_key, ':', 3)=unit
      WHEN material_key LIKE 'hardware:%'
        THEN unit IN ('pcs','pair','set','stock','m') AND split_part(material_key, ':', 2)=unit
      WHEN material_key LIKE 'service:pcs:%'
        THEN unit='pcs' AND (
          material_key IN ('service:pcs:manualOpening','service:pcs:drill:z1:6:blind') OR
          material_key ~ '^service:pcs:drill:[1-9][0-9]?([.][0-9]{1,3})?:(blind|through|end)$'
        )
      ELSE unit IN ('m','m2','sheet')
    END
  );
