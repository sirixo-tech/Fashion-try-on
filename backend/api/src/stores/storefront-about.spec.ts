import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { UpdateStorefrontContentDto } from "./dto/storefront-content.dto.js";
import { StorefrontContentService } from "./storefront-content.service.js";

const storeId = "00000000-0000-4000-8000-000000000001";
const about = () => ({
  visible: true,
  title: "About our Store",
  slug: "about-us",
  introduction: "Our textile story.",
  imageUrl: "",
  imageStorageKey: "",
  seoTitle: "Our story",
  seoDescription: "Meet the makers.",
  sections: [
    {
      id: "story",
      visible: true,
      heading: "Our story",
      body: "Crafted with care.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      buttons: [],
    },
  ],
});
const input = () => ({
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
  aboutPage: about(),
});
function setup() {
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
    storefrontContent: { findUnique: vi.fn().mockResolvedValue(null) },
    product: { findMany: vi.fn().mockResolvedValue([]) },
    storefrontHomepageAsset: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
    ),
  };
  const storage = {
    createReadUrl: vi.fn(
      ({ key }: { key: string }) => `https://images.example/${key}`,
    ),
  };
  return {
    db,
    tx,
    service: new StorefrontContentService(db as never, storage as never),
  };
}
describe("About Us Store page", () => {
  it("accepts the complete page through strict request validation", async () => {
    expect(
      await validate(plainToInstance(UpdateStorefrontContentDto, input()), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    ).toHaveLength(0);
  });
  it("provides an enabled sample About page by default", async () => {
    expect(await setup().service.get(storeId)).toMatchObject({
      aboutPage: { visible: true, title: "About us", slug: "about-us" },
    });
  });
  it("fills older blank About drafts while preserving merchant visibility and section order", async () => {
    const { db, service } = setup();
    const blank = {
      ...about(),
      visible: false,
      introduction: "",
      sections: [
        { ...about().sections[0]!, id: "founder", visible: false, body: "" },
        { ...about().sections[0]!, id: "story", body: "" },
      ],
    };
    db.storefrontContent.findUnique.mockResolvedValue({
      version: 2,
      content: { ...input(), aboutPage: blank },
    } as never);
    const result = await service.get(storeId);
    expect(result.aboutPage.visible).toBe(false);
    expect(result.aboutPage.introduction).toBeTruthy();
    expect(
      result.aboutPage.sections.map((section) => [section.id, section.visible]),
    ).toEqual([
      ["founder", false],
      ["story", true],
    ]);
    expect(
      result.aboutPage.sections.every((section) => section.body.length > 0),
    ).toBe(true);
  });
  it("preserves About content when an older menu/collection client omits it", async () => {
    const { db, tx, service } = setup();
    db.storefrontContent.findUnique.mockResolvedValue({
      version: 2,
      content: input(),
    } as never);
    const { aboutPage: existing, ...oldInput } = input();
    await service.save(storeId, storeId, { ...oldInput, version: 2 });
    expect(tx.storefrontContent.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: expect.objectContaining({ aboutPage: existing }),
        }),
      }),
    );
  });
  it("rejects another Store's image keys and unsafe About URLs", async () => {
    const { service } = setup();
    await expect(
      service.save(storeId, storeId, {
        ...input(),
        aboutPage: {
          ...about(),
          imageStorageKey: "storefront/stores/other/image.webp",
        },
      } as never),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.save(storeId, storeId, {
        ...input(),
        aboutPage: { ...about(), imageUrl: "javascript:alert(1)" },
      } as never),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("rejects duplicate sections and hidden collection CTA targets", async () => {
    const value = input();
    const section = value.aboutPage.sections[0]!;
    value.aboutPage.sections.push(section);
    expect(
      await validate(plainToInstance(UpdateStorefrontContentDto, value)),
    ).not.toHaveLength(0);
    const { service } = setup();
    await expect(
      service.save(storeId, storeId, {
        ...input(),
        aboutPage: {
          ...about(),
          sections: [
            {
              ...section,
              id: "cta",
              buttons: [{ label: "Shop", type: "collection", target: storeId }],
            },
          ],
        },
      } as never),
    ).rejects.toMatchObject({ status: 400 });
  });
});
