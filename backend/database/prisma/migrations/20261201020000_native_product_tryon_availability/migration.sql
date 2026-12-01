UPDATE "products" AS product
SET "vto_enabled" = product."active"
WHERE product."scope" = 'STORE'::"CatalogProductScope"
  AND NOT EXISTS (
    SELECT 1
    FROM "external_product_mappings" AS mapping
    WHERE mapping."organization_id" = product."organization_id"
      AND mapping."product_id" = product."id"
      AND mapping."external_variant_id" IS NULL
  );
