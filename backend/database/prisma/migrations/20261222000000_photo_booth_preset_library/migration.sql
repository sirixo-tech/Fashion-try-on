CREATE TYPE "PhotoBoothPresetCategory" AS ENUM ('FUNNY', 'BACKGROUND', 'FRAME');
CREATE TYPE "PhotoBoothPresetStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "photo_booth_presets" (
  "id" UUID NOT NULL,
  "category" "PhotoBoothPresetCategory" NOT NULL,
  "code" VARCHAR(100) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "description" VARCHAR(240),
  "instructions" TEXT,
  "frame_config" JSONB,
  "thumbnail_storage_key" VARCHAR(512) NOT NULL,
  "status" "PhotoBoothPresetStatus" NOT NULL DEFAULT 'DRAFT',
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_by_user_id" UUID,
  "updated_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "photo_booth_presets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "photo_booth_presets_category_code_key"
  ON "photo_booth_presets"("category", "code");
CREATE INDEX "photo_booth_presets_category_status_sort_order_idx"
  ON "photo_booth_presets"("category", "status", "sort_order");
CREATE INDEX "photo_booth_presets_is_default_category_idx"
  ON "photo_booth_presets"("is_default", "category");
