import { HttpStatus, Injectable } from "@nestjs/common";
import {
  CatalogProductScope,
  OrganizationStatus,
  Prisma,
} from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import type {
  CreateStorefrontHomepageAssetUploadDto,
  FrontkitHeroSettingsDto,
  UpdateStorefrontHomepageDto,
} from "./dto/storefront-homepage.dto.js";

const DEFAULT_HERO_SETTINGS: FrontkitHeroSettingsDto = {
  themeId: "frontkit",
  atelierBackgroundColor: "#FFFAF0",
  atelierAccentColor: "#252525",
  atelierSoftColor: "#EFEADF",
  atelierFontPair: "LATO_COURIER",
  atelierImageUrls: Array(4).fill(""),
  atelierImageStorageKeys: Array(4).fill(""),
  vastraaBackgroundColor: "#FAF7F0",
  vastraaAccentColor: "#641C2C",
  vastraaSoftColor: "#E8DFD2",
  vastraaImageUrls: Array(3).fill(""),
  vastraaImageStorageKeys: Array(3).fill(""),
  juiceBackgroundColor: "#230D29",
  juiceAccentColor: "#F8F5E9",
  juiceSoftColor: "#D2C9CE",
  juiceFontPair: "INSTRUMENT_ROBOTO",
  tealSlides: [
    { eyebrow: "The heritage collection", headline: "Woven with heritage. Designed for today.", description: "Discover textiles and considered styles for every occasion.", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Explore the collection", primaryTarget: "products", secondaryLabel: "Shop by category", secondaryTarget: "categories" },
    { eyebrow: "The new edit", headline: "Crafted for the moments that matter.", description: "Find your next favourite piece in this Store's collection.", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Discover new arrivals", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" },
  ],
  tealBackgroundColor: "#FAF7F0",
  tealAccentColor: "#0B4D4B",
  tealSoftColor: "#E8DFD2",
  vastraBackgroundColor: "#FAF8F3",
  vastraAccentColor: "#641C2C",
  vastraSoftColor: "#E8DFD2",
  vastraImageUrls: Array(8).fill(""),
  vastraImageStorageKeys: Array(8).fill(""),
  displayName: "",
  logoUrl: null,
  logoStorageKey: "",
  backgroundColor: "#FFF8F2",
  accentColor: "#FF7119",
  softColor: "#FFE2CF",
  fontPair: "INTER_MANROPE",
  badgeText: "Curated for every day",
  headlineFirst: "The new edit",
  headlineSecond: "Made for your moments",
  ctaText: "Shop the collection",
  carouselImageUrls: Array(10).fill(""),
  carouselImageStorageKeys: Array(10).fill(""),
};

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 12 * 1024 * 1024;
const readUrlSeconds = 3600;

@Injectable()
export class StorefrontHomepageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorageService,
  ) {}

  async get(storeId: string) {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { name: true, status: true },
    });
    if (!store || store.status === OrganizationStatus.ARCHIVED) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        "STORE_NOT_FOUND",
        "Store was not found.",
      );
    }
    const draft = await this.prisma.storefrontHomepageDraft.findUnique({
      where: { storeId },
    });
    const featuredProductIds = draft?.featuredProductIds ?? [];
    const productScope = {
      organizationId: storeId,
      scope: CatalogProductScope.STORE,
      active: true,
      catalogKey: { startsWith: `store:${storeId}:product:` },
    };
    const productSelect = {
      id: true,
      name: true,
      imageUrl: true,
      imageStorageKey: true,
      priceAmountCents: true,
      priceCurrency: true,
    } as const;
    const catalogProducts = await this.prisma.product.findMany({
      where: productScope,
      orderBy: { createdAt: "desc" },
      take: 6,
      select: productSelect,
    });
    const products = featuredProductIds.length
      ? await this.prisma.product.findMany({
          where: {
            id: { in: featuredProductIds },
            ...productScope,
          },
          select: productSelect,
        })
      : [];
    const projected = new Map(
      [...catalogProducts, ...products].map((product) => [
        product.id,
        {
          id: product.id,
          name: product.name,
          imageUrl:
            product.imageUrl ??
            (product.imageStorageKey
              ? this.storage.createReadUrl({
                  key: product.imageStorageKey,
                  expiresInSeconds: 900,
                })
              : null),
          priceAmountCents: product.priceAmountCents,
          priceCurrency: product.priceCurrency,
        },
      ]),
    );
    const heroSettings = this.projectHeroSettings(draft?.heroSettings ?? null);
    return {
      storeId,
      storeName: store.name,
      themeId: heroSettings.themeId,
      version: draft?.version ?? 0,
      updatedAt: draft?.updatedAt ?? null,
      heroSettings,
      heroEyebrow: draft?.heroEyebrow ?? "The new edit",
      heroTitle: draft?.heroTitle ?? "Wear what moves you",
      heroDescription:
        draft?.heroDescription ?? `Discover what's new at ${store.name}.`,
      heroImageUrl: draft?.heroImageUrl ?? null,
      bannerTitle: draft?.bannerTitle ?? "A fresh point of view",
      bannerDescription:
        draft?.bannerDescription ??
        "Explore pieces for the moments that matter.",
      bannerImageUrl: draft?.bannerImageUrl ?? null,
      bannerImageStorageKey: draft?.bannerImageStorageKey ?? null,
      ...(draft?.bannerImageStorageKey
        ? {
            bannerImageUrl: this.storage.createReadUrl({
              key: draft.bannerImageStorageKey,
              expiresInSeconds: readUrlSeconds,
            }),
          }
        : {}),
      featuredProductIds,
      catalogProducts: catalogProducts.flatMap((product) => {
        const item = projected.get(product.id);
        return item ? [item] : [];
      }),
      featuredProducts: featuredProductIds.flatMap((id) => {
        const product = projected.get(id);
        return product ? [product] : [];
      }),
    };
  }

  async save(
    storeId: string,
    actorUserId: string,
    input: UpdateStorefrontHomepageDto,
  ) {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { status: true },
    });
    if (!store || store.status === OrganizationStatus.ARCHIVED) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        "STORE_NOT_FOUND",
        "Store was not found.",
      );
    }
    const ids = input.featuredProductIds;
    const heroSettings = input.heroSettings;
    if (
      heroSettings.carouselImageUrls.some(
        (url, index) =>
          url &&
          !heroSettings.carouselImageStorageKeys[index] &&
          !isHttpsUrl(url),
      )
      || heroSettings.vastraImageUrls?.some((url, index) =>
        url && !heroSettings.vastraImageStorageKeys?.[index] && !isHttpsUrl(url),
      )
      || heroSettings.vastraaImageUrls?.some((url, index) =>
        url && !heroSettings.vastraaImageStorageKeys?.[index] && !isHttpsUrl(url),
      )
      || heroSettings.atelierImageUrls?.some((url, index) =>
        url && !heroSettings.atelierImageStorageKeys?.[index] && !isHttpsUrl(url),
      )
      || heroSettings.tealSlides?.some((slide) =>
        (slide.imageUrl && !slide.imageStorageKey && !isHttpsUrl(slide.imageUrl))
        || (slide.mobileImageUrl && !slide.mobileImageStorageKey && !isHttpsUrl(slide.mobileImageUrl)),
      )
    ) {
      throw new ApiErrorException(
        HttpStatus.BAD_REQUEST,
        "STOREFRONT_IMAGE_URL_INVALID",
        "Use an HTTPS image URL or upload an image.",
      );
    }
    const assetKeys = [
      heroSettings.logoStorageKey,
      ...heroSettings.carouselImageStorageKeys,
      ...(heroSettings.vastraImageStorageKeys ?? []),
      ...(heroSettings.vastraaImageStorageKeys ?? []),
      ...(heroSettings.atelierImageStorageKeys ?? []),
      ...(heroSettings.tealSlides ?? []).map((slide) => slide.imageStorageKey),
      ...(heroSettings.tealSlides ?? []).map((slide) => slide.mobileImageStorageKey),
      input.bannerImageStorageKey,
    ].filter((key): key is string => Boolean(key));
    const uniqueAssetKeys = [...new Set(assetKeys)];
    if (uniqueAssetKeys.length) {
      const prefix = `storefront/stores/${storeId}/`;
      if (uniqueAssetKeys.some((key) => !key.startsWith(prefix))) {
        throw invalidAsset();
      }
      const assets = await this.prisma.storefrontHomepageAsset.findMany({
        where: { storeId, storageKey: { in: uniqueAssetKeys } },
        select: { storageKey: true },
      });
      if (assets.length !== uniqueAssetKeys.length) throw invalidAsset();
      try {
        const heads = await Promise.all(
          uniqueAssetKeys.map((key) => this.storage.headObject(key, 5000)),
        );
        if (
          heads.some(
            (head) =>
              !head.contentType ||
              !imageTypes.has(head.contentType) ||
              head.sizeBytes < 1 ||
              head.sizeBytes > maxImageBytes,
          )
        )
          throw invalidAsset();
      } catch {
        throw invalidAsset();
      }
    }
    if (ids.length) {
      const count = await this.prisma.product.count({
        where: {
          id: { in: ids },
          organizationId: storeId,
          scope: CatalogProductScope.STORE,
          active: true,
          catalogKey: { startsWith: `store:${storeId}:product:` },
        },
      });
      if (count !== ids.length) {
        throw new ApiErrorException(
          HttpStatus.BAD_REQUEST,
          "STOREFRONT_PRODUCT_INVALID",
          "Choose active native products from this Store.",
        );
      }
    }
    const { tealSlides, ...baseHeroSettings } = heroSettings;
    const data = {
      heroSettings: {
        ...baseHeroSettings,
        logoUrl: heroSettings.logoStorageKey ? null : heroSettings.logoUrl,
        carouselImageUrls: heroSettings.carouselImageUrls.map((url, index) =>
          heroSettings.carouselImageStorageKeys[index] ? "" : url,
        ),
        ...(heroSettings.vastraImageUrls ? {
          vastraImageUrls: heroSettings.vastraImageUrls.map((url, index) =>
            heroSettings.vastraImageStorageKeys?.[index] ? "" : url,
          ),
        } : {}),
        ...(heroSettings.vastraaImageUrls ? {
          vastraaImageUrls: heroSettings.vastraaImageUrls.map((url, index) =>
            heroSettings.vastraaImageStorageKeys?.[index] ? "" : url,
          ),
        } : {}),
        ...(heroSettings.atelierImageUrls ? {
          atelierImageUrls: heroSettings.atelierImageUrls.map((url, index) =>
            heroSettings.atelierImageStorageKeys?.[index] ? "" : url,
          ),
        } : {}),
        ...(tealSlides ? {
          tealSlides: tealSlides.map((slide) => ({
            eyebrow: slide.eyebrow,
            headline: slide.headline,
            description: slide.description,
            imageUrl: slide.imageStorageKey ? "" : slide.imageUrl,
            imageStorageKey: slide.imageStorageKey,
            mobileImageUrl: slide.mobileImageStorageKey ? "" : slide.mobileImageUrl,
            mobileImageStorageKey: slide.mobileImageStorageKey,
            primaryLabel: slide.primaryLabel,
            primaryTarget: slide.primaryTarget,
            secondaryLabel: slide.secondaryLabel,
            secondaryTarget: slide.secondaryTarget,
          })),
        } : {}),
      } as Prisma.InputJsonValue,
      heroEyebrow: input.heroEyebrow.trim(),
      heroTitle: input.heroTitle.trim(),
      heroDescription: input.heroDescription.trim(),
      heroImageUrl: input.heroImageUrl?.trim() || null,
      bannerTitle: input.bannerTitle.trim(),
      bannerDescription: input.bannerDescription.trim(),
      bannerImageUrl: input.bannerImageStorageKey
        ? null
        : input.bannerImageUrl?.trim() || null,
      bannerImageStorageKey: input.bannerImageStorageKey || null,
      featuredProductIds: ids,
    };
    try {
      await this.prisma.$transaction(async (tx) => {
        if (input.version === 0) {
          await tx.storefrontHomepageDraft.create({
            data: { storeId, ...data },
          });
        } else {
          const updated = await tx.storefrontHomepageDraft.updateMany({
            where: { storeId, version: input.version },
            data: { ...data, version: { increment: 1 } },
          });
          if (updated.count !== 1) throw staleDraft();
        }
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            organizationId: storeId,
            actorUserId,
            action: "STOREFRONT_HOMEPAGE_DRAFT_SAVED",
            resourceType: "storefront_homepage_draft",
            resourceId: storeId,
            metadata: { version: input.version + 1 },
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw staleDraft();
      }
      throw error;
    }
    return this.get(storeId);
  }

  async createAssetUploadIntent(
    storeId: string,
    input: CreateStorefrontHomepageAssetUploadDto,
  ) {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { status: true },
    });
    if (!store || store.status === OrganizationStatus.ARCHIVED) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        "STORE_NOT_FOUND",
        "Store was not found.",
      );
    }
    const extension =
      input.contentType === "image/png"
        ? "png"
        : input.contentType === "image/webp"
          ? "webp"
          : "jpg";
    const id = createSelfxId();
    const storageKey = `storefront/stores/${storeId}/${id}.${extension}`;
    const uploadUrl = this.storage.createUploadUrl({
      key: storageKey,
      contentType: input.contentType,
      expiresInSeconds: 300,
    });
    await this.prisma.storefrontHomepageAsset.create({
      data: {
        id,
        storeId,
        storageKey,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
      },
    });
    return {
      storageKey,
      uploadUrl,
      readUrl: this.storage.createReadUrl({
        key: storageKey,
        expiresInSeconds: readUrlSeconds,
      }),
      method: "PUT" as const,
      headers: { "Content-Type": input.contentType },
      maxImageBytes,
    };
  }

  private projectHeroSettings(value: Prisma.JsonValue | null) {
    const stored =
      value && !Array.isArray(value) && typeof value === "object"
        ? (value as Partial<FrontkitHeroSettingsDto>)
        : {};
    const settings = { ...DEFAULT_HERO_SETTINGS, ...stored };
    const validColor = (value: unknown, fallback: string) =>
      typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
        ? value
        : fallback;
    const carouselImageStorageKeys = Array.isArray(
      settings.carouselImageStorageKeys,
    )
      ? settings.carouselImageStorageKeys
      : DEFAULT_HERO_SETTINGS.carouselImageStorageKeys;
    const vastraImageStorageKeys = Array.isArray(settings.vastraImageStorageKeys) && settings.vastraImageStorageKeys.length === 8
      ? settings.vastraImageStorageKeys
      : DEFAULT_HERO_SETTINGS.vastraImageStorageKeys!;
    const vastraImageUrls = Array.isArray(settings.vastraImageUrls) && settings.vastraImageUrls.length === 8
      ? settings.vastraImageUrls
      : DEFAULT_HERO_SETTINGS.vastraImageUrls!;
    const atelierImageStorageKeys = Array.isArray(settings.atelierImageStorageKeys) && settings.atelierImageStorageKeys.length === 4
      ? settings.atelierImageStorageKeys : DEFAULT_HERO_SETTINGS.atelierImageStorageKeys!;
    const atelierImageUrls = Array.isArray(settings.atelierImageUrls) && settings.atelierImageUrls.length === 4
      ? settings.atelierImageUrls : DEFAULT_HERO_SETTINGS.atelierImageUrls!;
    const vastraaImageStorageKeys = Array.isArray(settings.vastraaImageStorageKeys) && settings.vastraaImageStorageKeys.length === 3
      ? settings.vastraaImageStorageKeys : DEFAULT_HERO_SETTINGS.vastraaImageStorageKeys!;
    const vastraaImageUrls = Array.isArray(settings.vastraaImageUrls) && settings.vastraaImageUrls.length === 3
      ? settings.vastraaImageUrls : DEFAULT_HERO_SETTINGS.vastraaImageUrls!;
    return {
      ...settings,
      themeId: settings.themeId === "vastra" || settings.themeId === "vastra-teal" || settings.themeId === "atelier" || settings.themeId === "vastraa" ? settings.themeId : "frontkit" as const,
      atelierBackgroundColor: validColor(settings.atelierBackgroundColor, DEFAULT_HERO_SETTINGS.atelierBackgroundColor!),
      atelierAccentColor: validColor(settings.atelierAccentColor, DEFAULT_HERO_SETTINGS.atelierAccentColor!),
      atelierSoftColor: validColor(settings.atelierSoftColor, DEFAULT_HERO_SETTINGS.atelierSoftColor!),
      vastraaBackgroundColor: validColor(settings.vastraaBackgroundColor, DEFAULT_HERO_SETTINGS.vastraaBackgroundColor!),
      vastraaAccentColor: validColor(settings.vastraaAccentColor, DEFAULT_HERO_SETTINGS.vastraaAccentColor!),
      vastraaSoftColor: validColor(settings.vastraaSoftColor, DEFAULT_HERO_SETTINGS.vastraaSoftColor!),
      vastraaImageStorageKeys,
      vastraaImageUrls: vastraaImageUrls.map((url, index) => vastraaImageStorageKeys[index]
        ? this.storage.createReadUrl({ key: vastraaImageStorageKeys[index]!, expiresInSeconds: readUrlSeconds }) : url),
      atelierFontPair: settings.atelierFontPair === "MANROPE_INTER" ? "MANROPE_INTER" as const : "LATO_COURIER" as const,
      atelierImageStorageKeys,
      atelierImageUrls: atelierImageUrls.map((url, index) => atelierImageStorageKeys[index]
        ? this.storage.createReadUrl({ key: atelierImageStorageKeys[index]!, expiresInSeconds: readUrlSeconds }) : url),
      juiceBackgroundColor: validColor(settings.juiceBackgroundColor, DEFAULT_HERO_SETTINGS.juiceBackgroundColor!),
      juiceAccentColor: validColor(settings.juiceAccentColor, DEFAULT_HERO_SETTINGS.juiceAccentColor!),
      juiceSoftColor: validColor(settings.juiceSoftColor, DEFAULT_HERO_SETTINGS.juiceSoftColor!),
      juiceFontPair: ["INSTRUMENT_ROBOTO", "INTER_MANROPE", "FIGTREE_MANROPE", "MANROPE_INTER"].includes(settings.juiceFontPair ?? "")
        ? settings.juiceFontPair
        : DEFAULT_HERO_SETTINGS.juiceFontPair,
      tealSlides: Array.isArray(settings.tealSlides) && settings.tealSlides.length >= 1 && settings.tealSlides.length <= 5
        ? settings.tealSlides.map((slide) => ({
            ...slide,
            mobileImageStorageKey: slide.mobileImageStorageKey ?? "",
            imageUrl: slide.imageStorageKey
              ? this.storage.createReadUrl({ key: slide.imageStorageKey, expiresInSeconds: readUrlSeconds })
              : slide.imageUrl,
            mobileImageUrl: slide.mobileImageStorageKey
              ? this.storage.createReadUrl({ key: slide.mobileImageStorageKey, expiresInSeconds: readUrlSeconds })
              : slide.mobileImageUrl ?? "",
          }))
        : DEFAULT_HERO_SETTINGS.tealSlides!,
      tealBackgroundColor: validColor(settings.tealBackgroundColor, DEFAULT_HERO_SETTINGS.tealBackgroundColor!),
      tealAccentColor: validColor(settings.tealAccentColor, DEFAULT_HERO_SETTINGS.tealAccentColor!),
      tealSoftColor: validColor(settings.tealSoftColor, DEFAULT_HERO_SETTINGS.tealSoftColor!),
      vastraBackgroundColor: validColor(settings.vastraBackgroundColor, DEFAULT_HERO_SETTINGS.vastraBackgroundColor!),
      vastraAccentColor: validColor(settings.vastraAccentColor, DEFAULT_HERO_SETTINGS.vastraAccentColor!),
      vastraSoftColor: validColor(settings.vastraSoftColor, DEFAULT_HERO_SETTINGS.vastraSoftColor!),
      vastraImageStorageKeys,
      vastraImageUrls: vastraImageUrls.map((url, index) =>
        vastraImageStorageKeys[index]
          ? this.storage.createReadUrl({ key: vastraImageStorageKeys[index]!, expiresInSeconds: readUrlSeconds })
          : url,
      ),
      backgroundColor: validColor(
        settings.backgroundColor,
        DEFAULT_HERO_SETTINGS.backgroundColor,
      ),
      accentColor: validColor(
        settings.accentColor,
        DEFAULT_HERO_SETTINGS.accentColor,
      ),
      softColor: validColor(
        settings.softColor,
        DEFAULT_HERO_SETTINGS.softColor,
      ),
      fontPair: ["INTER_MANROPE", "FIGTREE_MANROPE", "MANROPE_INTER"].includes(
        settings.fontPair ?? "",
      )
        ? settings.fontPair
        : DEFAULT_HERO_SETTINGS.fontPair,
      badgeText:
        settings.badgeText === "Virtual Try-On for stores & shoppers"
          ? DEFAULT_HERO_SETTINGS.badgeText
          : settings.badgeText,
      headlineFirst:
        settings.headlineFirst === "Try the look"
          ? DEFAULT_HERO_SETTINGS.headlineFirst
          : settings.headlineFirst,
      headlineSecond:
        settings.headlineSecond === "before you decide to buy"
          ? DEFAULT_HERO_SETTINGS.headlineSecond
          : settings.headlineSecond,
      ctaText:
        settings.ctaText === "Get started"
          ? DEFAULT_HERO_SETTINGS.ctaText
          : settings.ctaText,
      logoUrl: settings.logoStorageKey
        ? this.storage.createReadUrl({
            key: settings.logoStorageKey,
            expiresInSeconds: readUrlSeconds,
          })
        : settings.logoUrl,
      carouselImageStorageKeys,
      carouselImageUrls: settings.carouselImageUrls.map((url, index) =>
        carouselImageStorageKeys[index]
          ? this.storage.createReadUrl({
              key: carouselImageStorageKeys[index]!,
              expiresInSeconds: readUrlSeconds,
            })
          : url,
      ),
    };
  }
}

function invalidAsset() {
  return new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    "STOREFRONT_ASSET_INVALID",
    "Choose a completed image upload from this Store.",
  );
}

function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function staleDraft() {
  return new ApiErrorException(
    HttpStatus.CONFLICT,
    "STOREFRONT_DRAFT_STALE",
    "This homepage was changed elsewhere. Reload before saving again.",
  );
}
