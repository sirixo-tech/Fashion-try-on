import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { PrismaService } from "../database/prisma.service.js";
import { STORE_PERMISSION_CODES } from "../rbac/store-permissions.js";
import {
  DEFAULT_PLATFORM_TRY_ON_CAPABILITIES,
  normalizeStoreTryOnCapabilities,
  type StoreTryOnCapability,
} from "./store-try-on-capabilities.js";

export const GARMENT_PREVIEW_PLATFORM_SETTING_KEY =
  "tryon.garment_preview.platform_enabled";
export const PLATFORM_DEFAULT_CURRENCY_SETTING_KEY =
  "platform.commerce.default_currency";
export const PLATFORM_DEFAULT_CURRENCY = "INR";
export const LIVE_TRY_ON_SESSION_DURATION_SETTING_KEY =
  "tryon.live_session.duration_seconds";
export const DEFAULT_LIVE_TRY_ON_SESSION_DURATION_SECONDS = 30;
export const MIN_LIVE_TRY_ON_SESSION_DURATION_SECONDS = 10;
export const MAX_LIVE_TRY_ON_SESSION_DURATION_SECONDS = 120;

export type GarmentPreviewPlatformSettingsDto = {
  garmentPreviewEnabled: boolean;
  defaultCurrency: string;
  liveTryOnSessionDurationSeconds: number;
};

export type StoreGarmentPreviewSettingsDto = {
  platformGarmentPreviewEnabled: boolean;
  storeHasGarmentPreviewPermission: boolean;
  storeGarmentPreviewEnabled: boolean;
  effectiveGarmentPreviewEnabled: boolean;
  enabledTryOnCapabilities: StoreTryOnCapability[];
  garmentTryOnEnabled: boolean;
  jewelleryTryOnEnabled: boolean;
};

export type StoreVirtualTryOnSettingsUpdate = {
  garmentPreviewEnabled?: boolean;
  enabledTryOnCapabilities?: StoreTryOnCapability[];
};

