CREATE SEQUENCE "selfx_store_barcode_prefix_sequence" START WITH 100000;

ALTER TABLE "organizations"
  ADD COLUMN "barcode_prefix" VARCHAR(6) DEFAULT LPAD(
    nextval('selfx_store_barcode_prefix_sequence')::TEXT,
    6,
    '0'
  ),
  ADD COLUMN "barcode_product_sequence" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "organizations_barcode_prefix_key"
  ON "organizations"("barcode_prefix");

WITH numbered_products AS (
  SELECT
    product.id,
    product.organization_id,
    organization.barcode_prefix,
    ROW_NUMBER() OVER (
      PARTITION BY product.organization_id
      ORDER BY product.created_at, product.id
    )::INTEGER AS product_sequence
  FROM "products" AS product
  INNER JOIN "organizations" AS organization
    ON organization.id = product.organization_id
  WHERE product.scope = 'STORE'::"CatalogProductScope"
    AND NOT EXISTS (
      SELECT 1
      FROM "external_product_mappings" AS mapping
      WHERE mapping.organization_id = product.organization_id
        AND mapping.product_id = product.id
        AND mapping.external_variant_id IS NULL
    )
),
barcode_bodies AS (
  SELECT
    id,
    '2' || barcode_prefix || LPAD(product_sequence::TEXT, 5, '0') AS barcode_body
  FROM numbered_products
)
UPDATE "products" AS product
SET "barcode" = barcode_bodies.barcode_body || (
  (
    10 - (
      (
        substring(barcode_bodies.barcode_body FROM 1 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 2 FOR 1)::INTEGER +
        substring(barcode_bodies.barcode_body FROM 3 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 4 FOR 1)::INTEGER +
        substring(barcode_bodies.barcode_body FROM 5 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 6 FOR 1)::INTEGER +
        substring(barcode_bodies.barcode_body FROM 7 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 8 FOR 1)::INTEGER +
        substring(barcode_bodies.barcode_body FROM 9 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 10 FOR 1)::INTEGER +
        substring(barcode_bodies.barcode_body FROM 11 FOR 1)::INTEGER +
        3 * substring(barcode_bodies.barcode_body FROM 12 FOR 1)::INTEGER
      ) % 10
    )
  ) % 10
)::TEXT
FROM barcode_bodies
WHERE product.id = barcode_bodies.id;

WITH product_counts AS (
  SELECT product.organization_id, COUNT(*)::INTEGER AS product_sequence
  FROM "products" AS product
  WHERE product.scope = 'STORE'::"CatalogProductScope"
    AND NOT EXISTS (
      SELECT 1
      FROM "external_product_mappings" AS mapping
      WHERE mapping.organization_id = product.organization_id
        AND mapping.product_id = product.id
        AND mapping.external_variant_id IS NULL
    )
  GROUP BY product.organization_id
)
UPDATE "organizations" AS organization
SET "barcode_product_sequence" = product_counts.product_sequence
FROM product_counts
WHERE organization.id = product_counts.organization_id;
