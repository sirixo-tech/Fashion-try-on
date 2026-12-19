import { HttpStatus, Injectable } from "@nestjs/common";

import { ApiErrorException } from "../common/api-error.exception.js";
import { createLiveTryOnProviderSession } from "../ai/live-try-on/live-try-on-provider.js";
import { GarmentPreviewSettingsService } from "../try-on/garment-preview-settings.service.js";

@Injectable()
export class LiveTryOnLabService {
  constructor(private readonly settings: GarmentPreviewSettingsService) {}

  assertEnabled(): void {
    if (process.env.TRYON_LAB_ENABLED !== "true") {
      throw new ApiErrorException(
        HttpStatus.FORBIDDEN,
        "LIVE_TRY_ON_LAB_DISABLED",
        "Live Try-On Lab is disabled for this environment.",
      );
    }
  }

  async getSettings(): Promise<{ sessionDurationSeconds: number }> {
    this.assertEnabled();
    return {
      sessionDurationSeconds:
        await this.settings.liveTryOnSessionDurationSeconds(),
    };
  }

  async createSession(input: {
    idempotencyKey: string;
    queue: boolean;
  }): Promise<{ status: number; payload: unknown }> {
    this.assertEnabled();
    return createLiveTryOnProviderSession(input);
  }
}
