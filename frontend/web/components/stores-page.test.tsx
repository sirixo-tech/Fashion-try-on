import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import StoreDashboardPage from "../app/app/stores/[storeId]/page";
import StoresPage from "../app/app/stores/page";
import {
  activateStore,
  deleteStore,
  permanentlyDeleteStore,
  deactivateStore,
  getEffectiveStorePermissions,
  getStore,
  getStoreCreditDiagnostics,
  getStoreKioskConfiguration,
  getStoreVirtualTryOnSettings,
  listStorePermissions,
  listStoreRoles,
  listStoreUsers,
  listStores,
  pairStoreKiosk,
  startStoreImpersonation,
  updateStore,
  updateStoreKioskConfiguration,
  updateStoreVirtualTryOnSettings,
} from "@/lib/stores";
import { useSession } from "@/lib/session";
import { getCurrentPlatformAccess } from "@/lib/access-control";
import { listUsers } from "@/lib/users";
vi.mock("@/lib/users", () => ({
  listUsers: vi.fn(),
  assignStoreAdmin: vi.fn(),
  createStoreAdmin: vi.fn(),
  updateStoreAdminEmail: vi.fn(),
}));
vi.mock("@/lib/access-control", () => ({ getCurrentPlatformAccess: vi.fn() }));

const pushMock = vi.hoisted(() => ({ push: vi.fn(), showToast: vi.fn() }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ storeId: "store-1" }),
  useRouter: () => ({ push: pushMock.push }),
}));

vi.mock("@selfx/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@selfx/ui")>()),
  useToast: () => ({ showToast: pushMock.showToast }),
}));

vi.mock("@/lib/session", () => ({
  useSession: vi.fn(),
}));

vi.mock("@/lib/stores", () => ({
  activateStore: vi.fn(),
  createStore: vi.fn(),
  createStoreKioskConfigurationAssetUploadIntent: vi.fn(),
  deactivateStore: vi.fn(),
  deleteStore: vi.fn(),
  permanentlyDeleteStore: vi.fn(),
  getEffectiveStorePermissions: vi.fn(),
  getStore: vi.fn(),
  getStoreCreditDiagnostics: vi.fn(),
  getStoreKioskConfiguration: vi.fn(),
  getStoreVirtualTryOnSettings: vi.fn(),
  listStorePermissions: vi.fn(),
  listStoreRoles: vi.fn(),
  listStoreUsers: vi.fn(),
  listStores: vi.fn(),
  pairStoreKiosk: vi.fn(),
  startStoreImpersonation: vi.fn(),
  updateStore: vi.fn(),
  updateStoreKioskConfiguration: vi.fn(),
  updateStoreVirtualTryOnSettings: vi.fn(),
}));

const store = {
  id: "store-1",
  name: "SelfX Demo Store",
  slug: "selfx-demo-store",
  status: "ACTIVE",
  contactEmail: "ops@example.com",
  contactPhone: null,
  website: null,
  address: null,
  city: "Bengaluru",
  stateRegion: "KA",
  postalCode: null,
  country: "India",
  timezone: "Asia/Kolkata",
  totalKiosks: 1,
  activeKiosks: 1,
  offlineKiosks: 0,
  lastActivityAt: "2026-08-16T00:00:00.000Z",
  createdAt: "2026-08-15T00:00:00.000Z",
  updatedAt: "2026-08-16T00:00:00.000Z",
  internalLegacyModel: "ORGANIZATION_AS_STORE",
} as const;

const pricingPlan = {
  id: "plan-growth",
  code: "growth",
  name: "Growth",
  status: "ACTIVE",
  channels: ["SHOPIFY", "KIOSK"],
  currency: "USD",
  monthlyPriceCents: 4900,
  includedCredits: 100,
  trialCredits: 10,
  storeLocationLimit: 1,
  extraCreditPriceCents: 50,
  kioskMonthlyRentCents: 25000,
  kioskDeviceLimit: 2,
  metadata: null,
  createdAt: "2026-08-15T00:00:00.000Z",
  updatedAt: "2026-08-16T00:00:00.000Z",
} as const;

