CREATE TABLE "storefront_homepage_drafts" (
    "store_id" UUID NOT NULL,
    "hero_eyebrow" VARCHAR(60) NOT NULL DEFAULT '',
    "hero_title" VARCHAR(100) NOT NULL,
    "hero_description" VARCHAR(240) NOT NULL DEFAULT '',
    "hero_image_url" TEXT,
    "banner_title" VARCHAR(100) NOT NULL DEFAULT '',
    "banner_description" VARCHAR(240) NOT NULL DEFAULT '',
    "banner_image_url" TEXT,
    "featured_product_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "storefront_homepage_drafts_pkey" PRIMARY KEY ("store_id")
);

ALTER TABLE "storefront_homepage_drafts" ADD CONSTRAINT "storefront_homepage_drafts_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
