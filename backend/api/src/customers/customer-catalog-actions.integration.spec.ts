import "reflect-metadata";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";
import { CustomerCatalogActionsService } from "./customer-catalog-actions.service.js";

const url = process.env.CATALOG_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
)
  throw new Error("Disposable local test database required.");
describe.skipIf(!url)("Customer catalogue actions — PostgreSQL", () => {
  const db = new PrismaClient({
    datasourceUrl: url ?? "postgresql://unused@localhost/unused_test",
  });
  const discovery = new CustomerDiscoveryService(
    db as PrismaService,
    { createReadUrl: () => "https://assets.example.com/signed" } as never,
  );
  const actions = new CustomerCatalogActionsService(
    db as PrismaService,
    discovery,
  );
  const owners = [createSelfxId(), createSelfxId()],
    stores = [createSelfxId(), createSelfxId()];
  const category = createSelfxId(),
    product = createSelfxId(),
    foreign = createSelfxId();
  beforeAll(async () => {
    for (const id of owners)
      await db.customer.create({
        data: {
          id,
          displayName: "Synthetic",
          status: "ACTIVE",
          termsVersion: "test",
          termsAcceptedAt: new Date(),
        },
      });
    for (const id of stores)
      await db.organization.create({
        data: { id, name: id, slug: id, status: "ACTIVE" },
      });
    await db.productCategory.create({
      data: {
        id: category,
        catalogKey: category,
        scope: "STORE",
        organizationId: stores[0]!,
        name: "Tops",
        slug: category,
        active: true,
      },
    });
    for (const id of [product, foreign])
      await db.product.create({
        data: {
          id,
          catalogKey: id,
          organizationId: id === foreign ? stores[1]! : stores[0]!,
          scope: "STORE",
          categoryId: category,
          name: "Shirt",
          slug: id,
          productVertical: "GARMENT",
          garmentIntent: "TOP",
          garmentCategory: "TOP",
          audience: "UNISEX",
          active: true,
          vtoEnabled: true,
          imageUrl: "https://images.example.com/ring.webp",
        },
      });
  });
  afterAll(async () => {
    await db.customerStoreFollow.deleteMany({
      where: { customerId: { in: owners } },
    });
    await db.customerSavedGarment.deleteMany({
      where: { customerId: { in: owners } },
    });
    await db.product.deleteMany({ where: { id: { in: [product, foreign] } } });
    await db.productCategory.deleteMany({ where: { id: category } });
    await db.organization.deleteMany({ where: { id: { in: stores } } });
    await db.customer.deleteMany({ where: { id: { in: owners } } });
    await db.$disconnect();
  });
  it("saves eligible products without a visit and returns complete details immediately", async () => {
    const saved = await actions.save(owners[0]!, {
      source: "STORE",
      id: product,
    });
    expect(saved.item.product).toMatchObject({
      id: product,
      source: "STORE",
      storeId: stores[0],
      store: { id: stores[0] },
      tryOnAvailable: true,
    });
    expect((await actions.saved(owners[0]!)).items[0]?.product).toMatchObject({
      id: product,
      tryOnAvailable: true,
    });
    expect((await actions.saved(owners[1]!)).items).toEqual([]);
    await actions.remove(owners[1]!, "STORE", product);
    expect((await actions.saved(owners[0]!)).items).toHaveLength(1);
  });
  it("keeps concurrent saves unique and rejects cross-Store category ownership", async () => {
    await Promise.all(
      Array.from({ length: 4 }, () =>
        actions.save(owners[0]!, { source: "STORE", id: product }),
      ),
    );
    expect(
      await db.customerSavedGarment.count({
        where: { customerId: owners[0], sourceItemId: product },
      }),
    ).toBe(1);
    await expect(
      actions.save(owners[0]!, { source: "STORE", id: foreign }),
    ).rejects.toMatchObject({ status: 404 });
  });
  it("hides a disabled saved product, rejects new saves and preserves its saved identity", async () => {
    await db.product.update({
      where: { id: product },
      data: { vtoEnabled: false },
    });
    try {
      expect((await actions.saved(owners[0]!)).items).toEqual([]);
      await expect(
        actions.save(owners[0]!, { source: "STORE", id: product }),
      ).rejects.toMatchObject({ status: 404 });
      expect(
        await db.customerSavedGarment.count({
          where: { customerId: owners[0], sourceItemId: product },
        }),
      ).toBe(1);
    } finally {
      await db.product.update({
        where: { id: product },
        data: { vtoEnabled: true },
      });
    }
  });
  it("preserves sample identifiers and keeps removed products removable", async () => {
    const sample = await actions.save(owners[0]!, {
      source: "DEMO",
      id: "navy-overshirt",
    });
    expect(sample.item.product).toMatchObject({
      id: "navy-overshirt",
      category: "MEN",
      tryOnAvailable: true,
    });
    await db.product.update({
      where: { id: product },
      data: { active: false },
    });
    const saved = (await actions.saved(owners[0]!)).items.find(
      (p) => p.id === product,
    );
    expect(saved).toBeUndefined();
    expect(
      await db.customerSavedGarment.count({
        where: { customerId: owners[0], sourceItemId: product },
      }),
    ).toBe(1);
    await actions.remove(owners[0]!, "STORE", product);
    expect(
      (await actions.saved(owners[0]!)).items.map((p) => p.id),
    ).not.toContain(product);
  });
  it("persists follow state per customer and makes follow/unfollow repeats idempotent", async () => {
    await Promise.all(
      Array.from({ length: 4 }, () => actions.follow(owners[0]!, stores[0]!)),
    );
    expect(await actions.following(owners[0]!)).toEqual({
      storeIds: [stores[0]],
    });
    expect(await actions.following(owners[1]!)).toEqual({ storeIds: [] });
    await actions.unfollow(owners[1]!, stores[0]!);
    expect(
      await db.customerStoreFollow.count({ where: { customerId: owners[0] } }),
    ).toBe(1);
    await db.organization.update({
      where: { id: stores[0]! },
      data: { status: "SUSPENDED" },
    });
    await expect(actions.follow(owners[1]!, stores[0]!)).rejects.toMatchObject({
      status: 404,
    });
    await actions.unfollow(owners[0]!, stores[0]!);
    await actions.unfollow(owners[0]!, stores[0]!);
    expect(await actions.following(owners[0]!)).toEqual({ storeIds: [] });
  });
  it("blocks deleted customers and cleans relationships on hard Store deletion", async () => {
    await actions.follow(owners[0]!, stores[1]!);
    await db.customer.update({
      where: { id: owners[1]! },
      data: { status: "DELETED" },
    });
    await expect(actions.follow(owners[1]!, stores[1]!)).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      actions.save(owners[1]!, { source: "DEMO", id: "navy-overshirt" }),
    ).rejects.toMatchObject({ status: 401 });
    await db.product.delete({ where: { id: foreign } });
    await db.organization.delete({ where: { id: stores[1]! } });
    expect(await actions.following(owners[0]!)).toEqual({ storeIds: [] });
  });
});
