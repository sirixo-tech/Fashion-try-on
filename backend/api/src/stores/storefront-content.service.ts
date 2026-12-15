import { HttpStatus, Injectable } from "@nestjs/common";
import {
  CatalogProductScope,
  OrganizationStatus,
  Prisma,
} from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { isUUID } from "class-validator";
import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import type { UpdateStorefrontContentDto } from "./dto/storefront-content.dto.js";
import { defaultStorefrontAboutPage } from "./dto/storefront-about.dto.js";
import { defaultStorefrontContactPage } from "./dto/storefront-contact.dto.js";

const DEFAULT_HEADER_MENU_ID = "b79a7537-c0aa-48f5-8124-66fa2c07dc51";
const DEFAULT_FOOTER_MENU_ID = "e16a7690-a17e-46af-97db-119cb2f2f67b";
const defaultMenus = (): [UpdateStorefrontContentDto["menus"][number], UpdateStorefrontContentDto["menus"][number]] => [
  {
    id: DEFAULT_HEADER_MENU_ID,
    title: "Main menu",
    items: [
      { id: "c9578da8-2a8f-49be-94db-97d27c357ac0", parentId: "", label: "Home", type: "home", target: "" },
      { id: "d34c7a8d-e67b-4d68-886a-63dac21b5046", parentId: "", label: "Collections", type: "collections", target: "" },
      { id: "f2608a39-3d9f-4a77-b675-c9a93dd8cb85", parentId: "", label: "About us", type: "page", target: "about" },
      { id: "8c45d0de-9632-40b1-8f8d-754ea32f6ce5", parentId: "", label: "Contact us", type: "page", target: "contact" },
    ],
  },
  {
    id: DEFAULT_FOOTER_MENU_ID,
    title: "Explore",
    items: [
      { id: "6aef425a-fce5-4a2b-a913-bd3a41038c71", parentId: "", label: "Home", type: "home", target: "" },
      { id: "465e4fb1-1eea-444f-a975-25c6d8b56f0b", parentId: "", label: "Shop collections", type: "collections", target: "" },
      { id: "feabce16-a06b-4d07-a120-f480746acda6", parentId: "", label: "Our story", type: "page", target: "about" },
      { id: "425fdc29-92ee-42d7-a615-3a945b297632", parentId: "", label: "Contact", type: "page", target: "contact" },
    ],
  },
];
function withDefaultMenus<T extends { menus: UpdateStorefrontContentDto["menus"]; headerMenuId: string; footerMenuId: string }>(content: T): T {
  const menus = [...content.menus];
  const [header, footer] = defaultMenus();
  const headerMenuId = menus.some((menu) => menu.id === content.headerMenuId)
    ? content.headerMenuId
    : menus.some((menu) => menu.id === DEFAULT_HEADER_MENU_ID) || menus.length < 8
      ? DEFAULT_HEADER_MENU_ID
      : menus[0]!.id;
  if (headerMenuId === DEFAULT_HEADER_MENU_ID && !menus.some((menu) => menu.id === headerMenuId)) menus.push(header);
  const footerMenuId = menus.some((menu) => menu.id === content.footerMenuId)
    ? content.footerMenuId
    : menus.some((menu) => menu.id === DEFAULT_FOOTER_MENU_ID) || menus.length < 8
      ? DEFAULT_FOOTER_MENU_ID
      : menus[0]!.id;
  if (footerMenuId === DEFAULT_FOOTER_MENU_ID && !menus.some((menu) => menu.id === footerMenuId)) menus.push(footer);
  return { ...content, menus, headerMenuId, footerMenuId };
}

