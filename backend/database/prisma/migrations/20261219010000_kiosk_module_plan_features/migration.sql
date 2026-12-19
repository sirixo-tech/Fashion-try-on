-- Existing kiosk plans granted both Garments and Jewellery through rental or
-- management. Preserve that access as the two modules become independent.
UPDATE pricing_plans
SET metadata_json = jsonb_set(
  COALESCE(metadata_json, '{}'::jsonb), '{featureKeys}',
  COALESCE(metadata_json->'featureKeys', '[]'::jsonb) || '"GARMENT_TRY_ON"'::jsonb, true
)
WHERE jsonb_typeof(metadata_json->'featureKeys') = 'array'
  AND (metadata_json->'featureKeys') ?| ARRAY['KIOSK_RENTAL', 'KIOSK_MANAGEMENT']
  AND NOT ((metadata_json->'featureKeys') ? 'GARMENT_TRY_ON');

UPDATE pricing_plans
SET metadata_json = jsonb_set(
  COALESCE(metadata_json, '{}'::jsonb), '{featureKeys}',
  COALESCE(metadata_json->'featureKeys', '[]'::jsonb) || '"JEWELLERY_TRY_ON"'::jsonb, true
)
WHERE jsonb_typeof(metadata_json->'featureKeys') = 'array'
  AND (metadata_json->'featureKeys') ?| ARRAY['KIOSK_RENTAL', 'KIOSK_MANAGEMENT']
  AND NOT ((metadata_json->'featureKeys') ? 'JEWELLERY_TRY_ON');

UPDATE store_subscriptions
SET metadata_json = jsonb_set(
  COALESCE(metadata_json, '{}'::jsonb), '{featureKeys}',
  COALESCE(metadata_json->'featureKeys', '[]'::jsonb) || '"GARMENT_TRY_ON"'::jsonb, true
)
WHERE jsonb_typeof(metadata_json->'featureKeys') = 'array'
  AND (metadata_json->'featureKeys') ?| ARRAY['KIOSK_RENTAL', 'KIOSK_MANAGEMENT']
  AND NOT ((metadata_json->'featureKeys') ? 'GARMENT_TRY_ON');

UPDATE store_subscriptions
SET metadata_json = jsonb_set(
  COALESCE(metadata_json, '{}'::jsonb), '{featureKeys}',
  COALESCE(metadata_json->'featureKeys', '[]'::jsonb) || '"JEWELLERY_TRY_ON"'::jsonb, true
)
WHERE jsonb_typeof(metadata_json->'featureKeys') = 'array'
  AND (metadata_json->'featureKeys') ?| ARRAY['KIOSK_RENTAL', 'KIOSK_MANAGEMENT']
  AND NOT ((metadata_json->'featureKeys') ? 'JEWELLERY_TRY_ON');
