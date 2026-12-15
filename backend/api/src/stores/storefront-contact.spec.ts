import "reflect-metadata";
import { expect, it, vi } from "vitest";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { UpdateStorefrontContentDto } from "./dto/storefront-content.dto.js";
import { defaultStorefrontContactPage } from "./dto/storefront-contact.dto.js";
import { StorefrontContentService } from "./storefront-content.service.js";

const storeId = "00000000-0000-4000-8000-000000000001";
const base = () => ({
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
});
function setup(existing: unknown = null) {
  const tx = {
    storefrontContent: {
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: vi.fn() },
  };
  const db = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ status: "ACTIVE" }),
    },
    storefrontContent: { findUnique: vi.fn().mockResolvedValue(existing) },
    product: { findMany: vi.fn().mockResolvedValue([]) },
    storefrontHomepageAsset: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
    ),
  };
  return {
    tx,
    service: new StorefrontContentService(
      db as never,
      { createReadUrl: vi.fn() } as never,
    ),
  };
}

it("validates a bounded Contact page and rejects unsafe WhatsApp numbers", async () => {
  const value = {
    ...base(),
    contactPage: {
      ...defaultStorefrontContactPage(),
      visible: true,
      openingHours: "Mon–Sat 10–6",
      whatsappNumber: "+919876543210",
    },
  };
  expect(
    await validate(plainToInstance(UpdateStorefrontContentDto, value), {
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  ).toHaveLength(0);
  expect(
    await validate(
      plainToInstance(UpdateStorefrontContentDto, {
        ...value,
        contactPage: {
          ...value.contactPage,
          whatsappNumber: "javascript:alert(1)",
        },
      }),
    ),
  ).not.toHaveLength(0);
});

it("enables Contact by default and preserves a saved hidden page on older client saves", async () => {
  expect(await setup().service.get(storeId)).toMatchObject({
    contactPage: { visible: true, slug: "contact-us" },
  });
  const contactPage = {
    ...defaultStorefrontContactPage(),
    visible: false,
    introduction: "Visit our Store.",
  };
  const { tx, service } = setup({
    version: 2,
    content: { ...base(), contactPage },
  });
  await service.save(storeId, storeId, { ...base(), version: 2 } as never);
  expect(tx.storefrontContent.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        content: expect.objectContaining({ contactPage }),
      }),
    }),
  );
});

it("fills older blank Contact drafts without replacing shared Store details", async () => {
  const blank = {
    ...defaultStorefrontContactPage(),
    visible: true,
    introduction: "",
    openingHours: "",
    directionsUrl: "",
    whatsappNumber: "",
    seoTitle: "",
    seoDescription: "",
  };
  const { service } = setup({
    version: 1,
    content: { ...base(), contactPage: blank },
  });
  const result = await service.get(storeId);
  expect(result.contactPage).toMatchObject({
    visible: true,
    openingHours: expect.stringContaining("sample"),
    whatsappNumber: "+910000000000",
  });
});

it("rejects non-HTTPS directions and page URL collisions", async () => {
  const { service } = setup();
  await expect(
    service.save(storeId, storeId, {
      ...base(),
      contactPage: {
        ...defaultStorefrontContactPage(),
        directionsUrl: "javascript:alert(1)",
      },
    } as never),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    service.save(storeId, storeId, {
      ...base(),
      contactPage: { ...defaultStorefrontContactPage(), slug: "about-us" },
    } as never),
  ).rejects.toMatchObject({ status: 400 });
});
