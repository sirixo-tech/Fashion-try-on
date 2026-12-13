CREATE TABLE "customer_store_launches" (
  "id" UUID NOT NULL PRIMARY KEY,
  "organization_id" UUID NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kind" VARCHAR(20) NOT NULL CHECK ("kind" IN ('PRODUCT', 'COLLECTION')),
  "resource_id" UUID NOT NULL,
  "title" VARCHAR(180) NOT NULL,
  "product_ids" UUID[] NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "customer_cursor" UUID,
  "fanout_completed_at" TIMESTAMPTZ(3)
);
ALTER TABLE "customer_push_devices" ADD COLUMN "supports_store_launches" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "customer_store_launches_organization_id_kind_resource_id_key" ON "customer_store_launches"("organization_id", "kind", "resource_id");
CREATE INDEX "customer_store_launches_fanout_completed_at_created_at_idx" ON "customer_store_launches"("fanout_completed_at", "created_at");
ALTER TABLE "customer_notifications" ALTER COLUMN "run_id" DROP NOT NULL;
ALTER TABLE "customer_notifications" ADD COLUMN "launch_id" UUID REFERENCES "customer_store_launches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "customer_notifications_customer_id_launch_id_key" ON "customer_notifications"("customer_id", "launch_id");
ALTER TABLE "customer_notifications" ADD CONSTRAINT "customer_notifications_source_check" CHECK (
  ("kind" = 'TRY_ON_READY' AND "run_id" IS NOT NULL AND "launch_id" IS NULL) OR
  ("kind" = 'STORE_LAUNCH' AND "run_id" IS NULL AND "launch_id" IS NOT NULL)
);
