CREATE TABLE "kiosk_photo_booth_results" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "kiosk_device_id" UUID NOT NULL,
  "object_key" VARCHAR(512),
  "content_type" VARCHAR(40),
  "capability_digest" CHAR(64),
  "consent_version" VARCHAR(40) NOT NULL,
  "consent_accepted_at" TIMESTAMPTZ(3) NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "deleted_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kiosk_photo_booth_results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "kiosk_photo_booth_results_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "kiosk_photo_booth_results_kiosk_device_id_fkey" FOREIGN KEY ("kiosk_device_id") REFERENCES "kiosk_devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "kiosk_photo_booth_results_object_key_key" ON "kiosk_photo_booth_results"("object_key");
CREATE UNIQUE INDEX "kiosk_photo_booth_results_capability_digest_key" ON "kiosk_photo_booth_results"("capability_digest");
CREATE INDEX "kiosk_photo_booth_results_expires_at_idx" ON "kiosk_photo_booth_results"("expires_at");
CREATE INDEX "kiosk_photo_booth_results_organization_id_created_at_idx" ON "kiosk_photo_booth_results"("organization_id", "created_at");
