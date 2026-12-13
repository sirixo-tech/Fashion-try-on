ALTER TABLE "storefront_homepage_drafts" ADD COLUMN "banner_image_storage_key" TEXT;

CREATE TABLE "storefront_homepage_assets" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "content_type" VARCHAR(32) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "storefront_homepage_assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "storefront_homepage_assets_storage_key_key" ON "storefront_homepage_assets"("storage_key");
CREATE INDEX "storefront_homepage_assets_organization_id_idx" ON "storefront_homepage_assets"("organization_id");
ALTER TABLE "storefront_homepage_assets" ADD CONSTRAINT "storefront_homepage_assets_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
