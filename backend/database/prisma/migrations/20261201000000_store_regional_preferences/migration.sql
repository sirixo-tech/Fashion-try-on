ALTER TABLE "organizations"
  ADD COLUMN "catalog_currency" VARCHAR(3),
  ADD COLUMN "regional_date_format" VARCHAR(4) NOT NULL DEFAULT 'AUTO',
  ADD COLUMN "regional_time_format" VARCHAR(4) NOT NULL DEFAULT 'AUTO';
