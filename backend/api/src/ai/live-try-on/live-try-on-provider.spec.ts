import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiErrorException } from "../../common/api-error.exception.js";
import { createLiveTryOnProviderSession } from "./live-try-on-provider.js";

describe("Live Try-On provider session", () => {
  const originalKey = process.env.IKAWN_API_KEY;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.IKAWN_API_KEY;
    else process.env.IKAWN_API_KEY = originalKey;
    globalThis.fetch = originalFetch;
  });

  it("keeps the configured API key in the server request", async () => {
    process.env.IKAWN_API_KEY = "private-test-key";
    const fetcher = vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({ id: "session-1" }) });
    globalThis.fetch = fetcher;
    const result = await createLiveTryOnProviderSession({ idempotencyKey: "request-1", queue: true });
    expect(result).toEqual({ status: 201, payload: { id: "session-1" } });
    expect(fetcher).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer private-test-key" }),
    }));
    expect(JSON.stringify(result)).not.toContain("private-test-key");
  });

  it("maps a credit failure to the kiosk's insufficient-credit state", async () => {
    process.env.IKAWN_API_KEY = "private-test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 402 });
    await expect(createLiveTryOnProviderSession({ idempotencyKey: "request-2", queue: true }))
      .rejects.toBeInstanceOf(ApiErrorException);
  });
});
