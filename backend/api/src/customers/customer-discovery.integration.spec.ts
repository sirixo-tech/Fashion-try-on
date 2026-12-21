import "reflect-metadata";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { CustomerExperienceService } from "./customer-experience.service.js";
import { CustomerCatalogActionsService } from "./customer-catalog-actions.service.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";

const url = process.env.CATALOG_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
)
  throw new Error("Disposable localhost test database required.");

describe.skipIf(!url)("Customer discovery — PostgreSQL", () => {
  const db = new PrismaClient({
    datasourceUrl: url ?? "postgresql://unused@localhost/unused_test",
  });
  const service = new CustomerDiscoveryService(
    db as PrismaService,
    {
      createReadUrl: ({ key }: { key: string }) =>
        `https://assets.example.com/${key}?signed=yes`,
    } as never,
  );
  const stores = [createSelfxId(), createSelfxId(), createSelfxId()];
  const ids: string[] = [],
    categories: string[] = [];
  let men: string,
    women: string,
    unisex: string,
    kids: string,
    inactive: string,
    suspended: string,
    mismatch: string;
  async function product(store: string, audience: string, extra = {}) {
    const id = createSelfxId(),
      categoryId = createSelfxId();
    categories.push(categoryId);
    ids.push(id);
    await db.productCategory.create({
      data: {
        id: categoryId,
        catalogKey: categoryId,
        scope: "STORE",
        organizationId: store,
        name: id,
        slug: id,
      },
    });
    await db.product.create({
      data: {
        id,
        catalogKey: id,
        scope: "STORE",
        organizationId: store,
        categoryId,
        name: `Look ${audience}`,
        slug: id,
        audience,
        active: true,
        vtoEnabled: true,
        garmentIntent: "TOP",
        garmentCategory: "TOP",
        imageUrl: "https://images.example.com/shirt.webp",
        priceAmountCents: 0,
        priceCurrency: "INR",
        ...extra,
      },
    });
    return id;
  }
  beforeAll(async () => {
    await db.$connect();
    for (const [index, id] of stores.entries())
      await db.organization.create({
        data: {
          id,
          name: `Store ${index}`,
          slug: id,
          status: index === 2 ? "SUSPENDED" : "ACTIVE",
        },
      });
    men = await product(stores[0]!, " men ");
    women = await product(stores[1]!, "WOMEN", {
      description: "A real description",
      productUrl: "https://shop.example.com/products/look",
    });
    unisex = await product(stores[1]!, "all");
    kids = await product(stores[0]!, "KIDS", {
      priceAmountCents: null,
      productUrl: "http://shop.example.com/products/look",
    });
    inactive = await product(stores[0]!, "MEN", { active: false });
    suspended = await product(stores[2]!, "MEN");
    mismatch = await product(stores[0]!, "MEN");
    await db.productCategory.update({
      where: {
        id: (await db.product.findUniqueOrThrow({ where: { id: mismatch } }))
          .categoryId,
      },
      data: { organizationId: stores[1] },
    });
    await db.storefrontHomepageDraft.create({
      data: {
        storeId: stores[0]!,
        heroTitle: "Private draft copy",
        heroSettings: {
          logoStorageKey: `storefront/stores/${stores[1]}/wrong.webp`,
          secret: "private",
        },
      },
    });
  });
  afterAll(async () => {
    await db.externalProductMapping.deleteMany({
      where: { organizationId: { in: stores } },
    });
    await db.integration.deleteMany({
      where: { organizationId: { in: stores } },
    });
    await db.productVariant.deleteMany({ where: { productId: { in: ids } } });
    await db.productStockSettings.deleteMany({
      where: { productId: { in: ids } },
    });
    await db.storefrontHomepageAsset.deleteMany({
      where: { storeId: { in: stores } },
    });
    await db.storefrontHomepageDraft.deleteMany({
      where: { storeId: { in: stores } },
    });
    await db.product.deleteMany({ where: { id: { in: ids } } });
    await db.productCategory.deleteMany({ where: { id: { in: categories } } });
    await db.organization.deleteMany({ where: { id: { in: stores } } });
    await db.$disconnect();
  });
  it("automatically lists active products but excludes inactive, suspended and cross-Store categories", async () => {
    const result = await service.list({ limit: 100 });
    expect(result.source).toBe("STORE");
    expect(result.data.map((p) => p.id).sort()).toEqual(
      [men, women, unisex, kids].sort(),
    );
    expect(result.data.map((p) => p.id)).not.toEqual(
      expect.arrayContaining([inactive, suspended, mismatch]),
    );
  });
  it("normalizes audiences, includes unisex in both, and keeps unmatched filters empty", async () => {
    expect(
      (await service.list({ audience: "MEN" })).data.map((p) => p.id).sort(),
    ).toEqual([men, unisex].sort());
    expect(
      (await service.list({ audience: "WOMEN" })).data.map((p) => p.id).sort(),
    ).toEqual([women, unisex].sort());
    expect(await service.list({ search: "no such outfit" })).toMatchObject({
      source: "STORE",
      data: [],
      nextCursor: null,
    });
  });
  it("pages a stable mixed snapshot without duplicates and binds cursors to the query", async () => {
    const first = await service.list({ limit: 2 });
    const next = await service.list({ limit: 2, cursor: first.nextCursor! });
    const again = await service.list({ limit: 2, cursor: first.nextCursor! });
    expect(next.data.map((p) => p.id)).toEqual(again.data.map((p) => p.id));
    expect(new Set([...first.data, ...next.data].map((p) => p.id)).size).toBe(
      4,
    );
    expect(next.nextCursor).toBeNull();
    await expect(
      service.list({ audience: "MEN", cursor: first.nextCursor! }),
    ).rejects.toThrow();
    await expect(service.list({ cursor: "bad" })).rejects.toThrow();
    await expect(
      service.list({ cursor: first.nextCursor!.slice(0, -1) + "!" }),
    ).rejects.toThrow();
  });
  it("keeps name sorting across pages in both directions", async () => {
    for (const sort of ["NAME_ASC", "NAME_DESC"] as const) {
      const first = await service.list({ sort, limit: 2 });
      const second = await service.list({
        sort,
        limit: 2,
        cursor: first.nextCursor!,
      });
      const names = [...first.data, ...second.data].map((p) =>
        p.name.toLowerCase(),
      );
      expect(names).toEqual(
        [...names].sort((a, b) =>
          sort === "NAME_ASC" ? a.localeCompare(b) : b.localeCompare(a),
        ),
      );
      expect(
        new Set([...first.data, ...second.data].map((p) => p.id)).size,
      ).toBe(4);
    }
  });
  it("rejects expired cursors and malformed Unicode signatures", async () => {
    const first = await service.list({ limit: 1 });
    const [payload, signature] = first.nextCursor!.split(".");
    await expect(
      service.list({ cursor: payload + ".é" + signature!.slice(1) }),
    ).rejects.toMatchObject({ status: 400 });
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 31 * 60_000);
    try {
      await expect(
        service.list({ cursor: first.nextCursor! }),
      ).rejects.toMatchObject({ status: 400 });
    } finally {
      clock.mockRestore();
    }
  });
  it("returns allowlisted details with zero prices, no unsafe media or private branding", async () => {
    const detail = await service.product(women);
    expect(detail).toMatchObject({
      id: women,
      source: "STORE",
      description: "A real description",
      productUrl: "https://shop.example.com/products/look",
      tryOnAvailable: true,
      image: { url: "https://images.example.com/shirt.webp" },
      price: { amountCents: 0, currency: "INR" },
    });
    expect((await service.product(kids)).price).toBeNull();
    expect((await service.product(kids)).productUrl).toBeNull();
    expect(await service.store(stores[0]!)).toEqual({
      id: stores[0],
      name: "Store 0",
      logoUrl: null,
    });
    expect(JSON.stringify(detail)).not.toMatch(
      /storageKey|metadata|organizationId|heroSettings|private/,
    );
    await expect(service.product(suspended)).rejects.toThrow();
    await expect(service.store(stores[2]!)).rejects.toThrow();
  });
  it("keeps Store pages scoped and never substitutes samples", async () => {
    const result = await service.list({
      storeId: stores[0],
      audience: "WOMEN",
    });
    expect(result).toMatchObject({ source: "STORE", data: [] });
  });
  it("shows native variant ranges, disables inactive categories and refuses foreign images", async () => {
    await db.productStockSettings.create({
      data: {
        productId: men,
        organizationId: stores[0]!,
        optionMode: "SIZE",
        pricingMode: "VARIANT",
      },
    });
    for (const [index, amount] of [1200, 1800].entries())
      await db.productVariant.create({
        data: {
          id: createSelfxId(),
          organizationId: stores[0]!,
          productId: men,
          optionKey: String(index),
          stockQuantity: 0,
          priceOverrideAmountCents: amount,
        },
      });
    expect((await service.product(men)).price).toEqual({
      amountCents: 1200,
      maximumAmountCents: 1800,
      currency: "INR",
    });
    const original = await db.product.findUniqueOrThrow({ where: { id: men } });
    await db.productCategory.update({
      where: { id: original.categoryId },
      data: { active: false },
    });
    await db.product.update({
      where: { id: men },
      data: {
        imageUrl: null,
        imageStorageKey: `catalog/stores/${stores[1]}/private.webp`,
      },
    });
    await expect(service.product(men)).rejects.toMatchObject({ status: 404 });
    expect(
      (await service.list({ storeId: stores[0] })).data.map((p) => p.id),
    ).not.toContain(men);
    await db.productCategory.update({
      where: { id: original.categoryId },
      data: { active: true },
    });
    await db.product.update({
      where: { id: men },
      data: { imageStorageKey: `catalog/stores/${stores[0]}/shirt.webp` },
    });
    expect((await service.product(men)).image.url).toContain("signed=yes");
  });
  it("reads imported variant prices without applying native prices or exposing metadata", async () => {
    const integrationId = createSelfxId();
    await db.integration.create({
      data: { id: integrationId, organizationId: stores[1]!, type: "SHOPIFY" },
    });
    await db.externalProductMapping.create({
      data: {
        id: createSelfxId(),
        integrationId,
        organizationId: stores[1]!,
        productId: unisex,
        externalProductId: "source",
        metadata: {
          authoritativeSource: "Shopify",
          shopifyCategoryName: "Apparel & Accessories > Clothing > Shirts",
        },
      },
    });
    for (const [index, amount] of [2400, 3200].entries())
      await db.externalProductMapping.create({
        data: {
          id: createSelfxId(),
          integrationId,
          organizationId: stores[1]!,
          productId: unisex,
          externalProductId: "source",
          externalVariantId: String(index),
          metadata: { priceAmountCents: amount, priceCurrency: "USD" },
        },
      });
    expect((await service.product(unisex)).price).toEqual({
      amountCents: 2400,
      maximumAmountCents: 3200,
      currency: "USD",
    });
    await db.externalProductMapping.updateMany({
      where: { productId: unisex, externalVariantId: "1" },
      data: { metadata: { priceAmountCents: 3200, priceCurrency: "INR" } },
    });
    expect((await service.product(unisex)).price).toBeNull();
    await db.externalProductMapping.updateMany({
      where: { productId: unisex, externalVariantId: null },
      data: {
        metadata: {
          authoritativeSource: "Shopify",
          shopifyCategoryName: "Electronics > Computers",
        },
      },
    });
    await expect(service.product(unisex)).rejects.toMatchObject({
      status: 404,
    });
    await db.externalProductMapping.updateMany({
      where: { productId: unisex, externalVariantId: null },
      data: {
        metadata: {
          authoritativeSource: "Shopify",
          shopifyCategoryName: "Apparel & Accessories > Clothing > Shirts",
        },
      },
    });
  });
  it("uses only an owned logo and does not publish the rest of a draft", async () => {
    const key = `storefront/stores/${stores[0]}/logo.webp`;
    await db.storefrontHomepageAsset.create({
      data: {
        id: createSelfxId(),
        storeId: stores[0]!,
        storageKey: key,
        contentType: "image/webp",
        sizeBytes: 10,
      },
    });
    await db.storefrontHomepageDraft.update({
      where: { storeId: stores[0]! },
      data: {
        heroSettings: { logoStorageKey: key, headline: "private headline" },
      },
    });
    const result = await service.store(stores[0]!);
    expect(result.logoUrl).toContain("signed=yes");
    expect(Object.keys(result).sort()).toEqual(["id", "logoUrl", "name"]);
  });
  it("rechecks activity during pagination and detail reads", async () => {
    const first = await service.list({ limit: 1 });
    const next = await service.list({ limit: 100, cursor: first.nextCursor! });
    const removed = next.data[0]!;
    await db.product.update({
      where: { id: removed.id },
      data: { active: false },
    });
    expect(
      (await service.list({ limit: 100, cursor: first.nextCursor! })).data.map(
        (p) => p.id,
      ),
    ).not.toContain(removed.id);
    await expect(service.product(removed.id)).rejects.toThrow();
    await db.product.update({
      where: { id: removed.id },
      data: { active: true },
    });
  });
  it("hides non-Try-On products from feeds, search, details and ID projections", async () => {
    const original = await db.product.findUniqueOrThrow({
      where: { id: women },
    });
    try {
      for (const fields of [
        { vtoEnabled: false },
        {
          productVertical: "JEWELLERY" as const,
          garmentIntent: "JEWELLERY" as const,
          garmentCategory: "RING" as const,
          jewelleryType: "RING" as const,
        },
        {
          imageUrl: null,
          imageStorageKey: `catalog/stores/${stores[0]}/foreign.webp`,
        },
        { imageUrl: "https://127.0.0.1/private" },
      ]) {
        await db.product.update({
          where: { id: women },
          data: {
            vtoEnabled: true,
            productVertical: "GARMENT",
            garmentIntent: "TOP",
            garmentCategory: "TOP",
            jewelleryType: null,
            imageUrl: "https://images.example.com/shirt.webp",
            imageStorageKey: null,
            ...fields,
          },
        });
        expect(
          (await service.list({ audience: "WOMEN" })).data.map((p) => p.id),
        ).not.toContain(women);
        await expect(service.product(women)).rejects.toMatchObject({
          status: 404,
        });
        expect(await service.productsByIds([women])).toEqual([]);
        expect(
          await service.visibleProductIdentities(stores[1]!, [women]),
        ).toEqual([]);
      }
    } finally {
      await db.product.update({
        where: { id: women },
        data: {
          vtoEnabled: original.vtoEnabled,
          productVertical: original.productVertical,
          garmentIntent: original.garmentIntent,
          garmentCategory: original.garmentCategory,
          jewelleryType: original.jewelleryType,
          imageUrl: original.imageUrl,
          imageStorageKey: original.imageStorageKey,
        },
      });
    }
  });
  it("fills pages past unsafe images and returns every eligible product once", async () => {
    const hidden = Array.from({ length: 55 }, () => createSelfxId());
    const owner = await db.product.findUniqueOrThrow({ where: { id: men } });
    await db.product.createMany({
      data: hidden.map((id, index) => ({
        id,
        catalogKey: id,
        slug: id,
        scope: "STORE",
        organizationId: stores[0]!,
        categoryId: owner.categoryId,
        name: "AAA hidden " + index,
        audience: "MEN",
        active: true,
        vtoEnabled: true,
        garmentIntent: "TOP",
        garmentCategory: "TOP",
        imageUrl: "https://127.0.0.1/private",
      })),
    });
    try {
      for (const sort of ["NAME_ASC", "NAME_DESC", "RECOMMENDED"] as const) {
        const seen: string[] = [];
        let cursor: string | undefined;
        do {
          const page = await service.list({ limit: 2, sort, cursor });
          expect(page.data).toHaveLength(2);
          expect(page.data.every((p) => p.tryOnAvailable)).toBe(true);
          seen.push(...page.data.map((p) => p.id));
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
        expect(seen.sort()).toEqual([men, women, unisex, kids].sort());
      }
    } finally {
      await db.product.deleteMany({ where: { id: { in: hidden } } });
    }
  });
  it("barcode reads cannot show disabled or inactive customer products", async () => {
    const barcode = "5901234123457";
    const experience = new CustomerExperienceService(
      db as PrismaService,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      new CustomerCatalogActionsService(db as PrismaService, service),
    );
    await db.product.update({ where: { id: women }, data: { barcode } });
    try {
      for (const fields of [{ vtoEnabled: false }, { active: false }]) {
        await db.product.update({
          where: { id: women },
          data: { vtoEnabled: true, active: true, ...fields },
        });
        await expect(
          experience.lookupProductByBarcode(barcode),
        ).rejects.toMatchObject({ status: 404 });
      }
    } finally {
      await db.product.update({
        where: { id: women },
        data: { barcode: null, vtoEnabled: true, active: true },
      });
    }
  });
  it("uses samples only when the entire eligible catalog is empty, preserving identifiers", async () => {
    await db.product.updateMany({
      where: { id: { in: ids } },
      data: { vtoEnabled: false },
    });
    const page = await service.list({ audience: "MEN", limit: 100 });
    expect(page.source).toBe("DEMO");
    expect(page.data).toHaveLength(13);
    expect(page.data.find((p) => p.id === "navy-overshirt")).toMatchObject({
      source: "DEMO",
      store: null,
      price: null,
    });
    expect((await service.list({ storeId: stores[0] })).data).toEqual([]);
    expect((await service.product("navy-overshirt")).source).toBe("DEMO");
  });
});
