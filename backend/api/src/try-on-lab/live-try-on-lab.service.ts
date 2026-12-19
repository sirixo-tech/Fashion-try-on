import { HttpStatus, Injectable } from "@nestjs/common";

import { ApiErrorException } from "../common/api-error.exception.js";
import { GarmentPreviewSettingsService } from "../try-on/garment-preview-settings.service.js";

const IKAWN_API_BASE_URL = "https://api.ikawn.com/v1";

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
    const apiKey = process.env.IKAWN_API_KEY?.trim();
    if (!apiKey) {
      throw new ApiErrorException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "LIVE_TRY_ON_PROVIDER_NOT_CONFIGURED",
        "Live Try-On is not configured for this environment.",
      );
    }

    let response: Response;
    try {
      response = await fetch(`${IKAWN_API_BASE_URL}/sessions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": input.idempotencyKey,
        },
        body: JSON.stringify({ capability: "tryon", queue: input.queue }),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
    } catch {
      throw providerUnavailable();
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw providerUnavailable();
    }
    if (!response.ok) {
      throw providerUnavailable();
    }
    return { status: response.status, payload };
  }
}

function providerUnavailable(): ApiErrorException {
  return new ApiErrorException(
    HttpStatus.BAD_GATEWAY,
    "LIVE_TRY_ON_PROVIDER_UNAVAILABLE",
    "A live session could not be started. Please try again.",
  );
}
