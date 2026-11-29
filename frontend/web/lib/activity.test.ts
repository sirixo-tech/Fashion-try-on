import { beforeEach, expect, it, vi } from "vitest";
import { selfxApi } from "./api";
import {
  activityDateRange,
  listActivityEvents,
  activityErrorMessage,
} from "./activity";
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  selfxApi: vi.fn(),
}));
beforeEach(() => vi.clearAllMocks());
it("serializes supported filters and bypasses stale API caching", async () => {
  vi.mocked(selfxApi).mockResolvedValue({
    data: [],
    pagination: { nextCursor: null, pageSize: 25 },
  });
  const controller = new AbortController();
  await listActivityEvents(
    "token",
    {
      search: "Alice & Bob",
      storeId: "store-one",
      sort: "oldest",
      pageSize: 50,
      status: "FAILURE",
      cursor: "opaque.cursor",
      effectiveUser: "effective@example.test",
    },
    controller.signal,
  );
  const [path, init] = vi.mocked(selfxApi).mock.calls[0]!;
  const url = new URL(path, "http://localhost");
  expect(url.searchParams.get("search")).toBe("Alice & Bob");
  expect(url.searchParams.get("storeId")).toBe("store-one");
  expect(url.searchParams.get("cursor")).toBe("opaque.cursor");
  expect(url.searchParams.get("effectiveUser")).toBe("effective@example.test");
  expect(init).toMatchObject({
    accessToken: "token",
    cache: "no-store",
    signal: controller.signal,
  });
});
it("uses explicit inclusive UTC calendar dates and an exclusive end boundary", () => {
  expect(activityDateRange("2026-11-01", "2026-11-29")).toEqual({
    from: "2026-11-01T00:00:00.000Z",
    to: "2026-11-30T00:00:00.000Z",
  });
  expect(() => activityDateRange("2026-11-30", "2026-11-01")).toThrow();
  expect(() => activityDateRange("2026-02-31", "")).toThrow();
});
it("distinguishes a missing backend from an empty or denied result", () => {
  expect(activityErrorMessage({ status: 404 })).toMatch(/unavailable/i);
  expect(activityErrorMessage({ status: 403 })).toMatch(/permission/i);
});
