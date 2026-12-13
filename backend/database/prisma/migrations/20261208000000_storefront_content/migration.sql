CREATE TABLE "storefront_content" (
    "store_id" UUID NOT NULL,
    "content" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "storefront_content_pkey" PRIMARY KEY ("store_id"),
    CONSTRAINT "storefront_content_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