@Injectable()
export class GarmentPreviewSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformSettings(): Promise<GarmentPreviewPlatformSettingsDto> {
    const [
      garmentPreviewEnabled,
      defaultCurrency,
      liveTryOnSessionDurationSeconds,
    ] = await Promise.all([
      this.platformGarmentPreviewEnabled(),
      this.platformDefaultCurrency(),
      this.liveTryOnSessionDurationSeconds(),
    ]);
    return {
      garmentPreviewEnabled,
      defaultCurrency,
      liveTryOnSessionDurationSeconds,
    };
  }

  async updatePlatformSettings(
    enabled: boolean | undefined,
    defaultCurrency: string | undefined,
    liveTryOnSessionDurationSeconds: number | undefined,
  ): Promise<GarmentPreviewPlatformSettingsDto> {
    const updates: Promise<unknown>[] = [];
    if (enabled !== undefined) {
      updates.push(
        this.prisma.$executeRaw`
          INSERT INTO platform_settings ("key", "value")
          VALUES (
            ${GARMENT_PREVIEW_PLATFORM_SETTING_KEY},
            ${JSON.stringify({ garmentPreviewEnabled: enabled })}::jsonb
          )
          ON CONFLICT ("key") DO UPDATE SET
            "value" = EXCLUDED."value",
            "updated_at" = CURRENT_TIMESTAMP
        `,
      );
    }
    if (defaultCurrency !== undefined) {
      updates.push(
        this.prisma.$executeRaw`
          INSERT INTO platform_settings ("key", "value")
          VALUES (
            ${PLATFORM_DEFAULT_CURRENCY_SETTING_KEY},
            ${JSON.stringify({
              defaultCurrency: normalizeCurrency(defaultCurrency),
            })}::jsonb
          )
          ON CONFLICT ("key") DO UPDATE SET
            "value" = EXCLUDED."value",
            "updated_at" = CURRENT_TIMESTAMP
        `,
      );
    }
    if (liveTryOnSessionDurationSeconds !== undefined) {
      updates.push(
        this.prisma.$executeRaw`
          INSERT INTO platform_settings ("key", "value")
          VALUES (
            ${LIVE_TRY_ON_SESSION_DURATION_SETTING_KEY},
            ${JSON.stringify({ durationSeconds: liveTryOnSessionDurationSeconds })}::jsonb
          )
          ON CONFLICT ("key") DO UPDATE SET
            "value" = EXCLUDED."value",
            "updated_at" = CURRENT_TIMESTAMP
        `,
      );
    }
    await Promise.all(updates);
    return this.getPlatformSettings();
  }

  async liveTryOnSessionDurationSeconds(): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ value: unknown }>>`
      SELECT "value"
      FROM platform_settings
      WHERE "key" = ${LIVE_TRY_ON_SESSION_DURATION_SETTING_KEY}
      LIMIT 1
    `;
    const value = rows[0]?.value;
    if (!isRecord(value) || typeof value.durationSeconds !== "number") {
      return DEFAULT_LIVE_TRY_ON_SESSION_DURATION_SECONDS;
    }
    const durationSeconds = value.durationSeconds;
    return Number.isInteger(durationSeconds) &&
      durationSeconds >= MIN_LIVE_TRY_ON_SESSION_DURATION_SECONDS &&
      durationSeconds <= MAX_LIVE_TRY_ON_SESSION_DURATION_SECONDS
      ? durationSeconds
      : DEFAULT_LIVE_TRY_ON_SESSION_DURATION_SECONDS;
  }

  async platformDefaultCurrency(): Promise<string> {
    const rows = await this.prisma.$queryRaw<Array<{ value: unknown }>>`
      SELECT "value"
      FROM platform_settings
      WHERE "key" = ${PLATFORM_DEFAULT_CURRENCY_SETTING_KEY}
      LIMIT 1
    `;
    const [row] = rows;
    if (!row) {
      return PLATFORM_DEFAULT_CURRENCY;
    }
    return defaultCurrencyFromPlatformSetting(row.value);
  }

  async storeSettings(
    storeId: string,
  ): Promise<StoreGarmentPreviewSettingsDto> {
    const [
      platformGarmentPreviewEnabled,
      storeHasGarmentPreviewPermission,
      store,
    ] = await Promise.all([
      this.platformGarmentPreviewEnabled(),
      this.storeHasGarmentPreviewPermission(storeId),
      this.prisma.organization.findUnique({
        where: { id: storeId },
        select: { settings: true },
      }),
    ]);
    const storeGarmentPreviewEnabled = storeGarmentPreviewEnabledFromSettings(
      store?.settings,
    );
    const enabledTryOnCapabilities = storeTryOnCapabilitiesFromSettings(
      store?.settings,
    );
    return this.resolve({
      platformGarmentPreviewEnabled,
      storeHasGarmentPreviewPermission,
      storeGarmentPreviewEnabled,
      enabledTryOnCapabilities,
    });
  }

  async resolveGarmentPreviewEnabled(storeId: string | null): Promise<boolean> {
    if (!storeId) {
      return false;
    }
    return (await this.storeSettings(storeId)).effectiveGarmentPreviewEnabled;
  }

  async resolveStoreTryOnCapabilities(
    storeId: string | null,
  ): Promise<StoreTryOnCapability[]> {
    if (!storeId) {
      return [...DEFAULT_PLATFORM_TRY_ON_CAPABILITIES];
    }
    return (await this.storeSettings(storeId)).enabledTryOnCapabilities;
  }

  async storeGarmentPreviewEnabled(storeId: string): Promise<boolean> {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { settings: true },
    });
    return storeGarmentPreviewEnabledFromSettings(store?.settings);
  }

  async storeHasGarmentPreviewPermission(_storeId: string): Promise<boolean> {
    void _storeId;
    const grant = await this.prisma.globalStoreRolePermission.findFirst({
      where: {
        role: { systemCode: "store-admin" },
        permission: { code: STORE_PERMISSION_CODES.tryOnGarmentPreview },
      },
      select: { id: true },
    });
    return grant != null;
  }

  storeSettingsFromValue(
    settings: Prisma.JsonValue | null | undefined,
    input: StoreVirtualTryOnSettingsUpdate,
  ): Prisma.InputJsonValue {
    const base = isRecord(settings) ? settings : {};
    const currentTryOn = isRecord(base.virtualTryOn) ? base.virtualTryOn : {};
    const enabledTryOnCapabilities =
      input.enabledTryOnCapabilities !== undefined
        ? normalizeStoreTryOnCapabilities(input.enabledTryOnCapabilities)
        : storeTryOnCapabilitiesFromSettings(settings);
    const capturedGarmentPreviewEnabled =
      enabledTryOnCapabilities.includes("GARMENT_TRY_ON") &&
      (input.garmentPreviewEnabled ??
        storeGarmentPreviewEnabledFromSettings(settings));

    return {
      ...base,
      virtualTryOn: {
        ...currentTryOn,
        capturedGarmentPreviewEnabled,
        enabledTryOnCapabilities,
      },
    } as Prisma.InputJsonValue;
  }

  resolve(input: {
    platformGarmentPreviewEnabled: boolean;
    storeHasGarmentPreviewPermission: boolean;
    storeGarmentPreviewEnabled: boolean;
    enabledTryOnCapabilities: StoreTryOnCapability[];
  }): StoreGarmentPreviewSettingsDto {
    const enabledTryOnCapabilities = normalizeStoreTryOnCapabilities(
      input.enabledTryOnCapabilities,
    );
    return {
      ...input,
      enabledTryOnCapabilities,
      garmentTryOnEnabled: enabledTryOnCapabilities.includes("GARMENT_TRY_ON"),
      jewelleryTryOnEnabled:
        enabledTryOnCapabilities.includes("JEWELLERY_TRY_ON"),
      effectiveGarmentPreviewEnabled:
        enabledTryOnCapabilities.includes("GARMENT_TRY_ON") &&
        input.platformGarmentPreviewEnabled &&
        input.storeHasGarmentPreviewPermission &&
        input.storeGarmentPreviewEnabled,
    };
  }

  private async platformGarmentPreviewEnabled(): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<Array<{ value: unknown }>>`
      SELECT "value"
      FROM platform_settings
      WHERE "key" = ${GARMENT_PREVIEW_PLATFORM_SETTING_KEY}
      LIMIT 1
    `;
    const [row] = rows;
    if (!row) {
      return true;
    }
    return garmentPreviewEnabledFromPlatformSetting(row.value);
  }
}

