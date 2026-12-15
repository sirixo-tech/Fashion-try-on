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
type LogoValue = { logoKey?: string | null };
function logo(value: unknown): LogoValue {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as LogoValue)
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
      logo(platform?.value).logoKey,
      "branding/platform/",
    );
    let storeKey: string | null = null,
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
      const branding = (store.settings as { branding?: LogoValue } | null)
        ?.branding;
      storeKey = validKey(branding?.logoKey, `branding/stores/${storeId}/`);
      // Keep existing Store logos until General settings is explicitly configured.
      if (!branding) {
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
    return {
      logoUrl: storeLogoUrl ?? platformLogoUrl,
      platformLogoUrl,
      storeLogoUrl,
      customLogo: storeId ? !!storeLogoUrl : !!platformKey,
      version: createHash("sha256")
        .update(storeKey ?? legacyUrl ?? platformKey ?? "bundled")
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
  }) {
    const scope = input.storeId ? `stores/${input.storeId}` : "platform";
    const key = input.bytes
      ? `branding/${scope}/${createSelfxId()}.webp`
      : null;
    if (key)
      await this.storage.putObject({
        key,
        contentType: "image/webp",
        body: await this.normalize(input.bytes!, input.mime ?? ""),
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
            (rows[0]!.settings as { branding?: LogoValue } | null)?.branding
              ?.logoKey,
            `branding/stores/${input.storeId}/`,
          );
          await tx.$executeRaw`UPDATE organizations SET settings=jsonb_set(COALESCE(settings,'{}'::jsonb),'{branding}',${JSON.stringify({ logoKey: key })}::jsonb),updated_at=CURRENT_TIMESTAMP WHERE id=${input.storeId}::uuid`;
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
            create: { key: BRANDING_KEY, value: { logoKey: key } },
            update: { value: { logoKey: key } },
          });
          const oldKey = validKey(
            logo(old?.value).logoKey,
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
            action: "BRANDING_LOGO_UPDATED",
            resourceType: "branding",
            resourceId: input.storeId ?? "platform",
            metadata: { customLogo: key != null },
          },
        });
      });
    } catch (error) {
      if (key) await this.storage.deleteObject(key).catch(() => {});
      throw error;
    }
    return this.read(input.storeId);
  }
}
function invalid() {
  return new ApiErrorException(
    400,
    "BRANDING_LOGO_INVALID",
    "Choose a PNG, JPEG or WebP logo up to 2 MB.",
  );
}
