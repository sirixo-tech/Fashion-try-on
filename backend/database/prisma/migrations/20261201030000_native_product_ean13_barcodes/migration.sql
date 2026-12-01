ALTER TABLE "products"
  ALTER COLUMN "barcode" TYPE VARCHAR(13);

UPDATE "products"
SET "barcode" = "barcode" || (
  (
    10 - (
      (
        substring("barcode" FROM 1 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 2 FOR 1)::INTEGER +
        substring("barcode" FROM 3 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 4 FOR 1)::INTEGER +
        substring("barcode" FROM 5 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 6 FOR 1)::INTEGER +
        substring("barcode" FROM 7 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 8 FOR 1)::INTEGER +
        substring("barcode" FROM 9 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 10 FOR 1)::INTEGER +
        substring("barcode" FROM 11 FOR 1)::INTEGER +
        3 * substring("barcode" FROM 12 FOR 1)::INTEGER
      ) % 10
    )
  ) % 10
)::TEXT
WHERE "barcode" ~ '^\d{12}$';