function garmentPreviewEnabledFromPlatformSetting(value: unknown): boolean {
  if (!isRecord(value)) {
    return true;
  }
  return typeof value.garmentPreviewEnabled === "boolean"
    ? value.garmentPreviewEnabled
    : true;
}

function defaultCurrencyFromPlatformSetting(value: unknown): string {
  if (!isRecord(value) || typeof value.defaultCurrency !== "string") {
    return PLATFORM_DEFAULT_CURRENCY;
  }
  return normalizeCurrency(value.defaultCurrency);
}

function normalizeCurrency(value: string): string {
  const currency = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(currency) ? currency : PLATFORM_DEFAULT_CURRENCY;
}

function storeGarmentPreviewEnabledFromSettings(
  settings: Prisma.JsonValue | null | undefined,
): boolean {
  if (!isRecord(settings) || !isRecord(settings.virtualTryOn)) {
    return false;
  }
  return settings.virtualTryOn.capturedGarmentPreviewEnabled === true;
}

function storeTryOnCapabilitiesFromSettings(
  settings: Prisma.JsonValue | null | undefined,
): StoreTryOnCapability[] {
  if (!isRecord(settings) || !isRecord(settings.virtualTryOn)) {
    return normalizeStoreTryOnCapabilities(null);
  }
  return normalizeStoreTryOnCapabilities(
    settings.virtualTryOn.enabledTryOnCapabilities,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
