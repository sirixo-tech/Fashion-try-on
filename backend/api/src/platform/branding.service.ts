import { publicCommerceUrl } from "../catalog/catalog-url-policy.js";
import { Injectable } from "@nestjs/common";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { ApiErrorException } from "../common/api-error.exception.js";

export const BRANDING_KEY = "platform.branding";
type BrandingValue = { logoKey?: string | null; faviconKey?: string | null };
function brandingValue(value: unknown): BrandingValue {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as BrandingValue)
    : {};
}
function validKey(value: unknown, prefix: string): string | null {
  return typeof value === "string" &&
    value.startsWith(prefix) &&
    !value.includes("..") &&
    /^[a-zA-Z0-9/_\-.]+$/.test(value)
    ? value
    : null;
}
@Injectable()
export class BrandingService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: ObjectStorageService,
  ) {}
  async read(storeId?: string) {
    const platform = await this.db.platformSetting.findUnique({
      where: { key: BRANDING_KEY },
      select: { value: true },
    });
    const platformKey = validKey(
      brandingValue(platform?.value).logoKey,
      "branding/platform/",
    );
    const platformFaviconKey = validKey(
      brandingValue(platform?.value).faviconKey,
      "branding/platform/",
    );
    let storeKey: string | null = null,
      storeFaviconKey: string | null = null,
      legacyUrl: string | null = null;
    if (storeId) {
      const store = await this.db.organization.findFirst({
        where: { id: storeId, status: "ACTIVE" },
        select: { settings: true },
      });
      if (!store)
        throw new ApiErrorException(
          404,
          "STORE_NOT_FOUND",
          "This Store is unavailable.",
        );
      const branding = (store.settings as { branding?: BrandingValue } | null)
        ?.branding;
      storeKey = validKey(branding?.logoKey, `branding/stores/${storeId}/`);
      storeFaviconKey = validKey(branding?.faviconKey, `branding/stores/${storeId}/`);
      // Keep existing Store logos until General settings is explicitly configured.
      if (!branding || !Object.prototype.hasOwnProperty.call(branding, "logoKey")) {
        const draft = await this.db.storefrontHomepageDraft.findUnique({
          where: { storeId },
          select: { heroSettings: true },
        });
        const hero = draft?.heroSettings as {
          logoStorageKey?: string;
          logoUrl?: string;
        } | null;
        const key = validKey(
          hero?.logoStorageKey,
          `storefront/stores/${storeId}/`,
        );
        if (
          key &&
          (await this.db.storefrontHomepageAsset.findFirst({
            where: { storeId, storageKey: key },
            select: { id: true },
          }))
        )
          storeKey = key;
        else if (!hero?.logoStorageKey && typeof hero?.logoUrl === "string") {
          try {
            const url = publicCommerceUrl(hero.logoUrl);
            if (url.protocol === "https:" && !url.username && !url.password)
              legacyUrl = url.href;
          } catch {}
        }
      }
    }
    const signed = (key: string | null) =>
      key ? this.storage.createReadUrl({ key, expiresInSeconds: 3600 }) : null;
    const platformLogoUrl = signed(platformKey),
      storeLogoUrl = signed(storeKey) ?? legacyUrl;
    const platformFaviconUrl = signed(platformFaviconKey),
      storeFaviconUrl = signed(storeFaviconKey);
    return {
      logoUrl: storeLogoUrl ?? platformLogoUrl,
      platformLogoUrl,
      storeLogoUrl,
      customLogo: storeId ? !!storeLogoUrl : !!platformKey,
      faviconUrl: storeFaviconUrl ?? platformFaviconUrl,
      platformFaviconUrl,
      storeFaviconUrl,
      customFavicon: storeId ? !!storeFaviconKey : !!platformFaviconKey,
      version: createHash("sha256")
        .update([storeKey ?? legacyUrl ?? platformKey ?? "bundled", storeFaviconKey ?? platformFaviconKey ?? "bundled"].join(":"))
        .digest("hex")
        .slice(0, 24),
    };
  }
  async normalize(bytes: Buffer, mime: string) {
    if (
      !bytes.length ||
      bytes.length > 2 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(mime)
    )
      throw invalid();
    try {
      const image = sharp(bytes, { limitInputPixels: 16_000_000 });
      const meta = await image.metadata();
      if (
        !meta.width ||
        !meta.height ||
        (meta.pages ?? 1) > 1 ||
        (
          {
            png: "image/png",
            jpeg: "image/jpeg",
            webp: "image/webp",
          } as Record<string, string>
        )[meta.format ?? ""] !== mime
      )
        throw invalid();
      return await image
        .rotate()
        .resize({
          width: 1024,
          height: 512,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 90 })
        .toBuffer();
    } catch {
      throw invalid();
    }
  }
  async save(input: {
    storeId?: string;
    actorId: string;
    bytes?: Buffer;
    mime?: string;
    authorize: () => Promise<unknown>;
    kind?: "logo" | "favicon";
  }) {
    const kind = input.kind ?? "logo";
    const field = kind === "logo" ? "logoKey" : "faviconKey";
    const scope = input.storeId ? `stores/${input.storeId}` : "platform";
    const key = input.bytes
      ? `branding/${scope}/${createSelfxId()}.${kind === "logo" ? "webp" : input.mime === "image/png" ? "png" : "ico"}`
      : null;
    if (key)
      await this.storage.putObject({
        key,
        contentType: kind === "logo" ? "image/webp" : input.mime === "image/png" ? "image/png" : "image/x-icon",
        body: kind === "logo" ? await this.normalize(input.bytes!, input.mime ?? "") : await this.normalizeFavicon(input.bytes!, input.mime ?? ""),
      });
    try {
      await this.db.$transaction(async (tx) => {
        if (input.storeId) {
          const rows = await tx.$queryRaw<
            { settings: Prisma.JsonValue }[]
          >`SELECT settings FROM organizations WHERE id=${input.storeId}::uuid AND status='ACTIVE' FOR UPDATE`;
          if (!rows.length)
            throw new ApiErrorException(
              404,
              "STORE_NOT_FOUND",
              "This Store is unavailable.",
            );
          await input.authorize();
          const old = validKey(
            (rows[0]!.settings as { branding?: BrandingValue } | null)?.branding
              ?.[field],
            `branding/stores/${input.storeId}/`,
          );
          await tx.$executeRaw`UPDATE organizations SET settings=jsonb_set(COALESCE(settings,'{}'::jsonb),'{branding}',(CASE WHEN jsonb_typeof(settings->'branding')='object' THEN settings->'branding' ELSE '{}'::jsonb END) || jsonb_build_object(${field},${key}::text),true),updated_at=CURRENT_TIMESTAMP WHERE id=${input.storeId}::uuid`;
          if (old)
            await tx.deletedStoreObject.upsert({
              where: { storageKey: old },
              create: { storageKey: old },
              update: {},
            });
        } else {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${BRANDING_KEY})::bigint)`;
          await input.authorize();
          const old = await tx.platformSetting.findUnique({
            where: { key: BRANDING_KEY },
            select: { value: true },
          });
          await tx.platformSetting.upsert({
            where: { key: BRANDING_KEY },
            create: { key: BRANDING_KEY, value: { [field]: key } },
            update: { value: { ...brandingValue(old?.value), [field]: key } },
          });
          const oldKey = validKey(
            brandingValue(old?.value)[field],
            "branding/platform/",
          );
          if (oldKey)
            await tx.deletedStoreObject.upsert({
              where: { storageKey: oldKey },
              create: { storageKey: oldKey },
              update: {},
            });
        }
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            actorUserId: input.actorId,
            organizationId: input.storeId ?? null,
            action: kind === "logo" ? "BRANDING_LOGO_UPDATED" : "BRANDING_FAVICON_UPDATED",
            resourceType: "branding",
            resourceId: input.storeId ?? "platform",
            metadata: { [kind === "logo" ? "customLogo" : "customFavicon"]: key != null },
          },
        });
      });
    } catch (error) {
      if (key) await this.storage.deleteObject(key).catch(() => {});
      throw error;
    }
    return this.read(input.storeId);
  }
  async normalizeFavicon(bytes: Buffer, mime: string) {
    if (!bytes.length || bytes.length > 1024 * 1024) throw invalidFavicon();
    if (mime === "image/png") {
      try {
        const image = sharp(bytes, { limitInputPixels: 1_048_576 });
        const meta = await image.metadata();
        if (meta.format !== "png" || !meta.width || !meta.height || (meta.pages ?? 1) > 1) throw invalidFavicon();
        return await image.resize({ width: 256, height: 256, fit: "inside", withoutEnlargement: true }).png().toBuffer();
      } catch { throw invalidFavicon(); }
    }
    if (!["image/x-icon", "image/vnd.microsoft.icon", "application/octet-stream"].includes(mime) || bytes.length < 22 || bytes.readUInt16LE(0) !== 0 || bytes.readUInt16LE(2) !== 1) throw invalidFavicon();
    const count = bytes.readUInt16LE(4);
    if (count < 1 || count > 16 || bytes.length < 6 + count * 16) throw invalidFavicon();
    for (let i = 0; i < count; i++) {
      const entry = 6 + i * 16;
      const size = bytes.readUInt32LE(entry + 8), offset = bytes.readUInt32LE(entry + 12);
      if (!size || offset < 6 + count * 16 || offset + size > bytes.length) throw invalidFavicon();
    }
    return bytes;
  }
}
function invalidFavicon() {
  return new ApiErrorException(400, "BRANDING_FAVICON_INVALID", "Choose a PNG or ICO favicon up to 1 MB.");
}
function invalid() {
  return new ApiErrorException(
    400,
    "BRANDING_LOGO_INVALID",
    "Choose a PNG, JPEG or WebP logo up to 2 MB.",
  );
}
