import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import {
  CustomerDiscoveryService,
  type DiscoveryProduct,
} from "./customer-discovery.service.js";
import { DEMO_PRODUCTS } from "./customer-demo-catalog.js";

type SavedProduct =
  | ((typeof DEMO_PRODUCTS)[number] & { source: "DEMO"; tryOnAvailable: true })
  | (DiscoveryProduct & { storeId: string });

// Customer preferences only: these relationships grant no Store membership or credits.
@Injectable()
export class CustomerCatalogActionsService {
  constructor(
    private readonly db: PrismaService,
    private readonly discovery: CustomerDiscoveryService,
  ) {}

  async following(customerId: string) {
    const rows = await this.db.customerStoreFollow.findMany({
      where: { customerId },
      select: { organizationId: true },
      orderBy: { organizationId: "asc" },
    });
    return { storeIds: rows.map((row) => row.organizationId) };
  }
  async follow(customerId: string, storeId: string) {
    return this.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, customerId);
      const stores = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM organizations WHERE id = ${storeId}::uuid AND status = 'ACTIVE' FOR SHARE`;
      if (!stores.length) throw unavailable();
      await tx.customerStoreFollow.upsert({
        where: {
          customerId_organizationId: { customerId, organizationId: storeId },
        },
        create: { customerId, organizationId: storeId },
        update: {},
      });
      return { storeId, following: true };
    });
  }
  async unfollow(customerId: string, storeId: string) {
    return this.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, customerId);
      await tx.customerStoreFollow.deleteMany({
        where: { customerId, organizationId: storeId },
      });
      return { storeId, following: false };
    });
  }

  async saved(customerId: string) {
    const saved = await this.db.customerSavedGarment.findMany({
      where: { customerId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    const products = await this.discovery.productsByIds(
      saved
        .filter((row) => row.source === "STORE")
        .map((row) => row.sourceItemId),
    );
    const byId = new Map(products.map((product) => [product.id, product]));
    return {
      items: saved
        .map((row) => ({
          source: row.source,
          id: row.sourceItemId,
          createdAt: row.createdAt,
          product:
            row.source === "DEMO"
              ? this.sample(row.sourceItemId)
              : byId.get(row.sourceItemId)?.store?.id === row.organizationId
                ? this.storeProduct(byId.get(row.sourceItemId)!)
                : null,
        }))
        .filter((row) => row.product != null),
    };
  }
  async save(
    customerId: string,
    input: { source: "DEMO" | "STORE"; id: string },
  ) {
    return this.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, customerId);
      let product: SavedProduct;
      if (input.source === "DEMO") {
        const sample = this.sample(input.id);
        if (!sample) throw unavailable();
        product = sample;
      } else {
        const [visible] = await this.discovery.productsByIds([input.id], tx);
        if (!visible) throw unavailable();
        product = this.storeProduct(visible);
      }
      const row = await tx.customerSavedGarment.upsert({
        where: {
          customerId_source_sourceItemId: {
            customerId,
            source: input.source,
            sourceItemId: input.id,
          },
        },
        create: {
          id: createSelfxId(),
          customerId,
          source: input.source,
          sourceItemId: input.id,
          organizationId: product.source === "STORE" ? product.store!.id : null,
        },
        update: {},
      });
      return {
        saved: true,
        item: {
          source: row.source,
          id: row.sourceItemId,
          createdAt: row.createdAt,
          product,
        },
      };
    });
  }
  async remove(customerId: string, source: string, id: string) {
    if (source !== "DEMO" && source !== "STORE")
      throw new ApiErrorException(
        400,
        "SAVED_GARMENT_INVALID",
        "Choose a saved garment.",
      );
    await this.db.customerSavedGarment.deleteMany({
      where: { customerId, source, sourceItemId: id },
    });
    return { saved: false };
  }
  private storeProduct(product: DiscoveryProduct) {
    return { ...product, storeId: product.store!.id };
  }
  private sample(id: string) {
    const product = DEMO_PRODUCTS.find((row) => row.id === id);
    return product
      ? { ...product, source: "DEMO" as const, tryOnAvailable: true as const }
      : null;
  }
  private async lockCustomer(tx: Prisma.TransactionClient, customerId: string) {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM customers WHERE id = ${customerId}::uuid AND status = 'ACTIVE' FOR UPDATE`;
    if (!rows.length)
      throw new ApiErrorException(
        401,
        "CUSTOMER_UNAUTHORIZED",
        "Please sign in again.",
      );
  }
}
function unavailable() {
  return new ApiErrorException(
    404,
    "CUSTOMER_PRODUCT_NOT_FOUND",
    "This product or Store is no longer available.",
  );
}
