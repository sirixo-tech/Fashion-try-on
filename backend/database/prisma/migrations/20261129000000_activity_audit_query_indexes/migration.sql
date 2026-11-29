-- Additive query indexes only. No records or existing indexes are changed.
CREATE INDEX "audit_logs_created_at_id_idx" ON "audit_logs" ("created_at" DESC, "id" DESC);
CREATE INDEX "audit_logs_org_created_at_id_idx" ON "audit_logs" ("organization_id", "created_at" DESC, "id" DESC);
CREATE INDEX "audit_logs_action_created_at_id_idx" ON "audit_logs" ("action", "created_at" DESC, "id" DESC);
