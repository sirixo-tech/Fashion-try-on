import { HttpStatus } from "@nestjs/common";
import { OrganizationStatus } from "@prisma/client";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";
import { ApiErrorException } from "../common/api-error.exception.js";
import { STORE_PERMISSION_CODES } from "../rbac/store-permissions.js";
import { StorefrontHomepageController } from "./storefront-homepage.controller.js";
import { StorefrontHomepageService } from "./storefront-homepage.service.js";
import { UpdateStorefrontHomepageDto } from "./dto/storefront-homepage.dto.js";

const storeId = "00000000-0000-7000-8000-000000000001";
const otherStoreId = "00000000-0000-7000-8000-000000000002";
const productId = "00000000-0000-7000-8000-000000000003";

const input: UpdateStorefrontHomepageDto = {
  version: 0,
  heroSettings: {
    displayName: "",
    logoUrl: null,
    logoStorageKey: "",
    backgroundColor: "#FFF8F2",
    accentColor: "#FF7119",
    softColor: "#FFE2CF",
    fontPair: "INTER_MANROPE",
    badgeText: "Virtual Try-On for stores & shoppers",
    headlineFirst: "Try the look",
    headlineSecond: "before you decide to buy",
    ctaText: "Get started",
    carouselImageUrls: Array(10).fill(""),
    carouselImageStorageKeys: Array(10).fill(""),
  },
  heroEyebrow: "New season",
  heroTitle: "A new look",
  heroDescription: "Selected pieces for you.",
  heroImageUrl: null,
  bannerTitle: "Discover more",
  bannerDescription: "Explore the collection.",
  bannerImageUrl: null,
  bannerImageStorageKey: null,
  featuredProductIds: [productId],
};

const storage = {
  createReadUrl: vi.fn().mockReturnValue("https://images.example/product"),
  createUploadUrl: vi.fn().mockReturnValue("https://upload.example/image"),
  headObject: vi
    .fn()
    .mockResolvedValue({ contentType: "image/webp", sizeBytes: 1000 }),
};

function prismaMock() {
  const prisma = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        name: "Store A",
        status: OrganizationStatus.ACTIVE,
      }),
    },
    storefrontHomepageDraft: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    storefrontHomepageAsset: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
    product: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback(prisma),
    ),
  };
  return prisma;
}

