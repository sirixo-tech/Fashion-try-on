ALTER TABLE "kiosk_try_on_runs"
  ADD COLUMN "product_name_snapshot" VARCHAR(180),
  ADD COLUMN "product_barcode_snapshot" VARCHAR(13),
  ADD COLUMN "product_store_name_snapshot" VARCHAR(180);

ALTER TABLE "try_on_looks"
  ADD COLUMN "product_name_snapshot" VARCHAR(180),
  ADD COLUMN "product_barcode_snapshot" VARCHAR(13),
  ADD COLUMN "product_store_name_snapshot" VARCHAR(180);
