import { HttpStatus, Injectable } from "@nestjs/common";
import { PhotoBoothPresetCategory, PhotoBoothPresetStatus, Prisma } from "@prisma/client";
import sharp from "sharp";

import { createSelfxId } from "@selfx/database";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import type { DefaultPhotoBoothPreset } from "./photo-booth-presets.defaults.js";

const thumbnailMaxBytes = 2 * 1024 * 1024;
const thumbnailMaxPixels = 16_000_000;
const allowedCategories = Object.values(PhotoBoothPresetCategory);
const allowedStatuses = Object.values(PhotoBoothPresetStatus);

export interface PhotoBoothPresetInput {
  category: PhotoBoothPresetCategory;
  code: string;
  name: string;
  description?: string | null;
  instructions?: string | null;
  frameConfig?: unknown;
  sortOrder?: number;
}

@Injectable()
export class PhotoBoothPresetsService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: ObjectStorageService,
  ) {}

  async listAll(includePrivateSettings: boolean) {
    const rows = await this.db.photoBoothPreset.findMany({
      where: { status: { not: PhotoBoothPresetStatus.ARCHIVED } },
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    });
    return {
      data: rows.map((row) => ({
        ...this.publicFields(row),
        status: row.status,
        ...(includePrivateSettings
          ? { instructions: row.instructions, frameConfig: row.frameConfig }
          : {}),
        isDefault: row.isDefault,
        version: row.version,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    };
  }

  async listPublished() {
    const rows = await this.db.photoBoothPreset.findMany({
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        category: true,
        code: true,
        name: true,
        description: true,
        thumbnailStorageKey: true,
        version: true,
        status: true,
        isDefault: true,
      },
    });
    return {
      data: rows.filter((row) => row.status === PhotoBoothPresetStatus.PUBLISHED).map((row) => this.publicFields(row)),
      hiddenDefaults: rows.filter((row) => row.isDefault && row.status !== PhotoBoothPresetStatus.PUBLISHED)
        .map((row) => ({ category: row.category, code: row.code })),
    };
  }

  async listPublishedOptions() {
    const rows = await this.db.photoBoothPreset.findMany({
      where: { status: PhotoBoothPresetStatus.PUBLISHED },
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { category: true, code: true, name: true },
    });
    return { data: rows };
  }

  async requirePublished(category: string, code: string) {
    if (!allowedCategories.includes(category as PhotoBoothPresetCategory))
      throw missingPreset();
    const row = await this.db.photoBoothPreset.findFirst({
      where: {
        category: category as PhotoBoothPresetCategory,
        code,
        status: PhotoBoothPresetStatus.PUBLISHED,
      },
    });
    if (!row) throw missingPreset();
    return row;
  }

  async create(input: unknown, thumbnail: { bytes: Buffer; mimeType: string }, actorId: string) {
    const value = validateInput(input);
    const thumbnailBytes = await this.normalizeThumbnail(thumbnail.bytes, thumbnail.mimeType);
    const id = createSelfxId();
    const storageKey = `photo-booth/presets/${id}.webp`;
    await this.storage.putObject({ key: storageKey, contentType: "image/webp", body: thumbnailBytes });
    try {
      const row = await this.db.photoBoothPreset.create({
        data: {
          id,
          category: value.category,
          code: value.code,
          name: value.name,
          description: value.description,
          instructions: value.instructions,
          frameConfig: value.frameConfig === null
            ? undefined
            : value.frameConfig as Prisma.InputJsonValue,
          thumbnailStorageKey: storageKey,
          status: PhotoBoothPresetStatus.DRAFT,
          isDefault: false,
          sortOrder: value.sortOrder,
          createdByUserId: actorId,
          updatedByUserId: actorId,
        },
      });
      return this.adminFields(row);
    } catch (error) {
      await this.storage.deleteObject(storageKey).catch(() => undefined);
      if (isUniqueError(error)) throw duplicatePreset();
      throw error;
    }
  }

  async update(
    id: string,
    input: unknown,
    thumbnail: { bytes: Buffer; mimeType: string } | null,
    actorId: string,
  ) {
    const current = await this.db.photoBoothPreset.findUnique({ where: { id } });
    if (!current) throw missingPreset();
    const value = validateInput(input);
    if (current.isDefault && (value.category !== current.category || value.code !== current.code))
      throw invalidPreset("Default preset category and code cannot be changed.");
    const newKey = thumbnail
      ? `photo-booth/presets/${createSelfxId()}.webp`
      : current.thumbnailStorageKey;
    if (thumbnail) {
      await this.storage.putObject({
        key: newKey,
        contentType: "image/webp",
        body: await this.normalizeThumbnail(thumbnail.bytes, thumbnail.mimeType),
      });
    }
    try {
      const updated = await this.db.$transaction(async (tx) => {
        const changed = await tx.photoBoothPreset.updateMany({
          where: { id, version: current.version },
          data: {
            category: value.category,
            code: value.code,
            name: value.name,
            description: value.description,
            instructions: value.instructions,
            frameConfig: value.frameConfig === null
              ? Prisma.DbNull
              : value.frameConfig as Prisma.InputJsonValue,
            thumbnailStorageKey: newKey,
            status: current.status,
            sortOrder: value.sortOrder,
            version: { increment: 1 },
            updatedByUserId: actorId,
          },
        });
        if (changed.count !== 1) throw conflict();
        return tx.photoBoothPreset.findUniqueOrThrow({ where: { id } });
      });
      if (thumbnail && newKey !== current.thumbnailStorageKey)
        await this.storage.deleteObject(current.thumbnailStorageKey).catch(() => undefined);
      return this.adminFields(updated);
    } catch (error) {
      if (thumbnail && newKey !== current.thumbnailStorageKey)
        await this.storage.deleteObject(newKey).catch(() => undefined);
      if (isUniqueError(error)) throw duplicatePreset();
      throw error;
    }
  }

  async setStatus(id: string, statusValue: unknown, expectedVersion: unknown, actorId: string) {
    if (typeof statusValue !== "string" || !allowedStatuses.includes(statusValue as PhotoBoothPresetStatus))
      throw invalidPreset("Choose Draft, Published, or Archived.");
    if (!Number.isInteger(expectedVersion) || (expectedVersion as number) < 1)
      throw invalidPreset("Refresh the preset and try again.");
    const status = statusValue as PhotoBoothPresetStatus;
    const current = await this.db.photoBoothPreset.findUnique({ where: { id } });
    if (!current) throw missingPreset();
    if (current.status === PhotoBoothPresetStatus.ARCHIVED) throw missingPreset();
    if (status === PhotoBoothPresetStatus.PUBLISHED) validatePublishable(current);
    const changed = await this.db.photoBoothPreset.updateMany({
      where: { id, version: expectedVersion as number },
      data: { status, version: { increment: 1 }, updatedByUserId: actorId },
    });
    if (changed.count !== 1) throw conflict();
    return this.adminFields(await this.db.photoBoothPreset.findUniqueOrThrow({ where: { id } }));
  }

  async remove(id: string, expectedVersion: unknown, actorId: string) {
    if (!Number.isInteger(expectedVersion) || (expectedVersion as number) < 1)
      throw invalidPreset("Refresh the preset and try again.");
    const current = await this.db.photoBoothPreset.findUnique({ where: { id } });
    if (!current || current.status === PhotoBoothPresetStatus.ARCHIVED) throw missingPreset();
    const where = { id, version: expectedVersion as number, status: { not: PhotoBoothPresetStatus.ARCHIVED } };
    const changed = current.isDefault
      ? await this.db.photoBoothPreset.updateMany({
          where,
          data: { status: PhotoBoothPresetStatus.ARCHIVED, version: { increment: 1 }, updatedByUserId: actorId },
        })
      : await this.db.photoBoothPreset.deleteMany({ where });
    if (changed.count !== 1) throw conflict();
    // Bundled defaults keep a tombstone so a later sync cannot restore them.
    if (!current.isDefault) await this.storage.deleteObject(current.thumbnailStorageKey).catch(() => undefined);
    return { deleted: true };
  }

  async syncDefaults(defaults: DefaultPhotoBoothPreset[], repoRoot: string) {
    const fs = await import("node:fs/promises");
    for (let index = 0; index < defaults.length; index += 1) {
      const preset = defaults[index]!;
      const existing = await this.db.photoBoothPreset.findUnique({
        where: { category_code: { category: preset.category, code: preset.code } },
        select: { id: true },
      });
      if (existing) continue;
      const source = await fs.readFile(`${repoRoot}/${preset.localThumbnailPath}`);
      const thumbnail = await this.normalizeThumbnail(source, "image/jpeg");
      const id = createSelfxId();
      const storageKey = `photo-booth/defaults/${preset.category.toLowerCase()}/${preset.code.toLowerCase()}.webp`;
      await this.storage.putObject({ key: storageKey, contentType: "image/webp", body: thumbnail });
      try {
        await this.db.photoBoothPreset.create({
          data: {
            id,
            category: preset.category,
            code: preset.code,
            name: preset.name,
            instructions: preset.instructions,
            frameConfig: preset.frameConfig === null
              ? undefined
              : preset.frameConfig as Prisma.InputJsonValue,
            thumbnailStorageKey: storageKey,
            status: PhotoBoothPresetStatus.PUBLISHED,
            isDefault: true,
            sortOrder: index,
          },
        });
      } catch (error) {
        if (!isUniqueError(error)) throw error;
      }
    }
  }

  private adminFields(row: {
    id: string; category: PhotoBoothPresetCategory; code: string; name: string;
    description: string | null; instructions: string | null; frameConfig: unknown;
    thumbnailStorageKey: string; status: PhotoBoothPresetStatus; isDefault: boolean;
    sortOrder: number; version: number; createdAt: Date; updatedAt: Date;
  }) {
    return {
      id: row.id,
      category: row.category,
      code: row.code,
      name: row.name,
      description: row.description,
      instructions: row.instructions,
      frameConfig: row.frameConfig,
      thumbnailUrl: this.thumbnailUrl(row.thumbnailStorageKey),
      status: row.status,
      isDefault: row.isDefault,
      sortOrder: row.sortOrder,
      version: row.version,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private publicFields(row: {
    id: string; category: PhotoBoothPresetCategory; code: string; name: string;
    description: string | null; thumbnailStorageKey: string; version?: number;
  }) {
    return {
      id: row.id,
      category: row.category,
      code: row.code,
      name: row.name,
      description: row.description,
      thumbnailUrl: this.thumbnailUrl(row.thumbnailStorageKey),
      ...(row.version === undefined ? {} : { version: row.version }),
    };
  }

  private thumbnailUrl(key: string) {
    return this.storage.createReadUrl({ key, expiresInSeconds: 900, responseContentType: "image/webp" });
  }

  private async normalizeThumbnail(bytes: Buffer, mimeType: string) {
    if (!bytes.length || bytes.length > thumbnailMaxBytes ||
      !["image/jpeg", "image/png", "image/webp"].includes(mimeType))
      throw invalidPreset("Choose a JPEG, PNG, or WebP thumbnail up to 2 MB.");
    try {
      const normalized = sharp(bytes, { limitInputPixels: thumbnailMaxPixels });
      const metadata = await normalized.metadata();
      if (!metadata.width || !metadata.height || (metadata.pages ?? 1) !== 1 ||
        ({ jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as Record<string, string>)[metadata.format ?? ""] !== mimeType)
        throw invalidPreset("The thumbnail file is invalid.");
      return await normalized.rotate().resize({ width: 900, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
    } catch (error) {
      if (error instanceof ApiErrorException) throw error;
      throw invalidPreset("The thumbnail file is invalid.");
    }
  }
}

function validateInput(value: unknown): PhotoBoothPresetInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalidPreset();
  const input = value as Record<string, unknown>;
  if (typeof input.category !== "string" || !allowedCategories.includes(input.category as PhotoBoothPresetCategory))
    throw invalidPreset("Choose a Photo Booth category.");
  if (typeof input.code !== "string" || !/^[A-Z][A-Z0-9_]{1,99}$/.test(input.code))
    throw invalidPreset("Preset code must use uppercase letters, numbers, and underscores.");
  if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 100)
    throw invalidPreset("Enter a preset name up to 100 characters.");
  const description = input.description === undefined || input.description === null ? null : input.description;
  if (description !== null && (typeof description !== "string" || description.length > 240))
    throw invalidPreset("Description must be 240 characters or fewer.");
  const instructions = input.instructions === undefined || input.instructions === null ? null : input.instructions;
  if (instructions !== null && (typeof instructions !== "string" || instructions.trim().length > 4000))
    throw invalidPreset("Generation instructions must be 4,000 characters or fewer.");
  const category = input.category as PhotoBoothPresetCategory;
  if (category !== PhotoBoothPresetCategory.FRAME && (!instructions || !instructions.trim()) &&
    !(category === PhotoBoothPresetCategory.FUNNY && input.code === "SURPRISE"))
    throw invalidPreset("Add generation instructions for this preset.");
  const frameConfig = input.frameConfig ?? null;
  if (category === PhotoBoothPresetCategory.FRAME && !validFrameConfig(frameConfig))
    throw invalidPreset("Set valid inner and outer frame colors and widths.");
  if (category !== PhotoBoothPresetCategory.FRAME && frameConfig !== null)
    throw invalidPreset("Frame settings can only be used for Photo Frames.");
  const sortOrder = input.sortOrder === undefined ? 0 : input.sortOrder;
  if (!Number.isInteger(sortOrder) || (sortOrder as number) < 0 || (sortOrder as number) > 100_000)
    throw invalidPreset("Choose a valid display order.");
  return {
    category,
    code: input.code,
    name: input.name.trim(),
    description: description === null ? null : (description as string).trim() || null,
    instructions: instructions === null ? null : (instructions as string).trim() || null,
    frameConfig: frameConfig === null
      ? null
      : frameConfig as Record<string, number | string>,
    sortOrder: sortOrder as number,
  };
}

function validFrameConfig(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const config = value as Record<string, unknown>;
  return ["innerWidth", "outerWidth", "bottomExtra"].every((key) =>
    Number.isInteger(config[key]) && (config[key] as number) >= 0 && (config[key] as number) <= 80) &&
    ["innerColor", "outerColor"].every((key) => typeof config[key] === "string" && /^#[0-9a-fA-F]{6}$/.test(config[key] as string));
}

function validatePublishable(row: {
  category: PhotoBoothPresetCategory;
  code: string;
  instructions: string | null;
  frameConfig: unknown;
}) {
  if (row.category === PhotoBoothPresetCategory.FRAME && !validFrameConfig(row.frameConfig))
    throw invalidPreset("Set valid frame settings before publishing.");
  if (row.category !== PhotoBoothPresetCategory.FRAME && !row.instructions?.trim() &&
    !(row.category === PhotoBoothPresetCategory.FUNNY && row.code === "SURPRISE"))
    throw invalidPreset("Add generation instructions before publishing.");
}

function isUniqueError(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002";
}

function invalidPreset(message = "Enter valid Photo Booth preset details.") {
  return new ApiErrorException(HttpStatus.BAD_REQUEST, "PHOTO_BOOTH_PRESET_INVALID", message);
}
function missingPreset() {
  return new ApiErrorException(HttpStatus.NOT_FOUND, "PHOTO_BOOTH_PRESET_NOT_FOUND", "Photo Booth preset was not found.");
}
function duplicatePreset() {
  return new ApiErrorException(HttpStatus.CONFLICT, "PHOTO_BOOTH_PRESET_DUPLICATE", "A preset with this code already exists in this category.");
}
function conflict() {
  return new ApiErrorException(HttpStatus.CONFLICT, "PHOTO_BOOTH_PRESET_CONFLICT", "This preset changed elsewhere. Refresh it and try again.");
}
