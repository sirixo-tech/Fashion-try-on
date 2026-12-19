import { HttpStatus } from "@nestjs/common";

import { ApiErrorException } from "../../common/api-error.exception.js";

const baseUrl = "https://api.ikawn.com/v1";

export async function createLiveTryOnProviderSession(input: {
  idempotencyKey: string;
  queue: boolean;
}): Promise<{ status: number; payload: unknown }> {
  const apiKey = process.env.IKAWN_API_KEY?.trim();
  if (!apiKey) {
    throw new ApiErrorException(
      HttpStatus.SERVICE_UNAVAILABLE,
      "LIVE_TRY_ON_NOT_CONFIGURED",
      "Live Try-On is unavailable.",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/sessions`, {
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
    throw unavailable();
  }

  if (response.status === HttpStatus.PAYMENT_REQUIRED) {
    throw new ApiErrorException(
      HttpStatus.PAYMENT_REQUIRED,
      "LIVE_TRY_ON_INSUFFICIENT_CREDITS",
      "Live Try-On has insufficient credits.",
    );
  }
  if (!response.ok) throw unavailable();
  try {
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw unavailable();
    }
    return { status: response.status, payload };
  } catch {
    throw unavailable();
  }
}

function unavailable(): ApiErrorException {
  return new ApiErrorException(
    HttpStatus.BAD_GATEWAY,
    "LIVE_TRY_ON_UNAVAILABLE",
    "A live session could not be started. Please try again.",
  );
}
