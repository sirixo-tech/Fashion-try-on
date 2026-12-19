import { createHash, randomBytes } from "node:crypto";

import { HttpStatus, Inject, Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type KioskDevice } from "@prisma/client";

import { createSelfxId } from "@selfx/database";
import { createLiveTryOnProviderSession } from "../ai/live-try-on/live-try-on-provider.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { selectedStoreKioskModules } from "../stores/store-kiosk-modules.js";
import { GarmentPreviewSettingsService } from "../try-on/garment-preview-settings.service.js";
import { KIOSK_CONFIG } from "./kiosk.constants.js";
import type { KioskConfig } from "./kiosk.config.js";

type Device = Pick<KioskDevice, "id" | "organizationId" | "assignmentScope">;
const recordingTtlMs = 24 * 60 * 60 * 1000;
export const maxLiveRecordingBytes = 40 * 1024 * 1024;

@Injectable()
export class KioskLiveTryOnService implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly settings: GarmentPreviewSettingsService,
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

  async getSettings(device: Device): Promise<{ sessionDurationSeconds: number }> {
    await this.assertAvailable(device);
    return { sessionDurationSeconds: await this.settings.liveTryOnSessionDurationSeconds() };
  }

  async createSession(input: {
    device: Device;
    productId: string;
    requestId: string;
    queue: boolean;
  }): Promise<{ status: number; payload: { selfxSessionId: string; sessionDurationSeconds: number; connection: unknown } }> {
    const storeId = await this.assertAvailable(input.device);
    const product = await this.prisma.product.findFirst({
      where: {
        id: input.productId,
        active: true,
        vtoEnabled: true,
        productVertical: "GARMENT",
        OR: [{ scope: "PLATFORM_DEFAULT" }, { scope: "STORE", organizationId: storeId }],
      },
      select: { id: true, imageUrl: true, imageStorageKey: true },
    });
    if (!product || (!product.imageUrl && !product.imageStorageKey)) {
      throw new ApiErrorException(HttpStatus.NOT_FOUND, "LIVE_TRY_ON_PRODUCT_UNAVAILABLE", "This garment is unavailable.");
    }
    const requestKey = `${input.device.id}-${input.requestId}`;
    const durationSeconds = await this.settings.liveTryOnSessionDurationSeconds();
    const session = await this.prisma.kioskLiveTryOnSession.upsert({
      where: { requestKey },
      create: {
        id: createSelfxId(), organizationId: storeId, kioskDeviceId: input.device.id,
        productId: product.id, requestKey, consentVersion: "live-try-on-v1",
        consentAcceptedAt: new Date(), durationSeconds,
      },
      update: {},
    });
    if (session.productId !== product.id || session.kioskDeviceId !== input.device.id) {
      throw new ApiErrorException(HttpStatus.CONFLICT, "LIVE_TRY_ON_REQUEST_CONFLICT", "Start a new Live Try-On session.");
    }
    const provider = await createLiveTryOnProviderSession({ idempotencyKey: requestKey, queue: input.queue });
    const providerId = provider.payload && typeof provider.payload === "object" && !Array.isArray(provider.payload)
      ? (provider.payload as Record<string, unknown>).id
      : null;
    if (typeof providerId === "string" && providerId.length <= 128) {
      await this.prisma.kioskLiveTryOnSession.update({
        where: { id: session.id }, data: { providerSessionId: providerId },
      });
    }
    return {
      status: provider.status,
      payload: {
        selfxSessionId: session.id,
        sessionDurationSeconds: session.durationSeconds,
        connection: provider.payload,
      },
    };
  }

  async saveRecording(input: {
    device: Device;
    sessionId: string;
    body: Buffer;
  }): Promise<{ shareUrl: string; expiresAt: string }> {
    const storeId = input.device.organizationId;
    if (!storeId || input.device.assignmentScope !== "ORGANIZATION") throw unavailable();
    const session = await this.prisma.kioskLiveTryOnSession.findFirst({
      where: {
        id: input.sessionId, organizationId: storeId, kioskDeviceId: input.device.id,
        createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });
    if (!session || input.body.length === 0 || input.body.length > maxLiveRecordingBytes) {
      throw new ApiErrorException(HttpStatus.BAD_REQUEST, "LIVE_TRY_ON_RECORDING_INVALID", "Session video could not be saved.");
    }
    const objectKey = session.recordingObjectKey ?? `kiosk-live-try-on/${storeId}/${session.id}.webm`;
    if (!session.recordingObjectKey) {
      await this.storage.putObject({ key: objectKey, contentType: "video/webm", body: input.body });
    }
    const token = randomBytes(32).toString("base64url");
    const expiresAt = session.recordingExpiresAt ?? new Date(Date.now() + recordingTtlMs);
    try {
      await this.prisma.kioskLiveTryOnSession.update({
        where: { id: session.id },
        data: {
          recordingObjectKey: objectKey, recordingContentType: "video/webm",
          capabilityDigest: digest(token), recordingExpiresAt: expiresAt,
        },
      });
    } catch (error) {
      if (!session.recordingObjectKey) await this.storage.deleteObject(objectKey).catch(() => undefined);
      throw error;
    }
    return { shareUrl: `${this.config.publicWebBaseUrl}/live-try-on/${token}`, expiresAt: expiresAt.toISOString() };
  }

  async readRecording(token: string): Promise<{ previewUrl: string; downloadUrl: string; expiresAt: string }> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw recordingNotFound();
    const session = await this.prisma.kioskLiveTryOnSession.findUnique({ where: { capabilityDigest: digest(token) } });
    if (!session?.recordingObjectKey || !session.recordingContentType ||
        !session.recordingExpiresAt || session.recordingExpiresAt <= new Date()) throw recordingNotFound();
    const seconds = Math.min(300, Math.max(1, Math.floor((session.recordingExpiresAt.getTime() - Date.now()) / 1000)));
    return {
      previewUrl: this.storage.createReadUrl({
        key: session.recordingObjectKey, expiresInSeconds: seconds,
        responseContentType: session.recordingContentType,
      }),
      downloadUrl: this.storage.createReadUrl({
        key: session.recordingObjectKey, expiresInSeconds: seconds,
        responseContentType: session.recordingContentType,
        responseContentDisposition: 'attachment; filename="selfx-live-try-on.webm"',
      }),
      expiresAt: session.recordingExpiresAt.toISOString(),
    };
  }

  async cleanupExpired(): Promise<void> {
    const expired = await this.prisma.kioskLiveTryOnSession.findMany({
      where: { recordingExpiresAt: { lte: new Date() }, recordingObjectKey: { not: null } },
      select: { id: true, recordingObjectKey: true }, take: 100,
    });
    for (const session of expired) {
      if (!session.recordingObjectKey) continue;
      try {
        await this.storage.deleteObject(session.recordingObjectKey);
        await this.prisma.kioskLiveTryOnSession.update({
          where: { id: session.id },
          data: {
            recordingObjectKey: null, recordingContentType: null,
            capabilityDigest: null, recordingDeletedAt: new Date(),
          },
        });
      } catch {
        // Retry on the next cleanup pass.
      }
    }
  }

  private async assertAvailable(device: Device): Promise<string> {
    const storeId = device.organizationId;
    if (!storeId || device.assignmentScope !== "ORGANIZATION") throw unavailable();
    const [store, features] = await Promise.all([
      this.prisma.organization.findUnique({ where: { id: storeId }, select: { settings: true, status: true } }),
      this.entitlements.getStoreFeatureKeys(storeId),
    ]);
    if (!store || store.status !== "ACTIVE" || !features.includes("LIVE_TRY_ON") ||
      !selectedStoreKioskModules(store.settings, ["LIVE_TRY_ON"]).includes("LIVE_TRY_ON")) throw unavailable();
    return storeId;
  }
}

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function unavailable(): ApiErrorException {
  return new ApiErrorException(HttpStatus.FORBIDDEN, "LIVE_TRY_ON_UNAVAILABLE", "Live Try-On is not enabled for this Store.");
}

function recordingNotFound(): ApiErrorException {
  return new ApiErrorException(HttpStatus.NOT_FOUND, "LIVE_TRY_ON_RECORDING_NOT_FOUND", "This video is unavailable or has expired.");
}
