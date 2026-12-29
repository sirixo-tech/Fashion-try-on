import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { DeveloperApiConsoleService } from "./developer-api-console.service.js";

describe("DeveloperApiConsoleService", () => {
  it("casts Store and API key usage filters to UUIDs", async () => {
    const queryRaw = vi.fn().mockResolvedValue([]);
    const service = new DeveloperApiConsoleService({
      $queryRaw: queryRaw,
    } as never);

    await service["dailyUsage"](
      {
        storeId: "00000000-0000-4000-8000-000000000001",
        apiKeyId: "00000000-0000-4000-8000-000000000002",
      },
      {
        preset: "7d",
        from: new Date("2026-12-22T00:00:00.000Z"),
        to: new Date("2026-12-29T00:00:00.000Z"),
      },
    );

    const query = queryRaw.mock.calls[0]?.[0] as Prisma.Sql | undefined;
    expect(query).toBeDefined();
    if (!query) return;
    expect(query.sql).toContain('"organization_id" = ?::uuid');
    expect(query.sql).toContain('"api_key_id" = ?::uuid');
  });
});
