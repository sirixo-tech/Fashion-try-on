import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { UpdateStorefrontContentDto } from "./dto/storefront-content.dto.js";
import { StorefrontContentService } from "./storefront-content.service.js";
import { StorefrontContentController } from "./storefront-content.controller.js";

const id = "00000000-0000-4000-8000-000000000001";
function input(): UpdateStorefrontContentDto {
  return {
    version: 0,
    collections: [],
    menus: [],
    headerMenuId: "",
    footerMenuId: "",
    footer: {
      enabled: true,
      about: "",
      copyright: "",
      showEmail: true,
      showPhone: true,
      socialLinks: [],
    },
  };
}
function setup() {
  const tx = {
    storefrontContent: {
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    auditLog: { create: vi.fn() },
  };
  const db = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ status: "ACTIVE" }),
    },
    storefrontContent: { findUnique: vi.fn().mockResolvedValue(null) },
    product: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
    storefrontHomepageAsset: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
    ),
  };
  const storage = {
    createReadUrl: vi.fn(
      ({ key }: { key: string }) => `https://images.test/${key}`,
    ),
    headObject: vi.fn(),
  };
  return {
    db,
    tx,
    service: new StorefrontContentService(db as never, storage as never),
  };
}
describe("Storefront content", () => {
  it("provides shared header and footer menus before a Store saves navigation", async () => {
    const { service, db } = setup();
    const fresh = await service.get(id);
    expect(fresh.menus.find((menu) => menu.id === fresh.headerMenuId)?.items.map((item) => item.label)).toEqual([
      "Home", "Collections", "About us", "Contact us",
    ]);
    expect(fresh.menus.find((menu) => menu.id === fresh.footerMenuId)?.items.map((item) => item.label)).toEqual([
      "Home", "Shop collections", "Our story", "Contact",
    ]);
    expect(await validate(plainToInstance(UpdateStorefrontContentDto, { ...fresh, version: 0 }))).toHaveLength(0);

    db.storefrontContent.findUnique.mockResolvedValue({ version: 2, content: input() } as never);
    const existing = await service.get(id);
    expect(existing.version).toBe(2);
    expect(existing.menus).toHaveLength(2);
    expect(existing.headerMenuId).toBe(fresh.headerMenuId);
    expect(existing.footerMenuId).toBe(fresh.footerMenuId);
  });
  it("stores default menu assignments when old content is saved", async () => {
    const { service, tx } = setup();
    await service.save(id, id, input());
    const stored = tx.storefrontContent.create.mock.calls[0]?.[0].data.content;
    expect(stored.menus).toHaveLength(2);
    expect(stored.headerMenuId).toBe(stored.menus[0].id);
    expect(stored.footerMenuId).toBe(stored.menus[1].id);
  });
  it("keeps existing menus within the eight-menu limit when assignments are blank", async () => {
    const { service, db } = setup();
    const menus = Array.from({ length: 8 }, (_, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index}`,
      title: `Menu ${index + 1}`,
      items: [],
    }));
    db.storefrontContent.findUnique.mockResolvedValue({
      version: 1,
      content: { ...input(), menus },
    } as never);
    const content = await service.get(id);
    expect(content.menus).toHaveLength(8);
    expect(content.headerMenuId).toBe(menus[0]!.id);
    expect(content.footerMenuId).toBe(menus[0]!.id);
  });
  it("requires a footer object and bounds collection counts", async () => {
    expect(
      await validate(
        plainToInstance(UpdateStorefrontContentDto, {
          ...input(),
          footer: undefined,
        }),
      ),
    ).not.toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdateStorefrontContentDto, {
          ...input(),
          collections: Array(51).fill({}),
        }),
      ),
    ).not.toHaveLength(0);
  });
  it("authorizes the explicit Store before reading or writing content", async () => {
    const read = vi.fn();
    const write = vi.fn();
    const denied = vi.fn().mockRejectedValue(new Error("Denied"));
    const controller = new StorefrontContentController(
      {
        requireAccessUser: vi
          .fn()
          .mockResolvedValue({ id: "actor", authSessionId: "session" }),
      } as never,
      { resolveStoreContext: vi.fn() } as never,
      { requireStoreResourcePermission: denied } as never,
      { get: read, save: write } as never,
    );
    const request = { headers: { authorization: "Bearer token" } } as never;
    await expect(controller.get(request, id)).rejects.toThrow("Denied");
    await expect(controller.save(request, id, input())).rejects.toThrow(
      "Denied",
    );
    expect(denied).toHaveBeenCalledWith(
      "actor",
      id,
      "stores.update",
      "session",
    );
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });
  it("reprojects active Store products and signs owned collection images on read", async () => {
    const { service, db } = setup();
    db.storefrontContent.findUnique.mockResolvedValue({
      version: 2,
      content: {
        ...input(),
        collections: [
          {
            id,
            title: "Silk",
            slug: "silk",
            description: "",
            imageUrl: "",
            imageStorageKey: `storefront/stores/${id}/silk.webp`,
            visible: true,
            productIds: [id],
          },
        ],
      },
    } as never);
    db.product.findMany.mockResolvedValue([
      {
        id,
        name: "Saree",
        imageUrl: null,
        imageStorageKey: "catalog/image.webp",
        priceAmountCents: 100,
        priceCurrency: "INR",
      },
    ] as never);
    const result = await service.get(id);
    expect(db.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: id, active: true }),
      }),
    );
    expect(result.collections[0]?.imageUrl).toBe(
      `https://images.test/storefront/stores/${id}/silk.webp`,
    );
    expect(result.products[0]?.imageUrl).toBe(
      "https://images.test/catalog/image.webp",
    );
  });
  it("rejects unsafe URLs and excessive nesting at the request boundary", async () => {
    const value = plainToInstance(UpdateStorefrontContentDto, {
      ...input(),
      menus: [
        {
          id,
          title: "Shop",
          items: [
            {
              id,
              parentId: "",
              label: "Unsafe",
              type: "external",
              target: "javascript:alert(1)",
            },
          ],
        },
      ],
    });
    expect(await validate(value)).toHaveLength(0); // Conditional destinations are checked by the service.
    const { service, tx } = setup();
    await expect(service.save(id, id, value)).rejects.toMatchObject({
      response: { error: { message: expect.stringMatching(/HTTPS/) } },
    });
    expect(tx.storefrontContent.create).not.toHaveBeenCalled();
  });
  it("rejects products outside the active Store", async () => {
    const { service, db } = setup();
    const value: UpdateStorefrontContentDto = {
      ...input(),
      collections: [
        {
          id,
          title: "Silk",
          slug: "silk",
          description: "",
          imageUrl: "",
          imageStorageKey: "",
          visible: true,
          productIds: [id],
        },
      ],
    };
    await expect(service.save(id, id, value)).rejects.toMatchObject({
      response: {
        error: {
          message: expect.stringMatching(/active products from this Store/),
        },
      },
    });
    expect(db.product.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: id, active: true }),
      }),
    );
  });
  it("rejects images belonging to another Store", async () => {
    const { service } = setup();
    await expect(
      service.save(id, id, {
        ...input(),
        collections: [
          {
            id,
            title: "Silk",
            slug: "silk",
            description: "",
            imageUrl: "",
            imageStorageKey: "storefront/stores/other/image.webp",
            visible: true,
            productIds: [],
          },
        ],
      }),
    ).rejects.toMatchObject({
      response: { error: { message: expect.stringMatching(/Store image/) } },
    });
  });
  it("rejects dangling or hidden collection links and cyclic menu parents", async () => {
    const { service } = setup();
    await expect(
      service.save(id, id, {
        ...input(),
        menus: [
          {
            id,
            title: "Shop",
            items: [
              {
                id,
                parentId: "",
                label: "Silk",
                type: "collection",
                target: id,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      response: {
        error: { message: expect.stringMatching(/visible collection/) },
      },
    });
    await expect(
      service.save(id, id, {
        ...input(),
        menus: [
          {
            id,
            title: "Shop",
            items: [
              { id, parentId: id, label: "Home", type: "home", target: "" },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      response: { error: { message: expect.stringMatching(/two levels/) } },
    });
  });
  it("does not overwrite a newer save", async () => {
    const { service, tx } = setup();
    await expect(
      service.save(id, id, { ...input(), version: 2 }),
    ).rejects.toMatchObject({
      response: { error: { message: expect.stringMatching(/changed/) } },
    });
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
  it("saves content and an attributable audit record atomically", async () => {
    const { service, tx } = setup();
    await service.save(id, id, input());
    expect(tx.storefrontContent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ storeId: id }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: id,
          organizationId: id,
          action: "STOREFRONT_CONTENT_SAVED",
        }),
      }),
    );
  });
});
