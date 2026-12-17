import { createHash, randomBytes } from "node:crypto";

import { HttpStatus, Inject, Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";

import { createSelfxId } from "@selfx/database";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { KIOSK_CONFIG } from "./kiosk.constants.js";
import type { KioskConfig } from "./kiosk.config.js";

const resultTtlMs = 24 * 60 * 60 * 1000;
const maxResultBytes = 12 * 1024 * 1024;

@Injectable()
export class KioskPhotoBoothResultsService implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorageService,
    @Inject(KIOSK_CONFIG) private readonly config: KioskConfig,
  ) {}

  onModuleInit(): void {
    this.cleanupTimer = setInterval(() => void this.cleanupExpired().catch(() => undefined), 60 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  async create(input: {
    organizationId: string;
    kioskDeviceId: string;
    imageDataUri: string;
    consentAcceptedAt: Date;
  }): Promise<{ shareUrl: string; expiresAt: string }> {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(input.imageDataUri);
    if (!match) throw invalidResult();
    const contentType = match[1]!;
    const body = Buffer.from(match[2]!, "base64");
    if (body.length === 0 || body.length > maxResultBytes) throw invalidResult();
    const id = createSelfxId();
    const token = randomBytes(32).toString("base64url");
    const objectKey = `kiosk-photo-booth/${input.organizationId}/${id}`;
    const expiresAt = new Date(Date.now() + resultTtlMs);
    await this.storage.putObject({ key: objectKey, contentType, body });
    try {
      await this.prisma.kioskPhotoBoothResult.create({
        data: {
          id,
          organizationId: input.organizationId,
          kioskDeviceId: input.kioskDeviceId,
          objectKey,
          contentType,
          capabilityDigest: digest(token),
          consentVersion: "photo-booth-v1",
          consentAcceptedAt: input.consentAcceptedAt,
          expiresAt,
        },
      });
    } catch (error) {
      await this.storage.deleteObject(objectKey).catch(() => undefined);
      throw error;
    }
    return {
      shareUrl: `${this.config.publicWebBaseUrl}/photo-booth/${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async read(token: string): Promise<{ previewUrl: string; downloadUrl: string; expiresAt: string }> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw notFound();
    const result = await this.prisma.kioskPhotoBoothResult.findUnique({
      where: { capabilityDigest: digest(token) },
    });
    if (!result || !result.objectKey || !result.contentType || result.expiresAt <= new Date()) throw notFound();
    const seconds = Math.min(300, Math.max(1, Math.floor((result.expiresAt.getTime() - Date.now()) / 1000)));
    return {
      previewUrl: this.storage.createReadUrl({
        key: result.objectKey,
        expiresInSeconds: seconds,
        responseContentType: result.contentType,
      }),
      downloadUrl: this.storage.createReadUrl({
        key: result.objectKey,
        expiresInSeconds: seconds,
        responseContentDisposition: 'attachment; filename="selfx-photo-booth.png"',
        responseContentType: result.contentType,
      }),
      expiresAt: result.expiresAt.toISOString(),
    };
  }

  async cleanupExpired(): Promise<void> {
    const expired = await this.prisma.kioskPhotoBoothResult.findMany({
      where: { expiresAt: { lte: new Date() }, objectKey: { not: null } },
      select: { id: true, objectKey: true },
      take: 100,
    });
    for (const result of expired) {
      if (!result.objectKey) continue;
      try {
        await this.storage.deleteObject(result.objectKey);
        await this.prisma.kioskPhotoBoothResult.update({
          where: { id: result.id },
          data: { objectKey: null, contentType: null, capabilityDigest: null, deletedAt: new Date() },
        });
      } catch {
        // Retry on the next cleanup pass without exposing an expired result.
      }
    }
  }
}

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function invalidResult(): ApiErrorException {
  return new ApiErrorException(HttpStatus.BAD_GATEWAY, "PHOTO_BOOTH_RESULT_INVALID", "Generated photo could not be saved.");
}

function notFound(): ApiErrorException {
  return new ApiErrorException(HttpStatus.NOT_FOUND, "PHOTO_BOOTH_RESULT_NOT_FOUND", "This photo is unavailable or has expired.");
}
