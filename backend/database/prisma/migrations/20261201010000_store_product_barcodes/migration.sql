CREATE SEQUENCE "selfx_native_product_barcode_sequence";

ALTER TABLE "products"
  ADD COLUMN "barcode" VARCHAR(12);

UPDATE "products" AS product
SET "barcode" = LPAD(
  nextval('selfx_native_product_barcode_sequence')::TEXT,
  12,
  '0'
)
WHERE product."scope" = 'STORE'::"CatalogProductScope"
  AND NOT EXISTS (
    SELECT 1
    FROM "external_product_mappings" AS mapping
    WHERE mapping."organization_id" = product."organization_id"
      AND mapping."product_id" = product."id"
      AND mapping."external_variant_id" IS NULL
  );

CREATE UNIQUE INDEX "products_barcode_key" ON "products"("barcode");