describe("private Storefront homepage drafts", () => {
  it("validates, saves and reads the fourth theme with its own visuals", async () => {
    const payload = {
      ...input,
      heroSettings: {
        ...input.heroSettings,
        themeId: "atelier" as const,
        atelierBackgroundColor: "#FFFAF0",
        atelierAccentColor: "#252525",
        atelierSoftColor: "#EFEADF",
        atelierFontPair: "LATO_COURIER" as const,
        atelierImageUrls: ["https://images.example/studio.webp", "", "", ""],
        atelierImageStorageKeys: Array(4).fill(""),
      },
    };
    expect(await validate(plainToInstance(UpdateStorefrontHomepageDto, payload), { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    const prisma = prismaMock();
    const service = new StorefrontHomepageService(prisma as never, storage as never);
    await service.save(storeId, "actor", payload);
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({ data: expect.objectContaining({ heroSettings: expect.objectContaining({ themeId: "atelier", atelierImageUrls: payload.heroSettings.atelierImageUrls }) }) });
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({ heroSettings: payload.heroSettings, featuredProductIds: [] });
    expect(await service.get(storeId)).toMatchObject({ themeId: "atelier", heroSettings: expect.objectContaining({ atelierImageUrls: payload.heroSettings.atelierImageUrls, juiceFontPair: "INSTRUMENT_ROBOTO", tealAccentColor: "#0B4D4B" }) });
  });

  it("keeps fourth-theme image uploads scoped to the Store", async () => {
    const prisma = prismaMock();
    const service = new StorefrontHomepageService(prisma as never, storage as never);
    const heroSettings = { ...input.heroSettings, themeId: "atelier" as const, atelierImageUrls: ["http://127.0.0.1:9335/signed", "", "", ""], atelierImageStorageKeys: [`storefront/stores/${otherStoreId}/hero.webp`, "", "", ""] };
    await expect(service.save(storeId, "actor", { ...input, heroSettings })).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({ heroSettings: { ...heroSettings, atelierImageStorageKeys: [`storefront/stores/${storeId}/hero.webp`, "", "", ""] }, featuredProductIds: [] });
    const result = await service.get(storeId);
    expect(result.heroSettings.atelierImageUrls[0]).toBe("https://images.example/product");
  });

  it("returns an unsaved draft for the selected Store without creating a row", async () => {
    const prisma = prismaMock();
    const result = await new StorefrontHomepageService(
      prisma as never,
      storage as never,
    ).get(storeId);
    expect(result).toMatchObject({
      storeId,
      storeName: "Store A",
      version: 0,
      heroSettings: expect.objectContaining({
        fontPair: "INTER_MANROPE",
        displayName: "",
        badgeText: "Curated for every day",
        headlineFirst: "The new edit",
        headlineSecond: "Made for your moments",
        ctaText: "Shop the collection",
      }),
      heroTitle: "Wear what moves you",
      catalogProducts: [],
    });
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        organizationId: storeId,
        scope: "STORE",
        active: true,
      }),
      orderBy: { createdAt: "desc" },
      take: 6,
      select: expect.any(Object),
    });
    expect(prisma.storefrontHomepageDraft.create).not.toHaveBeenCalled();
  });

  it("uses theme defaults for an older draft without a font pairing", async () => {
    const prisma = prismaMock();
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      heroSettings: { backgroundColor: "invalid", fontPair: "unknown" },
      featuredProductIds: [],
    });
    const result = await new StorefrontHomepageService(
      prisma as never,
      storage as never,
    ).get(storeId);
    expect(result.heroSettings).toMatchObject({
      backgroundColor: "#FFF8F2",
      fontPair: "INTER_MANROPE",
    });
    expect(result.themeId).toBe("frontkit");
  });

  it("saves a Store's Vastra selection without changing its product IDs", async () => {
    const prisma = prismaMock();
    await new StorefrontHomepageService(prisma as never, storage as never).save(
      storeId,
      "actor",
      { ...input, heroSettings: { ...input.heroSettings, themeId: "vastra" } },
    );
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storeId,
        heroSettings: expect.objectContaining({ themeId: "vastra" }),
        featuredProductIds: [productId],
      }),
    });
  });

  it("reads Vastra visuals separately from Frontkit visuals", async () => {
    const prisma = prismaMock();
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      heroSettings: {
        themeId: "vastra",
        backgroundColor: "#FFF8F2",
        vastraBackgroundColor: "#FAF8F3",
        vastraAccentColor: "#641C2C",
        vastraImageUrls: ["https://images.example/vastra", ...Array(7).fill("")],
        vastraImageStorageKeys: Array(8).fill(""),
      },
      featuredProductIds: [],
    });
    const result = await new StorefrontHomepageService(prisma as never, storage as never).get(storeId);
    expect(result.themeId).toBe("vastra");
    expect(result.heroSettings.backgroundColor).toBe("#FFF8F2");
    expect(result.heroSettings.vastraBackgroundColor).toBe("#FAF8F3");
    expect(result.heroSettings.vastraImageUrls[0]).toBe("https://images.example/vastra");
  });

  it("rejects an insecure Vastra image URL before saving", async () => {
    const prisma = prismaMock();
    await expect(new StorefrontHomepageService(prisma as never, storage as never).save(
      storeId,
      "actor",
      { ...input, heroSettings: {
        ...input.heroSettings,
        themeId: "vastra",
        vastraImageUrls: ["http://example.com/image.png", ...Array(7).fill("")],
        vastraImageStorageKeys: Array(8).fill(""),
      } },
    )).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("keeps the third theme's slide settings separate and rejects insecure slide images", async () => {
    const prisma = prismaMock();
    const tealSlides = [{ eyebrow: "Heritage", headline: "Our collection", description: "Discover the collection", imageUrl: "https://images.example/hero.jpg", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Shop", primaryTarget: "products" as const, secondaryLabel: "", secondaryTarget: "story" as const }];
    await new StorefrontHomepageService(prisma as never, storage as never).save(storeId, "actor", {
      ...input, heroSettings: { ...input.heroSettings, themeId: "vastra-teal", tealSlides },
    });
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({ data: expect.objectContaining({ heroSettings: expect.objectContaining({ themeId: "vastra-teal", tealSlides }) }) });
    await expect(new StorefrontHomepageService(prisma as never, storage as never).save(storeId, "actor", {
      ...input, heroSettings: { ...input.heroSettings, themeId: "vastra-teal", tealSlides: [{ ...tealSlides[0]!, imageUrl: "http://images.example/hero.jpg" }] },
    })).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
  });

  it("returns a Store-owned signed read URL for an uploaded third-theme slide", async () => {
    const prisma = prismaMock();
    const imageStorageKey = `storefront/stores/${storeId}/slide.webp`;
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      heroSettings: {
        themeId: "vastra-teal",
        tealSlides: [{ eyebrow: "Heritage", headline: "A collection", description: "Discover more", imageUrl: "", imageStorageKey, mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Shop", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" }],
      },
      featuredProductIds: [],
    });
    const result = await new StorefrontHomepageService(prisma as never, storage as never).get(storeId);
    expect(result.heroSettings.tealSlides[0]!.imageUrl).toBe("https://images.example/product");
    expect(storage.createReadUrl).toHaveBeenCalledWith({ key: imageStorageKey, expiresInSeconds: 3600 });
  });

  it("rejects a featured product from another Store before writing", async () => {
    const prisma = prismaMock();
    prisma.product.count.mockResolvedValue(0);
    const service = new StorefrontHomepageService(
      prisma as never,
      storage as never,
    );
    await expect(service.save(storeId, "actor", input)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
    expect(prisma.product.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        organizationId: storeId,
        id: { in: [productId] },
      }),
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("saves and audits a new Store draft", async () => {
    const prisma = prismaMock();
    const service = new StorefrontHomepageService(
      prisma as never,
      storage as never,
    );
    const fontInput: UpdateStorefrontHomepageDto = {
      ...input,
      heroSettings: { ...input.heroSettings, fontPair: "MANROPE_INTER" },
    };
    await service.save(storeId, "actor", fontInput);
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storeId,
        heroTitle: "A new look",
        heroSettings: fontInput.heroSettings,
      }),
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: storeId,
        actorUserId: "actor",
        action: "STOREFRONT_HOMEPAGE_DRAFT_SAVED",
      }),
    });
  });

  it("rejects stale versions without writing an audit record", async () => {
    const prisma = prismaMock();
    prisma.storefrontHomepageDraft.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      new StorefrontHomepageService(prisma as never, storage as never).save(
        storeId,
        "actor",
        {
          ...input,
          version: 2,
        },
      ),
    ).rejects.toMatchObject({ status: HttpStatus.CONFLICT });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it("requires Store-scoped view and update permissions before reading or saving", async () => {
    const auth = {
      requireAccessUser: vi
        .fn()
        .mockResolvedValue({ id: "actor", authSessionId: "session" }),
    };
    const impersonation = {
      resolveStoreContext: vi.fn().mockResolvedValue(undefined),
    };
    const rbac = {
      requireStoreResourcePermission: vi.fn().mockResolvedValue(undefined),
    };
    const homepage = {
      get: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockResolvedValue({}),
      createAssetUploadIntent: vi.fn().mockResolvedValue({}),
    };
    const controller = new StorefrontHomepageController(
      auth as never,
      impersonation as never,
      rbac as never,
      homepage as never,
    );
    const request = { headers: { authorization: "Bearer token" } } as never;
    await controller.get(request, storeId);
    await controller.save(request, storeId, input);
    await controller.createAssetUploadIntent(request, storeId, {
      contentType: "image/webp",
      sizeBytes: 1000,
    });
    expect(homepage.createAssetUploadIntent).toHaveBeenCalledWith(storeId, {
      contentType: "image/webp",
      sizeBytes: 1000,
    });
    expect(impersonation.resolveStoreContext).toHaveBeenCalledWith(
      "actor",
      storeId,
      "session",
    );
    expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "actor",
      storeId,
      STORE_PERMISSION_CODES.storesView,
      "session",
    );
    expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "actor",
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
      "session",
    );
    rbac.requireStoreResourcePermission.mockRejectedValueOnce(
      new ApiErrorException(HttpStatus.FORBIDDEN, "DENIED", "Denied"),
    );
    await expect(controller.get(request, otherStoreId)).rejects.toBeInstanceOf(
      ApiErrorException,
    );
    expect(homepage.get).toHaveBeenCalledTimes(1);
  });

  it("hides inactive featured products from the preview projection", async () => {
    const prisma = prismaMock();
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      ...input,
      featuredProductIds: [productId],
      updatedAt: new Date(),
      version: 1,
    });
    const result = await new StorefrontHomepageService(
      prisma as never,
      storage as never,
    ).get(storeId);
    expect(result.featuredProducts).toEqual([]);
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ organizationId: storeId, active: true }),
      select: expect.any(Object),
    });
  });

  it("signs Store product images for the private preview", async () => {
    const prisma = prismaMock();
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      ...input,
      featuredProductIds: [productId],
      updatedAt: new Date(),
      version: 1,
    });
    prisma.product.findMany.mockResolvedValue([
      {
        id: productId,
        name: "Coat",
        imageUrl: null,
        imageStorageKey: `stores/${storeId}/coat.webp`,
        priceAmountCents: 10000,
        priceCurrency: "INR",
      },
    ]);
    const result = await new StorefrontHomepageService(
      prisma as never,
      storage as never,
    ).get(storeId);
    expect(result.featuredProducts[0]?.imageUrl).toBe(
      "https://images.example/product",
    );
    expect(result.catalogProducts[0]?.imageUrl).toBe(
      "https://images.example/product",
    );
    expect(storage.createReadUrl).toHaveBeenCalledWith({
      key: `stores/${storeId}/coat.webp`,
      expiresInSeconds: 900,
    });
  });

  it("rejects unsafe image URLs and duplicate featured IDs", async () => {
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroImageUrl: "http://example.com/hero.jpg",
      featuredProductIds: [productId, productId],
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(["heroImageUrl", "featuredProductIds"]),
    );
  });

  it("validates hero colors, logo, and carousel image URLs", async () => {
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: {
        ...input.heroSettings,
        backgroundColor: "red",
        fontPair: "untrusted-font",
        logoUrl: "javascript:alert(1)",
        carouselImageUrls: [
          "http://example.com/image.jpg",
          ...Array(9).fill(""),
        ],
      },
    });
    const errors = await validate(dto);
    const heroErrors = errors.find(
      (error) => error.property === "heroSettings",
    );
    expect(heroErrors?.children?.map((error) => error.property)).toEqual(
      expect.arrayContaining(["backgroundColor", "fontPair", "logoUrl"]),
    );
  });

  it("limits the website display name", async () => {
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: { ...input.heroSettings, displayName: "A".repeat(121) },
    });
    const errors = await validate(dto);
    expect(
      errors
        .find((error) => error.property === "heroSettings")
        ?.children?.map((error) => error.property),
    ).toContain("displayName");
  });

  it("accepts an older draft update without a website display name", async () => {
    const previousHeroSettings = { ...input.heroSettings };
    delete previousHeroSettings.displayName;
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: previousHeroSettings,
    });
    expect(await validate(dto)).toEqual([]);
  });

  it("bounds and validates the third theme's nested hero slides", async () => {
    const slide = { eyebrow: "Heritage", headline: "A collection", description: "Discover more", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Shop", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" };
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: { ...input.heroSettings, themeId: "vastra-teal", tealSlides: [{ ...slide, headline: "", primaryTarget: "external" }] },
    });
    const errors = await validate(dto);
    expect(errors.find((error) => error.property === "heroSettings")?.children?.find((error) => error.property === "tealSlides")?.children?.length).toBeGreaterThan(0);
    const oversized = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: { ...input.heroSettings, themeId: "vastra-teal", tealSlides: Array(6).fill(slide) },
    });
    expect((await validate(oversized)).find((error) => error.property === "heroSettings")?.children?.map((error) => error.property)).toContain("tealSlides");
  });

  it("accepts the projected third theme draft through strict request validation", async () => {
    const projected = await new StorefrontHomepageService(
      prismaMock() as never,
      storage as never,
    ).get(storeId);
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: { ...projected.heroSettings, themeId: "vastra-teal" },
    });
    expect(await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
  });

  it("accepts and preserves Juice visuals without changing the other themes", async () => {
    const payload = {
      ...input,
      heroSettings: {
        ...input.heroSettings,
        themeId: "frontkit" as const,
        badgeText: "Studio campaign",
        headlineFirst: "For every occasion",
        headlineSecond: "The new collection",
        ctaText: "Explore the edit",
        juiceBackgroundColor: "#230D29",
        juiceAccentColor: "#F8F5E9",
        juiceSoftColor: "#D2C9CE",
        juiceFontPair: "INSTRUMENT_ROBOTO" as const,
        vastraAccentColor: "#641C2C",
        tealAccentColor: "#0B4D4B",
      },
    };
    expect(await validate(plainToInstance(UpdateStorefrontHomepageDto, payload), {
      whitelist: true, forbidNonWhitelisted: true,
    })).toEqual([]);
    const prisma = prismaMock();
    const service = new StorefrontHomepageService(prisma as never, storage as never);
    await service.save(storeId, "actor", payload);
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ heroSettings: expect.objectContaining(payload.heroSettings) }),
    });
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      heroSettings: payload.heroSettings, featuredProductIds: [],
    });
    expect((await service.get(storeId)).heroSettings).toMatchObject(payload.heroSettings);
  });

  it("rejects a third-theme slide image owned by another Store", async () => {
    const prisma = prismaMock();
    await expect(new StorefrontHomepageService(prisma as never, storage as never).save(storeId, "actor", {
      ...input,
      heroSettings: { ...input.heroSettings, themeId: "vastra-teal", tealSlides: [{ eyebrow: "Heritage", headline: "A collection", description: "Discover more", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: `storefront/stores/${otherStoreId}/hero.webp`, primaryLabel: "Shop", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" }] },
    })).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("accepts local signed upload URLs only when backed by Store asset keys", async () => {
    const localUrl = "http://127.0.0.1:9335/signed-image";
    const dto = plainToInstance(UpdateStorefrontHomepageDto, {
      ...input,
      heroSettings: {
        ...input.heroSettings,
        logoUrl: localUrl,
        logoStorageKey: `storefront/stores/${storeId}/logo.webp`,
        carouselImageUrls: [localUrl, ...Array(9).fill("")],
        carouselImageStorageKeys: [
          `storefront/stores/${storeId}/look.webp`,
          ...Array(9).fill(""),
        ],
      },
      bannerImageUrl: localUrl,
      bannerImageStorageKey: `storefront/stores/${storeId}/banner.webp`,
    });
    expect(await validate(dto)).toEqual([]);
    const prisma = prismaMock();
    await expect(
      new StorefrontHomepageService(prisma as never, storage as never).save(
        storeId,
        "actor",
        {
          ...input,
          heroSettings: {
            ...input.heroSettings,
            carouselImageUrls: [localUrl, ...Array(9).fill("")],
          },
        },
      ),
    ).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
  });

  it("creates a Store-owned upload intent for an image", async () => {
    const prisma = prismaMock();
    const result = await new StorefrontHomepageService(
      prisma as never,
      storage as never,
    ).createAssetUploadIntent(storeId, {
      contentType: "image/webp",
      sizeBytes: 1000,
    });
    expect(result.storageKey).toMatch(
      new RegExp(`^storefront/stores/${storeId}/`),
    );
    expect(result.method).toBe("PUT");
    expect(prisma.storefrontHomepageAsset.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ storeId, storageKey: result.storageKey }),
    });
  });

  it("rejects another Store's uploaded image key", async () => {
    const prisma = prismaMock();
    const service = new StorefrontHomepageService(
      prisma as never,
      storage as never,
    );
    await expect(
      service.save(storeId, "actor", {
        ...input,
        heroSettings: {
          ...input.heroSettings,
          logoStorageKey: `storefront/stores/${otherStoreId}/logo.webp`,
        },
      }),
    ).rejects.toMatchObject({ status: HttpStatus.BAD_REQUEST });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("stores image keys and refreshes signed image URLs", async () => {
    const prisma = prismaMock();
    const logoKey = `storefront/stores/${storeId}/logo.webp`;
    const bannerKey = `storefront/stores/${storeId}/banner.webp`;
    prisma.storefrontHomepageAsset.findMany.mockResolvedValue([
      { storageKey: logoKey },
      { storageKey: bannerKey },
    ]);
    const service = new StorefrontHomepageService(
      prisma as never,
      storage as never,
    );
    await service.save(storeId, "actor", {
      ...input,
      heroSettings: {
        ...input.heroSettings,
        logoUrl: "https://images.example/temporary",
        logoStorageKey: logoKey,
      },
      bannerImageUrl: "https://images.example/temporary",
      bannerImageStorageKey: bannerKey,
    });
    expect(prisma.storefrontHomepageDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        heroSettings: expect.objectContaining({
          logoUrl: null,
          logoStorageKey: logoKey,
        }),
        bannerImageUrl: null,
        bannerImageStorageKey: bannerKey,
      }),
    });
    prisma.storefrontHomepageDraft.findUnique.mockResolvedValue({
      ...input,
      heroSettings: {
        ...input.heroSettings,
        logoUrl: null,
        logoStorageKey: logoKey,
      },
      bannerImageUrl: null,
      bannerImageStorageKey: bannerKey,
      featuredProductIds: [],
      version: 1,
      updatedAt: new Date(),
    });
    const result = await service.get(storeId);
    expect(result.heroSettings.logoUrl).toBe("https://images.example/product");
    expect(result.bannerImageUrl).toBe("https://images.example/product");
  });
});
