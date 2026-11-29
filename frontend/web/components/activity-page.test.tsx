import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ActivityPage } from "./activity-page";
import {
  getActivityAccess,
  listActivityEvents,
  getActivityEvent,
  exportActivity,
} from "@/lib/activity";
import { SafeApiError } from "@/lib/api";
import type {
  ActivityAccess,
  ActivityDetail,
  ActivityEvent,
} from "@selfx/shared";
vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "test-token" }),
}));
vi.mock("@/lib/activity", async (original) => ({
  ...(await original<typeof import("@/lib/activity")>()),
  getActivityAccess: vi.fn(),
  listActivityEvents: vi.fn(),
  getActivityEvent: vi.fn(),
  exportActivity: vi.fn(),
}));
const event: ActivityEvent = {
  id: "event-1",
  action: "AUTH_LOGIN_SUCCESS",
  description: "Signed in",
  category: "authentication",
  actor: { id: "actor", name: "Alex", email: "alex@example.test", role: null },
  target: { type: "user", id: "actor", label: "Alex" },
  store: null,
  status: "SUCCESS",
  source: null,
  timestamp: "2026-11-29T10:00:00Z",
  ipAddress: "127.0.0.1",
  effectiveUser: null,
};
const access: ActivityAccess = {
  canView: true,
  canExport: false,
  scope: { kind: "PLATFORM", store: null },
  canFilterStores: false,
  categories: [{ value: "authentication", label: "Authentication" }],
  actions: [{ value: "AUTH_LOGIN_SUCCESS", label: "Signed in" }],
  statuses: [
    { value: "SUCCESS", label: "Success" },
    { value: "FAILURE", label: "Failure" },
  ],
  sources: [],
  exportLimit: 10000,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.mocked(getActivityAccess).mockResolvedValue(access);
  vi.mocked(listActivityEvents).mockResolvedValue({
    data: [event],
    pagination: { nextCursor: null, pageSize: 25 },
  });
  vi.mocked(getActivityEvent).mockResolvedValue({
    ...event,
    requestId: "request-1",
    ipAddress: "127.0.0.1",
    effectiveUser: null,
    impersonation: { effectiveRole: "store-staff", storeId: "store-one" },
    failureReason: null,
    metadata: {
      before: { status: "ACTIVE", password: "secret" },
      after: { status: "DISABLED" },
      token: "never-display",
    },
  } as ActivityDetail);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("removes demonstration events and distinguishes backend unavailability from an empty list", async () => {
  vi.mocked(getActivityAccess).mockRejectedValue(
    new SafeApiError("NOT_FOUND", "Not found", 404),
  );
  render(<ActivityPage />);
  await screen.findByText(/Activity logs are unavailable/);
  expect(listActivityEvents).not.toHaveBeenCalled();
  expect(screen.queryByText("Kiosk added")).toBeNull();
  expect(screen.queryByText(/No activity matches/)).toBeNull();
});
it("does not load records or export data when view permission is denied", async () => {
  vi.mocked(getActivityAccess).mockRejectedValue(
    new SafeApiError("ACTIVITY_PERMISSION_DENIED", "Denied", 403),
  );
  render(<ActivityPage />);
  await screen.findByText(/do not have permission/);
  expect(listActivityEvents).not.toHaveBeenCalled();
  expect(exportActivity).not.toHaveBeenCalled();
});
it("shows an honest empty state after an authorized successful read", async () => {
  vi.mocked(listActivityEvents).mockResolvedValue({
    data: [],
    pagination: { nextCursor: null, pageSize: 25 },
  });
  render(<ActivityPage />);
  await screen.findByText("No activity matches these filters.");
  expect(screen.queryByText("Kiosk added")).toBeNull();
});
it("uses cursor Next/Previous and resets pagination when search changes", async () => {
  vi.mocked(listActivityEvents).mockImplementation(async (_token, query) => ({
    data: [
      { ...event, description: query.cursor ? "Second page" : "First page" },
    ],
    pagination: { nextCursor: query.cursor ? null : "page-two", pageSize: 25 },
  }));
  render(<ActivityPage />);
  await screen.findByText("First page");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Second page");
  expect(listActivityEvents).toHaveBeenLastCalledWith(
    "test-token",
    expect.objectContaining({ cursor: "page-two" }),
    expect.any(AbortSignal),
  );
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await screen.findByText("First page");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Second page");
  fireEvent.change(screen.getByLabelText("Search activity"), {
    target: { value: "Alex" },
  });
  await waitFor(() =>
    expect(listActivityEvents).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ search: "Alex", cursor: undefined }),
      expect.any(AbortSignal),
    ),
  );
});
it("keeps filters inside one disclosure and applies a calendar range separately", async () => {
  render(<ActivityPage />);
  await screen.findByText("Signed in");
  expect(screen.queryByLabelText("From date (UTC)")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Date range" }));
  fireEvent.click(await screen.findByRole("button", { name: "This month" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
  const today = new Date().toISOString().slice(0, 10);
  await waitFor(() =>
    expect(listActivityEvents).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({
        from: `${today.slice(0, 7)}-01T00:00:00.000Z`,
        to: new Date(
          new Date(`${today}T00:00:00.000Z`).getTime() + 86400000,
        ).toISOString(),
      }),
      expect.any(AbortSignal),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Remove date range" }));
  await waitFor(() =>
    expect(listActivityEvents).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ from: undefined, to: undefined }),
      expect.any(AbortSignal),
    ),
  );
});
it("uses exactly the agreed columns and does not guess an effective user", async () => {
  render(<ActivityPage />);
  await screen.findByText("Signed in");
  const headers = screen
    .getAllByRole("columnheader")
    .map((cell) => cell.textContent?.trim());
  expect(headers).toEqual([
    "Time",
    "Action",
    "Category",
    "Actor",
    "Effective user",
    "Store",
    "IP",
  ]);
  expect(screen.getByText("127.0.0.1")).toBeTruthy();
  expect(screen.queryByText("Same as actor")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.change(screen.getByLabelText("Effective user email"), {
    target: { value: "effective@example.test" },
  });
  await waitFor(() =>
    expect(listActivityEvents).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ effectiveUser: "effective@example.test" }),
      expect.any(AbortSignal),
    ),
  );
});
it("pins the client query to the server's Store scope and disables unauthorized export", async () => {
  vi.mocked(getActivityAccess).mockResolvedValue({
    ...access,
    scope: { kind: "STORE", store: { id: "store-one", name: "Store One" } },
  });
  render(<ActivityPage />);
  await screen.findByText("Signed in");
  expect(listActivityEvents).toHaveBeenLastCalledWith(
    "test-token",
    expect.objectContaining({ storeId: "store-one" }),
    expect.any(AbortSignal),
  );
  expect(
    screen
      .getByRole("button", { name: "Export CSV" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  expect(exportActivity).not.toHaveBeenCalled();
});
it("shows recorded impersonation/details and safely compares changes", async () => {
  render(<ActivityPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "View details: Signed in" }),
  );
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText("request-1");
  expect(
    within(dialog).getByRole("region", { name: "Activity details content" })
      .tabIndex,
  ).toBe(0);
  expect(within(dialog).getByText("store-staff")).toBeTruthy();
  expect(within(dialog).getByText("ACTIVE")).toBeTruthy();
  expect(within(dialog).getByText("DISABLED")).toBeTruthy();
  expect(dialog.textContent).not.toMatch(/secret|never-display/);
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close details" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
it("does not display stale records after a failed filter request", async () => {
  render(<ActivityPage />);
  await screen.findByText("Signed in");
  vi.mocked(listActivityEvents).mockRejectedValue(
    new SafeApiError("ACTIVITY_PERMISSION_DENIED", "Denied", 403),
  );
  fireEvent.change(screen.getByLabelText("Search activity"), {
    target: { value: "restricted" },
  });
  await screen.findByText(/do not have permission/);
  expect(
    screen.queryByRole("button", { name: "View details: Signed in" }),
  ).toBeNull();
});
it.each([
  "selfx:impersonation-changed",
  "selfx:permissions-changed",
  "selfx:store-changed",
])("rechecks authority and discards open details after %s", async (name) => {
  render(<ActivityPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "View details: Signed in" }),
  );
  await screen.findByRole("dialog");
  vi.mocked(getActivityAccess).mockRejectedValue(
    new SafeApiError("ACTIVITY_PERMISSION_DENIED", "Denied", 403),
  );
  fireEvent(window, new Event(name));
  await screen.findByText(/do not have permission/);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByText("Signed in")).toBeNull();
});
