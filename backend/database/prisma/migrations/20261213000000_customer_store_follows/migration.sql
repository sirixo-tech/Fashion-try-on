CREATE TABLE "customer_store_follows" (
    "customer_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_store_follows_pkey" PRIMARY KEY ("customer_id", "organization_id"),
    CONSTRAINT "customer_store_follows_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "customer_store_follows_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "customer_store_follows_organization_id_customer_id_idx" ON "customer_store_follows"("organization_id", "customer_id");