const subscriptionSummary = {
  availableCredits: 100,
  subscription: {
    id: "subscription-1",
    status: "ACTIVE",
    channels: ["SHOPIFY", "KIOSK"],
    includedCredits: 100,
    trialCredits: 10,
    currentPeriodStart: "2026-08-01T00:00:00.000Z",
    currentPeriodEnd: "2026-09-01T00:00:00.000Z",
    trialStartedAt: null,
    trialEndsAt: null,
    pricingPlan,
  },
} as const;

const kiosk = {
  id: "kiosk-1",
  displayName: "Front Display",
  status: "ACTIVE",
  assignment: {
    scope: "ORGANIZATION",
    organizationId: "store-1",
    organizationName: "SelfX Demo Store",
    storeId: null,
    storeName: null,
  },
  platform: "android",
  appVersion: "1.0.0",
  installationId: "install-1",
  pairedAt: "2026-08-16T00:00:00.000Z",
  lastSeenAt: "2026-08-16T00:01:00.000Z",
  inactiveAt: null,
  revokedAt: null,
  deletedAt: null,
  createdAt: "2026-08-16T00:00:00.000Z",
  updatedAt: "2026-08-16T00:00:00.000Z",
  latestConfigurationVersion: 3,
} as const;

const configuration = {
  version: 3,
  display: {
    idleMode: "STATIC",
    slideDurationSeconds: 6,
    title: "SelfX Virtual Try-On",
    subtitle: "Find your perfect fit in seconds.",
    ctaLabel: "Start Try-On",
    assets: [
      {
        id: "asset-1",
        type: "BUNDLED_IMAGE",
        label: "SelfX default video",
        url: null,
        bundledAssetKey: "selfx-default-kiosk-video",
        assetRef: null,
        contentType: null,
        sizeBytes: null,
        durationSeconds: null,
        sortOrder: 0,
      },
    ],
  },
  capture: {
    countdownSeconds: 10,
    soundEnabled: true,
    soundProfile: "SELFX_SIGNATURE",
    guidanceAudioEnabled: false,
  },
  experience: {
    enabledGarmentIntents: ["TOP", "BOTTOM", "FULL_OUTFIT"],
    multiGarmentSelectionEnabled: true,
    maxTryOnPicks: 5,
    sessionIdleTimeoutSeconds: 120,
  },
  assetUpload: {
    supported: true,
    maxImageBytes: 12 * 1024 * 1024,
    maxVideoBytes: 80 * 1024 * 1024,
    maxVideoDurationSeconds: 60,
    supportedContentTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
    ],
  },
  captureUpload: {
    maxImageBytes: 10 * 1024 * 1024,
    supportedContentTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  updatedAt: "2026-08-16T00:00:00.000Z",
} as const;

const permissions = [
  {
    id: "permission-kiosks-configure",
    code: "kiosks.configure",
    module: "kiosks",
    action: "configure",
    label: "Configure Kiosks",
    description: "Update Store-owned kiosk runtime configuration.",
    isSystem: true,
  },
  {
    id: "permission-users-update",
    code: "users.update",
    module: "users",
    action: "update",
    label: "Update Store Users",
    description: "Update Store memberships.",
    isSystem: true,
  },
] as const;

const role = {
  id: "role-1",
  name: "Manager",
  description: null,
  systemCode: "manager",
  isSystem: true,
  isActive: true,
  permissionsCount: 2,
  assignedUsersCount: 1,
  permissions,
  createdAt: "2026-08-16T00:00:00.000Z",
  updatedAt: "2026-08-16T00:00:00.000Z",
} as const;

const storeUser = {
  membershipId: "membership-1",
  userId: "user-1",
  email: "manager@example.com",
  displayName: "Manager",
  status: "ACTIVE",
  roles: [role],
  joinedAt: "2026-08-16T00:00:00.000Z",
  createdAt: "2026-08-16T00:00:00.000Z",
  updatedAt: "2026-08-16T00:00:00.000Z",
} as const;

