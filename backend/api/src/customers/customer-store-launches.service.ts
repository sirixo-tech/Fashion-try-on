import { Injectable } from "@nestjs/common";
import { Prisma, type CustomerStoreLaunch } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";

type LaunchKind = "PRODUCT" | "COLLECTION";
const retentionMs = 30 * 86400000;

@Injectable()
export class CustomerStoreLaunchesService {
  constructor(
    private readonly db: PrismaService,
    private readonly discovery: CustomerDiscoveryService,
  ) {}
  async status(storeId: string, kind: LaunchKind, resourceId: string) {
    const row = await this.db.customerStoreLaunch.findUnique({
      where: {
        organizationId_kind_resourceId: {
          organizationId: storeId,
          kind,
          resourceId,
        },
      },
    });
    return {
      announced: !!row,
      id: row?.id ?? null,
      createdAt: row?.createdAt ?? null,
    };
  }
  async announce(
    storeId: string,
    actorId: string,
    input: { kind: LaunchKind; resourceId: string },
  ) {
    return this.db.$transaction(async (tx) => {
      const store = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM organizations WHERE id = ${storeId}::uuid AND status = 'ACTIVE' FOR UPDATE`;
      if (!store.length) throw unavailable();
      const existing = await tx.customerStoreLaunch.findUnique({
        where: {
          organizationId_kind_resourceId: { organizationId: storeId, ...input },
        },
      });
      if (existing) return this.summary(existing);
      const source = await this.source(
        storeId,
        input.kind,
        input.resourceId,
        tx,
      );
      if (!source) throw unavailable();
      const row = await tx.customerStoreLaunch.create({
        data: {
          id: createSelfxId(),
          organizationId: storeId,
          ...input,
          title: source.title,
          productIds: source.productIds,
          createdByUserId: actorId,
          expiresAt: new Date(Date.now() + retentionMs),
        },
      });
      return this.summary(row);
    });
  }
  private summary(row: CustomerStoreLaunch) {
    return {
      id: row.id,
      announced: true,
      kind: row.kind,
      resourceId: row.resourceId,
      createdAt: row.createdAt,
    };
  }
  private async source(
    storeId: string,
    kind: string,
    resourceId: string,
    transaction?: Prisma.TransactionClient,
  ) {
    if (kind === "PRODUCT") {
      const [product] = await this.discovery.visibleProductIdentities(
        storeId,
        [resourceId],
        transaction,
      );
      return product ? { title: product.name, productIds: [product.id] } : null;
    }
    if (kind !== "COLLECTION") return null;
    const db = transaction ?? this.db;
    const rows = await db.$queryRaw<
      { content: Prisma.JsonValue }[]
    >`SELECT content FROM storefront_content WHERE store_id = ${storeId}::uuid ${transaction ? Prisma.sql`FOR SHARE` : Prisma.empty}`;
    const content = rows[0]?.content as
      | {
          collections?: Array<{
            id?: string;
            title?: string;
            visible?: boolean;
            productIds?: string[];
          }>;
        }
      | undefined;
    const collection = Array.isArray(content?.collections)
      ? content.collections.find(
          (row) => row.id === resourceId && row.visible === true,
        )
      : null;
    if (
      !collection ||
      typeof collection.title !== "string" ||
      !collection.title.trim() ||
      !Array.isArray(collection.productIds)
    )
      return null;
    const products = await this.discovery.visibleProductIdentities(
      storeId,
      collection.productIds
        .filter((id): id is string => typeof id === "string")
        .slice(0, 200),
      transaction,
    );
    return products.length
      ? {
          title: collection.title.slice(0, 180),
          productIds: products.map((row) => row.id),
        }
      : null;
  }
  async available(launch: CustomerStoreLaunch) {
    const store = await this.db.organization.findFirst({
      where: { id: launch.organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    const source =
      store && launch.expiresAt > new Date()
        ? await this.source(
            launch.organizationId,
            launch.kind,
            launch.resourceId,
          )
        : null;
    return !!source?.productIds.some((id) => launch.productIds.includes(id));
  }
  async canDeliver(launchId: string, customerId: string) {
    const launch = await this.db.customerStoreLaunch.findUnique({
      where: { id: launchId },
    });
    if (!launch || !(await this.available(launch))) return false;
    return !!(await this.db.customerStoreFollow.findFirst({
      where: {
        organizationId: launch.organizationId,
        customerId,
        createdAt: { lte: launch.createdAt },
        customer: { status: "ACTIVE", notifications: true },
      },
      select: { customerId: true },
    }));
  }
  async processBatch(batchSize = 200) {
    const size = Math.max(1, Math.min(200, batchSize));
    return this.db.$transaction(async (tx) => {
      const [candidate] = await tx.$queryRaw<
        { id: string; organization_id: string }[]
      >`SELECT id, organization_id FROM customer_store_launches
        WHERE fanout_completed_at IS NULL AND expires_at > CURRENT_TIMESTAMP ORDER BY created_at, id LIMIT 1`;
      if (!candidate) return false;
      // Match merchant mutation/purge lock order: Store before launch event.
      const stores = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM organizations WHERE id = ${candidate.organization_id}::uuid FOR SHARE SKIP LOCKED`;
      if (!stores.length) return false;
      const claimed = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM customer_store_launches WHERE id = ${candidate.id}::uuid AND fanout_completed_at IS NULL FOR UPDATE SKIP LOCKED`;
      if (!claimed.length) return false;
      const launch = await tx.customerStoreLaunch.findUniqueOrThrow({
        where: { id: candidate.id },
      });
      const source = await this.source(
        launch.organizationId,
        launch.kind,
        launch.resourceId,
        tx,
      );
      if (!source?.productIds.some((id) => launch.productIds.includes(id))) {
        await tx.customerStoreLaunch.update({
          where: { id: launch.id },
          data: { fanoutCompletedAt: new Date() },
        });
        return true;
      }
      const followers = await tx.customerStoreFollow.findMany({
        where: {
          organizationId: launch.organizationId,
          createdAt: { lte: launch.createdAt },
          ...(launch.customerCursor
            ? { customerId: { gt: launch.customerCursor } }
            : {}),
          customer: { status: "ACTIVE", notifications: true },
        },
        orderBy: { customerId: "asc" },
        take: size,
      });
      if (followers.length) {
        const owners = followers.map((row) => row.customerId);
        await tx.customerNotification.createMany({
          data: owners.map((customerId) => ({
            id: createSelfxId(),
            customerId,
            launchId: launch.id,
            kind: "STORE_LAUNCH",
            expiresAt: launch.expiresAt,
          })),
          skipDuplicates: true,
        });
        const notifications = await tx.customerNotification.findMany({
          where: { launchId: launch.id, customerId: { in: owners } },
          select: { id: true, customerId: true },
        });
        const devices = await tx.customerPushDevice.findMany({
          where: {
            customerId: { in: owners },
            supportsStoreLaunches: true,
            customer: { status: "ACTIVE", notifications: true },
            session: { revokedAt: null, expiresAt: { gt: new Date() } },
          },
          select: { id: true, customerId: true },
        });
        const byOwner = new Map(
          notifications.map((row) => [row.customerId, row.id]),
        );
        if (devices.length)
          await tx.customerPushDelivery.createMany({
            data: devices.map((device) => ({
              id: createSelfxId(),
              notificationId: byOwner.get(device.customerId)!,
              deviceId: device.id,
            })),
            skipDuplicates: true,
          });
      }
      await tx.customerStoreLaunch.update({
        where: { id: launch.id },
        data: {
          customerCursor: followers.at(-1)?.customerId ?? launch.customerCursor,
          ...(followers.length < size ? { fanoutCompletedAt: new Date() } : {}),
        },
      });
      return true;
    });
  }
}
function unavailable() {
  return new ApiErrorException(
    404,
    "STORE_LAUNCH_UNAVAILABLE",
    "Choose an active product or a saved visible collection with active Store products.",
  );
}
