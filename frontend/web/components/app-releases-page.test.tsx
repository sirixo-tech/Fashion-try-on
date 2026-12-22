import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppReleasesPage } from "./app-releases-page";
import { selfxApi } from "@/lib/api";
import { getCurrentPlatformAccess } from "@/lib/access-control";
vi.mock("@/lib/session", () => ({
  useSession: () => ({
    status: "authenticated",
    user: { id: "user" },
    accessToken: "test-token",
  }),
}));
vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));
vi.mock("@/lib/access-control", () => ({ getCurrentPlatformAccess: vi.fn() }));
vi.mock("@/lib/current-store", () => ({
  getCurrentMerchantStoreAccess: vi
    .fn()
    .mockResolvedValue({ store: { id: "store-one" } }),
}));
const release = {
  id: "release",
  versionName: "1.0",
  versionCode: 1,
  architecture: "ARM64",
  filename: "app.apk",
  minSdk: 24,
  sizeBytes: 1024,
  sha256: "a".repeat(64),
  releaseNotes: "Test notes",
  status: "PUBLISHED",
  recommended: true,
  revision: 1,
  createdAt: "2026-10-21T00:00:00Z",
  uploadedAt: "2026-10-21T00:00:00Z",
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(selfxApi).mockResolvedValue({
    data: [release],
    hasMore: false,
    nextCursor: null,
  });
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: false,
    permissions: ["APP_RELEASES_VIEW"],
  });
});
afterEach(cleanup);
it("shows numbered release pages and requests the selected page", async () => {
  vi.mocked(selfxApi).mockResolvedValue({
    data: [release],
    hasMore: true,
    nextCursor: "release",
    page: 1,
    pageSize: 15,
    total: 31,
    totalPages: 3,
  });
  render(<AppReleasesPage platform />);
  await screen.findByText("Showing 1 to 15 of 31 releases");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/platform/app-releases?pageSize=15&page=2&app=ALL",
      expect.anything(),
    ),
  );
});
it("lets platform viewers download without exposing management controls", async () => {
  render(<AppReleasesPage platform />);
  await screen.findByText("SelfX Kiosk 1.0");
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(screen.queryByLabelText("APK file")).toBeNull();
  expect(screen.queryByRole("button", { name: "Retire" })).toBeNull();
});
it("uploads binary FormData as a draft for a release manager", async () => {
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  render(<AppReleasesPage platform />);
  const input = await screen.findByLabelText("APK file");
  fireEvent.change(input, {
    target: {
      files: [
        new File(["fixture"], "signed.apk", {
          type: "application/vnd.android.package-archive",
        }),
      ],
    },
  });
  fireEvent.change(screen.getByLabelText("Release notes"), {
    target: { value: "Release description" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Upload draft" }).closest("form")!,
  );
  await waitFor(() =>
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/platform/app-releases",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
    ),
  );
  await screen.findByText(
    "APK validated and saved as a draft. Review it before publishing.",
  );
});

it("keeps mobile releases separate and targets customer uploads explicitly", async () => {
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  render(<AppReleasesPage platform />);
  await screen.findByLabelText("APK file");
  fireEvent.click(screen.getByRole("combobox", { name: "Application" }));
  const option = await screen.findByRole("option", {
    name: "Customer mobile app",
  });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
  await waitFor(() =>
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/platform/app-releases?pageSize=12&app=CUSTOMER",
      expect.anything(),
    ),
  );
  await screen.findByText("SelfX Mobile 1.0");
  fireEvent.change(screen.getByLabelText("APK file"), {
    target: { files: [new File(["fixture"], "customer.apk")] },
  });
  fireEvent.change(screen.getByLabelText("Release notes"), {
    target: { value: "Customer release" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Upload draft" }).closest("form")!,
  );
  await waitFor(() =>
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/platform/app-releases",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  const sent = vi
    .mocked(selfxApi)
    .mock.calls.find(
      ([path, options]) =>
        path === "/api/v1/platform/app-releases" && options?.method === "POST",
    );
  expect((sent![1]!.body as FormData).get("app")).toBe("CUSTOMER");
});

it("groups duplicate failed upload errors and dismisses all matching entries", async () => {
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  const failures = [
    {
      id: "failed-new",
      status: "FAILED",
      filename: "mobile-app.apk",
      createdAt: "2026-11-02T11:15:00Z",
      failureCode: "APP_RELEASE_UPLOAD_EXPIRED",
      releaseId: null,
    },
    {
      id: "failed-old",
      status: "FAILED",
      filename: "mobile-app.apk",
      createdAt: "2026-11-02T11:10:00Z",
      failureCode: "APP_RELEASE_UPLOAD_EXPIRED",
      releaseId: null,
    },
  ];
  vi.mocked(selfxApi).mockImplementation(async (path, init) => {
    if (path.endsWith("/uploads") && (init?.method ?? "GET") === "GET")
      return { data: failures } as never;
    if (init?.method === "DELETE") return { dismissed: true } as never;
    return {
      data: [release],
      hasMore: false,
      nextCursor: null,
    } as never;
  });

  render(<AppReleasesPage platform />);
  await screen.findByText(
    "Validation failed (APP_RELEASE_UPLOAD_EXPIRED). Upload the APK again after checking the file.",
  );
  expect(
    screen.getAllByRole("button", {
      name: "Dismiss mobile-app.apk upload error",
    }),
  ).toHaveLength(1);

  fireEvent.click(
    screen.getByRole("button", {
      name: "Dismiss mobile-app.apk upload error",
    }),
  );
  await waitFor(() =>
    expect(
      screen.queryByText(
        "Validation failed (APP_RELEASE_UPLOAD_EXPIRED). Upload the APK again after checking the file.",
      ),
    ).toBeNull(),
  );
  expect(selfxApi).toHaveBeenCalledWith(
    "/api/v1/platform/app-releases/uploads/failed-new",
    expect.objectContaining({ method: "DELETE" }),
  );
  expect(selfxApi).toHaveBeenCalledWith(
    "/api/v1/platform/app-releases/uploads/failed-old",
    expect.objectContaining({ method: "DELETE" }),
  );
});
