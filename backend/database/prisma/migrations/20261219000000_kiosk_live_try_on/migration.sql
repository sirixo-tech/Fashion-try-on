CREATE TABLE "kiosk_live_try_on_sessions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "kiosk_device_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "request_key" VARCHAR(128) NOT NULL,
    "provider_session_id" VARCHAR(128),
    "consent_version" VARCHAR(40) NOT NULL,
    "consent_accepted_at" TIMESTAMPTZ(3) NOT NULL,
    "duration_seconds" INTEGER NOT NULL,
    "recording_object_key" VARCHAR(512),
    "recording_content_type" VARCHAR(80),
    "capability_digest" CHAR(64),
    "recording_expires_at" TIMESTAMPTZ(3),
    "recording_deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kiosk_live_try_on_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "kiosk_live_try_on_sessions_request_key_key" ON "kiosk_live_try_on_sessions"("request_key");
CREATE UNIQUE INDEX "kiosk_live_try_on_sessions_recording_object_key_key" ON "kiosk_live_try_on_sessions"("recording_object_key");
CREATE UNIQUE INDEX "kiosk_live_try_on_sessions_capability_digest_key" ON "kiosk_live_try_on_sessions"("capability_digest");
CREATE INDEX "kiosk_live_try_on_sessions_organization_id_created_at_idx" ON "kiosk_live_try_on_sessions"("organization_id", "created_at");
CREATE INDEX "kiosk_live_try_on_sessions_kiosk_device_id_created_at_idx" ON "kiosk_live_try_on_sessions"("kiosk_device_id", "created_at");
CREATE INDEX "kiosk_live_try_on_sessions_recording_expires_at_idx" ON "kiosk_live_try_on_sessions"("recording_expires_at");
CREATE INDEX "kiosk_live_try_on_sessions_provider_session_id_idx" ON "kiosk_live_try_on_sessions"("provider_session_id");

ALTER TABLE "kiosk_live_try_on_sessions" ADD CONSTRAINT "kiosk_live_try_on_sessions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kiosk_live_try_on_sessions" ADD CONSTRAINT "kiosk_live_try_on_sessions_kiosk_device_id_fkey" FOREIGN KEY ("kiosk_device_id") REFERENCES "kiosk_devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
