import "reflect-metadata";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";
import { CustomerStoreLaunchesService } from "./customer-store-launches.service.js";
import { CustomerNotificationsService } from "./customer-notifications.service.js";
import { CustomerPushSender } from "./customer-push.sender.js";
import { MailCrypto } from "../mail/mail-crypto.js";

const url = process.env.CUSTOMER_LAUNCH_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
)
  throw new Error("Disposable local test database required.");
describe.skipIf(!url)("Explicit customer Store launches — PostgreSQL", () => {
  const db = new PrismaClient({
    datasourceUrl: url ?? "postgresql://unused@localhost/unused_test",
  });
  const discovery = new CustomerDiscoveryService(
    db as PrismaService,
    {} as never,
  );
  const service = new CustomerStoreLaunchesService(
    db as PrismaService,
    discovery,
  );
  const stores = [createSelfxId(), createSelfxId()],
    customers = Array.from({ length: 5 }, () => createSelfxId());
  const product = createSelfxId(),
    other = createSelfxId(),
    category = createSelfxId(),
    collection = createSelfxId();
  const actor = createSelfxId();
  beforeAll(async () => {
    vi.stubEnv("SELFX_CUSTOMER_AUTH_ENABLED", "true");
    vi.stubEnv("SELFX_MAIL_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
    vi.stubEnv("SELFX_MAIL_ENCRYPTION_KEY_VERSION", "v1");
    for (const id of stores)
      await db.organization.create({
        data: { id, name: "Store", slug: id, status: "ACTIVE" },
      });
    await db.productCategory.create({
      data: {
        id: category,
        catalogKey: category,
        scope: "STORE",
        organizationId: stores[0]!,
        name: "Tops",
        slug: category,
      },
    });
    for (const id of [product, other])
      await db.product.create({
        data: {
          id,
          catalogKey: id,
          scope: "STORE",
          organizationId: stores[0]!,
          categoryId: category,
          name: "New shirt",
          slug: id,
          active: true,
          vtoEnabled: true,
          audience: "UNISEX",
          garmentIntent: "TOP",
          garmentCategory: "TOP",
          imageUrl: "https://images.example.com/shirt.webp",
        },
      });
    await db.storefrontContent.create({
      data: {
        storeId: stores[0]!,
        content: {
          privatePage: "Do not publish this",
          collections: [
            {
              id: collection,
              title: "Summer collection",
              visible: true,
              productIds: [product],
            },
          ],
        },
      },
    });
    for (const [i, id] of customers.entries()) {
      await db.customer.create({
        data: {
          id,
          displayName: id,
          status: "ACTIVE",
          notifications: i !== 3,
          termsVersion: "test",
          termsAcceptedAt: new Date(),
        },
      });
      if (i !== 4)
        await db.customerStoreFollow.create({
          data: { customerId: id, organizationId: stores[0]! },
        });
    }
  });
  afterAll(async () => {
    await db.customerStoreLaunch.deleteMany({
      where: { organizationId: { in: stores } },
    });
    await db.customer.deleteMany({ where: { id: { in: customers } } });
    await db.storefrontContent.deleteMany({ where: { storeId: stores[0] } });
    await db.product.deleteMany({ where: { id: { in: [product, other] } } });
    await db.productCategory.deleteMany({ where: { id: category } });
    await db.organization.deleteMany({ where: { id: { in: stores } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  it("does not announce ordinary product saves and atomically deduplicates explicit launches", async () => {
    await db.product.update({
      where: { id: product },
      data: { description: "Routine edit" },
    });
    expect(await db.customerStoreLaunch.count()).toBe(0);
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        service.announce(stores[0]!, actor, {
          kind: "PRODUCT",
          resourceId: product,
        }),
      ),
    );
    expect(new Set(results.map((row) => row.id)).size).toBe(1);
    expect(await db.customerStoreLaunch.count()).toBe(1);
    expect(
      (await service.status(stores[0]!, "PRODUCT", product)).announced,
    ).toBe(true);
  });
  it("fans out bounded restart-safe batches only to opted-in followers", async () => {
    await service.processBatch(2);
    expect(await db.customerNotification.count()).toBe(2);
    await service.processBatch(2);
    await service.processBatch(2);
    const rows = await db.customerNotification.findMany({
      select: { customerId: true, kind: true, runId: true },
    });
    expect(rows.map((row) => row.customerId).sort()).toEqual(
      customers.slice(0, 3).sort(),
    );
    expect(
      rows.every((row) => row.kind === "STORE_LAUNCH" && row.runId === null),
    ).toBe(true);
    expect(await db.customerPushDelivery.count()).toBe(0);
  });
  it("replays fanout without duplicates and does not notify later followers", async () => {
    const launch = await db.customerStoreLaunch.findFirstOrThrow();
    await db.customerStoreFollow.create({
      data: { customerId: customers[4]!, organizationId: stores[0]! },
    });
    await db.customerStoreLaunch.update({
      where: { id: launch.id },
      data: { customerCursor: null, fanoutCompletedAt: null },
    });
    await service.processBatch(200);
    expect(await db.customerNotification.count()).toBe(3);
    expect(
      await db.customerNotification.count({
        where: { customerId: customers[4] },
      }),
    ).toBe(0);
  });
  it("queues only compatible devices, keeps look-only clients compatible and cancels retries after unfollow", async () => {
    const crypto = new MailCrypto();
    const sender = {
      configuration: () => ({ projectId: "fake" }),
      send: vi.fn().mockResolvedValue("RETRY"),
    };
    const notifications = new CustomerNotificationsService(
      db as PrismaService,
      crypto,
      sender as unknown as CustomerPushSender,
      service,
    );
    for (const [i, customerId] of customers.slice(1, 3).entries()) {
      const sessionId = createSelfxId();
      await db.customerSession.create({
        data: {
          id: sessionId,
          customerId,
          familyId: createSelfxId(),
          tokenHash: createSelfxId().replaceAll("-", "").padEnd(64, "a"),
          expiresAt: new Date(Date.now() + 86400000),
        },
      });
      await notifications.register(customerId, sessionId, {
        installationId: createSelfxId(),
        token: "synthetic-registration-" + customerId,
        platform: "ANDROID",
        supportsStoreLaunches: i === 0,
      });
    }
    const launch = await service.announce(stores[0]!, actor, {
      kind: "PRODUCT",
      resourceId: other,
    });
    await service.processBatch(200);
    expect(await db.customerPushDelivery.count()).toBe(1);
    expect((await notifications.list(customers[1]!)).data).toEqual([]);
    const inbox = await notifications.list(customers[1]!, undefined, 25, true);
    const item = inbox.data.find(
      (row) =>
        row.kind === "STORE_LAUNCH" &&
        row.target?.type === "PRODUCT" &&
        "productId" in row.target &&
        row.target.productId === other,
    )!;
    expect(item).toBeDefined();
    expect(
      (await notifications.lookup(customers[1]!, item.id)).target,
    ).toMatchObject({ type: "PRODUCT", productId: other });
    await expect(
      notifications.lookup(customers[3]!, item.id),
    ).rejects.toMatchObject({ status: 404 });
    expect(JSON.stringify(inbox)).not.toMatch(
      /tokenCipher|productIds|createdByUserId|privatePage/,
    );
    await notifications.process();
    expect(sender.send).toHaveBeenCalledTimes(1);
    expect(sender.send.mock.calls[0]![1]).toMatchObject({
      kind: "STORE_LAUNCH",
      launch: { title: "New shirt" },
    });
    await db.customerStoreFollow.delete({
      where: {
        customerId_organizationId: {
          customerId: customers[1]!,
          organizationId: stores[0]!,
        },
      },
    });
    await db.customerPushDelivery.updateMany({
      data: { availableAt: new Date(0) },
    });
    await notifications.process();
    expect(sender.send).toHaveBeenCalledTimes(1);
    expect((await db.customerPushDelivery.findFirstOrThrow()).state).toBe(
      "FAILED",
    );
    await db.customer.update({
      where: { id: customers[2]! },
      data: { notifications: false },
    });
    expect(await service.canDeliver(launch.id, customers[2]!)).toBe(false);
    await db.customer.update({
      where: { id: customers[2]! },
      data: { notifications: true },
    });
  });
  it("publishes only the explicitly selected collection name and rechecks follow and resource state", async () => {
    const launch = await service.announce(stores[0]!, actor, {
      kind: "COLLECTION",
      resourceId: collection,
    });
    expect(JSON.stringify(launch)).not.toContain("privatePage");
    expect(await service.canDeliver(launch.id, customers[0]!)).toBe(true);
    await db.customerStoreFollow.delete({
      where: {
        customerId_organizationId: {
          customerId: customers[0]!,
          organizationId: stores[0]!,
        },
      },
    });
    expect(await service.canDeliver(launch.id, customers[0]!)).toBe(false);
    await db.product.update({
      where: { id: product },
      data: { vtoEnabled: false },
    });
    expect(await service.canDeliver(launch.id, customers[2]!)).toBe(false);
    await service.processBatch(200);
    expect(
      await db.customerNotification.count({ where: { launchId: launch.id } }),
    ).toBe(0);
  });
  it("rejects cross-Store and inactive source announcements", async () => {
    await expect(
      service.announce(stores[1]!, actor, {
        kind: "PRODUCT",
        resourceId: other,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await db.organization.update({
      where: { id: stores[0]! },
      data: { status: "SUSPENDED" },
    });
    await expect(
      service.announce(stores[0]!, actor, {
        kind: "PRODUCT",
        resourceId: other,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