const defaults = () => ({
  aboutPage: defaultStorefrontAboutPage(),
  contactPage: defaultStorefrontContactPage(),
  collections: [],
  menus: defaultMenus(),
  headerMenuId: DEFAULT_HEADER_MENU_ID,
  footerMenuId: DEFAULT_FOOTER_MENU_ID,
  footer: {
    enabled: true,
    about: "",
    copyright: "",
    showEmail: true,
    showPhone: true,
    socialLinks: [],
  },
});
function invalid(message: string): never {
  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    "STOREFRONT_CONTENT_INVALID",
    message,
  );
}
function https(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
function stale() {
  return new ApiErrorException(
    HttpStatus.CONFLICT,
    "STOREFRONT_CONTENT_STALE",
    "Store content changed in another window. Reload before saving again.",
  );
}

function fillBlankContactPage(page: UpdateStorefrontContentDto["contactPage"]) {
  const starter = defaultStorefrontContactPage();
  if (!page) return starter;
  if (
    page.introduction ||
    page.openingHours ||
    page.directionsUrl ||
    page.whatsappNumber
  )
    return page;
  return {
    ...page,
    introduction: starter.introduction,
    openingHours: starter.openingHours,
    directionsUrl: starter.directionsUrl,
    whatsappNumber: starter.whatsappNumber,
    seoTitle: page.seoTitle || starter.seoTitle,
    seoDescription: page.seoDescription || starter.seoDescription,
  };
}

function fillBlankAboutPage(page: UpdateStorefrontContentDto["aboutPage"]) {
  const starter = defaultStorefrontAboutPage();
  if (!page) return starter;
  if (
    page.introduction ||
    page.imageUrl ||
    page.imageStorageKey ||
    page.sections.some(
      (section) =>
        section.body ||
        section.imageUrl ||
        section.imageStorageKey ||
        section.cards.length ||
        section.buttons.length ||
        section.personName ||
        section.personRole,
    )
  )
    return page;
  return {
    ...page,
    introduction: starter.introduction,
    seoTitle: page.seoTitle || starter.seoTitle,
    seoDescription: page.seoDescription || starter.seoDescription,
    sections: (page.sections.length ? page.sections : starter.sections).map(
      (section) => {
        const sample = starter.sections.find((item) => item.id === section.id)!;
        return {
          ...section,
          body: sample.body,
          cards: sample.cards,
          buttons: sample.buttons,
          personName: sample.personName,
          personRole: sample.personRole,
        };
      },
    ),
  };
}

@Injectable()
export class StorefrontContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorageService,
  ) {}

  private async requireStore(storeId: string) {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { status: true },
    });
    if (!store || store.status === OrganizationStatus.ARCHIVED)
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        "STORE_NOT_FOUND",
        "Store was not found.",
      );
  }
  private productScope(storeId: string) {
    return {
      organizationId: storeId,
      scope: CatalogProductScope.STORE,
      active: true,
      catalogKey: { startsWith: `store:${storeId}:product:` },
    };
  }
  async get(storeId: string) {
    await this.requireStore(storeId);
    const row = await this.prisma.storefrontContent.findUnique({
      where: { storeId },
    });
    const content = withDefaultMenus(row
      ? (row.content as unknown as Omit<UpdateStorefrontContentDto, "version">)
      : defaults());
    const products = await this.prisma.product.findMany({
      where: this.productScope(storeId),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        vtoEnabled: true,
        productUrl: true,
        imageUrl: true,
        imageStorageKey: true,
        priceAmountCents: true,
        priceCurrency: true,
        createdAt: true,
        category: { select: { name: true, slug: true } },
        stockSettings: {
          select: {
            variants: {
              where: { active: true },
              select: { size: true, color: true, stockQuantity: true, priceOverrideAmountCents: true },
            },
            colorImages: true,
          },
        },
      },
    });
    return {
      ...content,
      aboutPage: this.projectAbout(fillBlankAboutPage(content.aboutPage)),
      contactPage: fillBlankContactPage(content.contactPage),
      version: row?.version ?? 0,
      collections: content.collections.map((collection) => ({
        ...collection,
        imageUrl: collection.imageStorageKey
          ? this.storage.createReadUrl({
              key: collection.imageStorageKey,
              expiresInSeconds: 3600,
            })
          : collection.imageUrl,
      })),
      products: products.map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        vtoEnabled: product.vtoEnabled,
        productUrl: product.productUrl,
        imageUrl:
          product.imageUrl ||
          (product.imageStorageKey
            ? this.storage.createReadUrl({
                key: product.imageStorageKey,
                expiresInSeconds: 900,
              })
            : null),
        priceAmountCents: product.priceAmountCents,
        priceCurrency: product.priceCurrency,
        categoryName: product.category.name,
        categorySlug: product.category.slug,
        sizes: [...new Set(
          product.stockSettings?.variants.flatMap((variant) =>
            variant.size ? [variant.size] : [],
          ) ?? [],
        )],
        colors: [...new Set(
          product.stockSettings?.variants.flatMap((variant) =>
            variant.color ? [variant.color] : [],
          ) ?? [],
        )],
        inStock: product.stockSettings
          ? product.stockSettings.variants.some((variant) => variant.stockQuantity > 0)
          : null,
        variants: product.stockSettings?.variants.map((variant) => ({
          size: variant.size,
          color: variant.color,
          stockQuantity: variant.stockQuantity,
          priceOverrideAmountCents: variant.priceOverrideAmountCents,
        })) ?? [],
        colorImages: (Array.isArray(product.stockSettings?.colorImages)
          ? product.stockSettings.colorImages
          : []
        ).flatMap((value) => {
          if (!value || typeof value !== "object" || !("color" in value) || !("storageKey" in value)) return [];
          const image = value as { color: unknown; storageKey: unknown };
          const prefix = `catalog/stores/${storeId}/`;
          if (typeof image.color !== "string" || typeof image.storageKey !== "string" || !image.storageKey.startsWith(prefix)) return [];
          return [{
            color: image.color,
            url: this.storage.createReadUrl({ key: image.storageKey, expiresInSeconds: 900 }),
          }];
        }),
        createdAt: product.createdAt.toISOString(),
      })),
    };
  }
  async save(
    storeId: string,
    actorUserId: string,
    input: UpdateStorefrontContentDto,
  ) {
    await this.requireStore(storeId);
    const { version, ...incoming } = input;
    // Older clients must not erase pages they do not yet send.
    const previous =
      incoming.aboutPage === undefined || incoming.contactPage === undefined
        ? await this.prisma.storefrontContent.findUnique({ where: { storeId } })
        : null;
    const previousContent = previous?.content as unknown as
      Omit<UpdateStorefrontContentDto, "version"> | undefined;
    const content = withDefaultMenus({
      ...incoming,
      aboutPage:
        incoming.aboutPage ??
        previousContent?.aboutPage ??
        defaultStorefrontAboutPage(),
      contactPage:
        incoming.contactPage ??
        previousContent?.contactPage ??
        defaultStorefrontContactPage(),
    });
    if (content.aboutPage.slug === content.contactPage.slug)
      invalid("About and Contact pages need different URL names.");
    if (
      content.contactPage.directionsUrl &&
      !https(content.contactPage.directionsUrl)
    )
      invalid("Use a complete HTTPS directions URL.");
    if (
      new Set(content.collections.map((item) => item.id)).size !==
        content.collections.length ||
      new Set(content.collections.map((item) => item.slug)).size !==
        content.collections.length
    )
      invalid("Collection names in URLs and IDs must be unique.");
    if (
      new Set(content.menus.map((menu) => menu.id)).size !==
      content.menus.length
    )
      invalid("Menu IDs must be unique.");
    for (const assignment of [content.headerMenuId, content.footerMenuId]) {
      if (assignment && !content.menus.some((menu) => menu.id === assignment))
        invalid("Choose an existing Store menu for the header and footer.");
    }
    for (const menu of content.menus) {
      if (new Set(menu.items.map((item) => item.id)).size !== menu.items.length)
        invalid("Menu item IDs must be unique.");
      for (const item of menu.items) {
        if (
          item.parentId &&
          (item.parentId === item.id ||
            !menu.items.some(
              (parent) => parent.id === item.parentId && !parent.parentId,
            ))
        )
          invalid("Menus support two levels. Choose a top-level parent.");
        if (item.type === "external" && !https(item.target))
          invalid("Use a complete HTTPS URL for external links.");
        if (
          item.type === "collection" &&
          !content.collections.some(
            (collection) => collection.id === item.target && collection.visible,
          )
        )
          invalid(
            "Menu links must point to a visible collection from this Store.",
          );
        if (item.type === "product" && !isUUID(item.target))
          invalid("Choose a product from this Store.");
        if (item.type === "page" && !["about", "contact"].includes(item.target))
          invalid("Choose a page from this Store.");
      }
    }
    for (const link of content.footer.socialLinks)
      if (!https(link.url))
        invalid("Use a complete HTTPS URL for social links.");
    for (const collection of content.collections)
      if (
        !collection.imageStorageKey &&
        collection.imageUrl &&
        !https(collection.imageUrl)
      )
        invalid("Use an HTTPS collection image URL or upload a Store image.");
    const aboutImages = [content.aboutPage, ...content.aboutPage.sections];
    for (const image of aboutImages)
      if (image.imageUrl && !image.imageStorageKey && !https(image.imageUrl))
        invalid("Use an HTTPS About image URL or upload a Store image.");
    for (const section of content.aboutPage.sections)
      for (const button of section.buttons) {
        if (
          button.type === "collection" &&
          !content.collections.some(
            (collection) =>
              collection.id === button.target && collection.visible,
          )
        )
          invalid(
            "About buttons must link to a visible collection from this Store.",
          );
      }
    const keys = [
      ...new Set(
        [...content.collections, ...aboutImages]
          .map((item) => item.imageStorageKey)
          .filter(Boolean),
      ),
    ];
    if (keys.length) {
      if (keys.some((key) => !key.startsWith(`storefront/stores/${storeId}/`)))
        invalid("Choose an uploaded Store image.");
      const assets = await this.prisma.storefrontHomepageAsset.findMany({
        where: { storeId, storageKey: { in: keys } },
      });
      if (assets.length !== keys.length)
        invalid("Choose an uploaded Store image.");
      for (const asset of assets) {
        const object = await this.storage.headObject(asset.storageKey);
        if (
          !object ||
          !["image/jpeg", "image/png", "image/webp"].includes(
            object.contentType ?? "",
          ) ||
          !object.sizeBytes ||
          object.sizeBytes > 12 * 1024 * 1024
        )
          invalid("Store image upload is incomplete or invalid.");
      }
    }
    const ids = [
      ...new Set([
        ...content.collections.flatMap((item) => item.productIds),
        ...content.menus.flatMap((menu) =>
          menu.items
            .filter((item) => item.type === "product")
            .map((item) => item.target),
        ),
      ]),
    ];
    if (
      ids.length &&
      (await this.prisma.product.count({
        where: { ...this.productScope(storeId), id: { in: ids } },
      })) !== ids.length
    )
      invalid("Choose active products from this Store.");
    const stored = {
      ...content,
      aboutPage: {
        ...content.aboutPage,
        imageUrl: content.aboutPage.imageStorageKey
          ? ""
          : content.aboutPage.imageUrl.trim(),
        sections: content.aboutPage.sections.map((section) => ({
          ...section,
          imageUrl: section.imageStorageKey ? "" : section.imageUrl.trim(),
        })),
      },
      collections: content.collections.map((collection) => ({
        ...collection,
        title: collection.title.trim(),
        description: collection.description.trim(),
        imageUrl: collection.imageStorageKey ? "" : collection.imageUrl.trim(),
      })),
    } as unknown as Prisma.InputJsonValue;
    try {
      await this.prisma.$transaction(async (tx) => {
        if (version === 0)
          await tx.storefrontContent.create({
            data: { storeId, content: stored },
          });
        else if (
          (
            await tx.storefrontContent.updateMany({
              where: { storeId, version },
              data: { content: stored, version: { increment: 1 } },
            })
          ).count !== 1
        )
          throw stale();
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            organizationId: storeId,
            actorUserId,
            action: "STOREFRONT_CONTENT_SAVED",
            resourceType: "storefront_content",
            resourceId: storeId,
            metadata: { version: version + 1 },
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw stale();
      throw error;
    }
    return this.get(storeId);
  }

  private projectAbout(value: UpdateStorefrontContentDto["aboutPage"]) {
    const page = value ?? defaultStorefrontAboutPage();
    const imageUrl = (image: { imageStorageKey: string; imageUrl: string }) =>
      image.imageStorageKey
        ? this.storage.createReadUrl({
            key: image.imageStorageKey,
            expiresInSeconds: 3600,
          })
        : image.imageUrl;
    return {
      ...page,
      imageUrl: imageUrl(page),
      sections: page.sections.map((section) => ({
        ...section,
        imageUrl: imageUrl(section),
      })),
    };
  }
}