describe("STORE-1 web Store management", () => {
  beforeEach(() => {
    vi.mocked(listUsers).mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 25, total: 0, totalPages: 1 },
    });
    vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    vi.mocked(permanentlyDeleteStore).mockResolvedValue({
      id: store.id,
      deletedUsers: 1,
      preservedUsers: 0,
    });
    pushMock.push.mockReset();
    pushMock.showToast.mockReset();
    vi.mocked(useSession).mockReturnValue({
      status: "authenticated",
      accessToken: "staff-token",
      user: { email: "admin@selfx.test", displayName: "Admin" },
    } as never);
    vi.mocked(listStores).mockResolvedValue({
      data: [store],
      pagination: {
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    } as never);
    vi.mocked(startStoreImpersonation).mockResolvedValue({
      session: {
        id: "impersonation-1",
        actorUserId: "admin-user-1",
        targetStoreId: "store-1",
        targetStoreName: "SelfX Demo Store",
        targetStoreSlug: "selfx-demo-store",
        status: "ACTIVE",
        startedAt: "2026-08-16T00:00:00.000Z",
        expiresAt: "2026-08-16T00:30:00.000Z",
        endedAt: null,
      },
    } as never);
    vi.mocked(deleteStore).mockResolvedValue({
      ...store,
      status: "INACTIVE",
    } as never);
    vi.mocked(activateStore).mockResolvedValue({
      ...store,
      status: "ACTIVE",
    } as never);
    vi.mocked(deactivateStore).mockResolvedValue({
      ...store,
      status: "INACTIVE",
    } as never);
    vi.mocked(getStore).mockResolvedValue({
      ...store,
      kiosks: { data: [kiosk] },
      subscription: subscriptionSummary,
    } as never);
    vi.mocked(getStoreCreditDiagnostics).mockResolvedValue({
      availableCredits: 72,
      totals: {
        grantedCredits: 100,
        consumedCredits: 28,
        manualAdjustments: 0,
        netCredits: 72,
      },
      byChannel: [],
      topProducts: [],
      recentLedgerEntries: [],
    });
    vi.mocked(listStoreRoles).mockResolvedValue({
      data: [role],
      pagination: {
        page: 1,
        pageSize: 100,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    } as never);
    vi.mocked(listStoreUsers).mockResolvedValue({
      data: [storeUser],
      pagination: {
        page: 1,
        pageSize: 100,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    } as never);
    vi.mocked(listStorePermissions).mockResolvedValue({
      data: permissions,
    } as never);
    vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
      storeId: "store-1",
      permissions: [
        "stores.update",
        "users.invite",
        "users.deactivate",
        "roles.assign",
        "roles.create",
        "roles.update",
        "roles.delete",
        "kiosks.pair",
        "kiosks.configure",
      ],
      resourcePermissions: [
        "stores.view",
        "products.manage",
        "kiosks.view",
        "kiosks.pair",
        "kiosks.configure",
      ],
      platformBypass: true,
      featureKeys: [],
      membershipId: null,
    });
    vi.mocked(pairStoreKiosk).mockResolvedValue(kiosk as never);
    vi.mocked(getStoreKioskConfiguration).mockResolvedValue(
      configuration as never,
    );
    vi.mocked(updateStoreKioskConfiguration).mockResolvedValue({
      ...configuration,
      version: 4,
    } as never);
    vi.mocked(getStoreVirtualTryOnSettings).mockResolvedValue({
      storeId: "store-1",
      enabledTryOnCapabilities: ["GARMENT_TRY_ON"],
      garmentTryOnEnabled: true,
      jewelleryTryOnEnabled: false,
      storeGarmentPreviewEnabled: false,
      platformGarmentPreviewEnabled: true,
      storeHasGarmentPreviewPermission: true,
      effectiveGarmentPreviewEnabled: false,
    } as never);
    vi.mocked(updateStoreVirtualTryOnSettings).mockResolvedValue({
      storeId: "store-1",
      enabledTryOnCapabilities: ["GARMENT_TRY_ON"],
      garmentTryOnEnabled: true,
      jewelleryTryOnEnabled: false,
      storeGarmentPreviewEnabled: false,
      platformGarmentPreviewEnabled: true,
      storeHasGarmentPreviewPermission: true,
      effectiveGarmentPreviewEnabled: false,
    } as never);
  });

  it("shows Store loading without fabricated summary values", async () => {
    vi.mocked(getStore).mockReturnValue(new Promise(() => {}));
    render(<StoreDashboardPage />);
    expect(await screen.findByText("Loading Store details")).toBeTruthy();
    expect(screen.queryByText("Try-On Credits")).toBeNull();
  });

  it("offers retry when Store details cannot be loaded", async () => {
    vi.mocked(getStore).mockRejectedValueOnce(new Error("unavailable"));
    render(<StoreDashboardPage />);
    expect(await screen.findByText("Store details unavailable")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText("Try-On Credits")).toBeNull();
  });

  it("renders the Store directory with product Store terminology", async () => {
    render(<StoresPage />);

    expect(await screen.findByText("SelfX Demo Store")).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Stores" })).toHaveLength(1);
    expect(
      screen.queryByRole("heading", { name: "Store directory" }),
    ).toBeNull();
    expect(screen.getByText("ops@example.com")).toBeTruthy();
    expect(screen.getByText("Bengaluru, KA, India")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /View SelfX Demo Store/i }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "View as Store" })
        .hasAttribute("disabled"),
    ).toBe(false);
    expect(screen.queryByText(/Organization/i)).toBeNull();
  });

  it("starts Store impersonation from the directory", async () => {
    render(<StoresPage />);

    await screen.findByText("SelfX Demo Store");
    fireEvent.click(screen.getByRole("button", { name: "View as Store" }));
    fireEvent.click(screen.getByRole("button", { name: "Enter Store view" }));

    await waitFor(() =>
      expect(startStoreImpersonation).toHaveBeenCalledWith(
        "staff-token",
        "store-1",
        "store-admin",
      ),
    );
    expect(pushMock.showToast).toHaveBeenCalledWith({
      title: "Impersonating SelfX Demo Store",
      variant: "success",
    });
    expect(pushMock.push).toHaveBeenCalledWith("/app/dashboard");
  });

  it("opens the dedicated Store creation page from the directory", async () => {
    render(<StoresPage />);

    fireEvent.click(await screen.findByRole("button", { name: /Add Store/i }));

    expect(pushMock.push).toHaveBeenCalledWith("/app/stores/create");
  });

  it("shows suspended Stores with a reactivation action", async () => {
    vi.mocked(listStores).mockResolvedValue({
      data: [
        {
          ...store,
          status: "INACTIVE",
          activeKiosks: 0,
        },
      ],
      pagination: {
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    } as never);

    render(<StoresPage />);

    expect(await screen.findByText("SelfX Demo Store")).toBeTruthy();
    expect(screen.getByText("Suspended")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reactivate Store" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reactivate" }));

    await waitFor(() =>
      expect(activateStore).toHaveBeenCalledWith("staff-token", "store-1"),
    );
  });

  it("archives active Stores from the directory while retaining history", async () => {
    vi.mocked(listStores)
      .mockResolvedValueOnce({
        data: [store],
        pagination: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
      } as never)
      .mockResolvedValue({
        data: [],
        pagination: { page: 1, pageSize: 25, total: 0, totalPages: 1 },
      } as never);
    render(<StoresPage />);

    expect(await screen.findByText("SelfX Demo Store")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Archive Store" }));
    expect(
      await screen.findByText(/audit history are retained for later review/i),
    ).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Archive" }));

    await waitFor(() =>
      expect(deleteStore).toHaveBeenCalledWith("staff-token", "store-1"),
    );
    await waitFor(() =>
      expect(screen.queryByText("SelfX Demo Store")).toBeNull(),
    );
  });

  it("requires the exact Store name before permanent deletion", async () => {
    const archived = { ...store, status: "ARCHIVED" };
    vi.mocked(listStores).mockResolvedValue({
      data: [archived],
      pagination: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
    } as never);
    render(<StoresPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete permanently" }),
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain(
      "Shared users and platform accounts are preserved",
    );
    const buttons = screen.getAllByRole("button", {
      name: "Delete permanently",
    });
    expect((buttons[buttons.length - 1] as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.change(screen.getByLabelText("Confirm Store name"), {
      target: { value: store.name },
    });
    fireEvent.click(buttons[buttons.length - 1]!);
    await waitFor(() =>
      expect(permanentlyDeleteStore).toHaveBeenCalledWith(
        "staff-token",
        archived,
        store.name,
      ),
    );
  });

  it("uses nested Store kiosk configuration APIs from the Store dashboard", async () => {
    render(<StoreDashboardPage />);

    expect(await screen.findByText("Growth")).toBeTruthy();
    expect(await screen.findByText("28")).toBeTruthy();
    expect((await screen.findAllByText("72")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Manual credit top-up")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add credits" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Assign plan" })).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: /Manage/i }));
    expect(screen.getByRole("dialog").getAttribute("data-dialog-size")).toBe(
      "wide",
    );

    await waitFor(() =>
      expect(getStoreKioskConfiguration).toHaveBeenCalledWith(
        "staff-token",
        "store-1",
        "kiosk-1",
      ),
    );
    fireEvent.change(await screen.findByDisplayValue("Start Try-On"), {
      target: { value: "Begin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Configuration" }));

    await waitFor(() =>
      expect(updateStoreKioskConfiguration).toHaveBeenCalledWith(
        "staff-token",
        "store-1",
        "kiosk-1",
        expect.objectContaining({
          display: expect.objectContaining({ ctaLabel: "Begin" }),
        }),
      ),
    );
  });

  it("shows Store Admin account controls in the same Edit Store popup for Superadmin", async () => {
    render(<StoreDashboardPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Store" }));
    expect(
      await screen.findByText(/No Store Admin account is linked/),
    ).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("dialog").getAttribute("data-dialog-size")).toBe(
      "standard",
    );
    expect(screen.getByLabelText("Contact Email")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Assign existing account" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create new account" }));
    expect(screen.getByLabelText("Full name")).toBeTruthy();
    expect(screen.getByLabelText("New login email")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
  it("keeps Store Admin account controls hidden for an ordinary Store administrator", async () => {
    vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
      isSuperadmin: false,
      permissions: [],
    });
    render(<StoreDashboardPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Store" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Store Admin account" }),
    ).toBeNull();
  });
  it("keeps pairing open and its inputs locked until the request finishes", async () => {
    let finish!: (value: never) => void;
    vi.mocked(pairStoreKiosk).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<StoreDashboardPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Pair Kiosk" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("data-dialog-size")).toBe("compact");
    fireEvent.change(screen.getByLabelText("Pairing Code"), {
      target: { value: "482731" },
    });
    fireEvent.change(screen.getByLabelText("Device Name"), {
      target: { value: "Window Display" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Pair" }));
    expect(
      await within(dialog).findByRole("button", { name: "Pairing…" }),
    ).toHaveProperty("disabled", true);
    expect(screen.getByLabelText("Pairing Code")).toHaveProperty(
      "disabled",
      true,
    );
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveProperty("disabled", true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(pairStoreKiosk).toHaveBeenCalledWith("staff-token", "store-1", {
      pairingCode: "482731",
      displayName: "Window Display",
    });
    finish(kiosk as never);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it("preserves the Store edit payload and draft after a failed save", async () => {
    vi.mocked(updateStore).mockRejectedValueOnce(new Error("Save unavailable"));
    render(<StoreDashboardPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Store" }));
    fireEvent.change(screen.getByLabelText("Store Name *"), {
      target: { value: "Updated Studio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Store" }));
    await waitFor(() =>
      expect(updateStore).toHaveBeenCalledWith("staff-token", "store-1", {
        name: "Updated Studio",
        contactEmail: "ops@example.com",
        timezone: "Asia/Kolkata",
      }),
    );
    expect(
      await screen.findByText("The Store request could not be completed."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Store Name *")).toHaveProperty(
      "value",
      "Updated Studio",
    );
    expect(screen.getByRole("button", { name: "Save Store" })).toHaveProperty(
      "disabled",
      false,
    );
  });
  it("hides products and kiosks in platform Store details without membership", async () => {
    vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
      storeId: "store-1",
      permissions: ["stores.view", "stores.update"],
      resourcePermissions: [],
      platformBypass: true,
      featureKeys: [],
      membershipId: null,
    });
    render(<StoreDashboardPage />);
    await screen.findByText("SelfX Demo Store");
    expect(screen.queryByRole("link", { name: "Products" })).toBeNull();
    expect(screen.queryByText("Front Display")).toBeNull();
    expect(screen.queryByText("Store Kiosks")).toBeNull();
    expect(screen.queryByRole("button", { name: /Pair Kiosk/i })).toBeNull();
  });

  it("hides kiosk configuration when kiosks.configure is missing", async () => {
    vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
      storeId: "store-1",
      permissions: ["kiosks.view", "kiosks.pair"],
      platformBypass: false,
      featureKeys: [],
      membershipId: "membership-1",
    });

    render(<StoreDashboardPage />);

    expect(await screen.findByText("Front Display")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Manage/i })).toBeNull();
  });
});
