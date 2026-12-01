import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StaffPage from "../app/app/staff/page";
import LocationsPage from "../app/app/locations/page";
import {
  getCurrentPlatformAccess,
  listPlatformRoles,
  listPlatformUsers,
  addPlatformUser,
  replacePlatformUserRoles,
} from "@/lib/access-control";
import {
  getCurrentMerchantStoreAccess,
  getCurrentMerchantStore,
} from "@/lib/current-store";
import {
  getEffectiveStorePermissions,
  getStore,
  listStores,
  listStoreRoles,
  listStoreUsers,
  addStoreUser,
  replaceStoreUserRoles,
  updateStoreUserStatus,
} from "@/lib/stores";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/access-control", () => ({
  getCurrentPlatformAccess: vi.fn(),
  listPlatformRoles: vi.fn(),
  listPlatformUsers: vi.fn(),
  addPlatformUser: vi.fn(),
  replacePlatformUserRoles: vi.fn(),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<object>()),
  getCurrentMerchantStoreAccess: vi.fn(),
  getCurrentMerchantStore: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({
  getEffectiveStorePermissions: vi.fn(),
  getStore: vi.fn(),
  listStores: vi.fn(),
  listStoreRoles: vi.fn(),
  listStoreUsers: vi.fn(),
  addStoreUser: vi.fn(),
  replaceStoreUserRoles: vi.fn(),
  updateStoreUserStatus: vi.fn(),
}));
const role = {
  id: "staff",
  name: "Staff",
  systemCode: "staff",
  isActive: true,
  permissionsCount: 2,
  description: "Daily operations",
};
const member = {
  membershipId: "membership-1",
  userId: "user-1",
  email: "jane@example.test",
  displayName: "Jane Operator",
  status: "ACTIVE",
  roles: [role],
  joinedAt: "2026-11-01T00:00:00Z",
};
const store = {
  id: "north",
  name: "North Studio",
  contactEmail: "north@example.test",
  timezone: "Asia/Kolkata",
  city: "Bengaluru",
  status: "ACTIVE",
  totalKiosks: 2,
  activeKiosks: 1,
  subscription: {
    subscription: { pricingPlan: { name: "Growth", storeLocationLimit: 2 } },
  },
};
const access = {
  storeId: "north",
  permissions: [
    "stores.view",
    "stores.update",
    "users.view",
    "users.invite",
    "users.update",
    "roles.view",
    "roles.assign",
  ],
  resourcePermissions: [],
  platformBypass: false,
  featureKeys: [],
  storeLocationLimit: 2,
  membershipId: "viewer",
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: false,
    permissions: [],
  });
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store,
    permissions: access,
    impersonation: null,
  } as never);
  vi.mocked(getCurrentMerchantStore).mockResolvedValue(store as never);
  vi.mocked(getEffectiveStorePermissions).mockResolvedValue(access);
  vi.mocked(listStores).mockResolvedValue({
    data: [store],
    pagination: { total: 1 },
  } as never);
  vi.mocked(getStore).mockResolvedValue(store as never);
  vi.mocked(listStoreUsers).mockResolvedValue({
    data: [
      member,
      {
        ...member,
        membershipId: "membership-2",
        userId: "user-2",
        displayName: "Chris Supervisor",
        email: "chris@example.test",
        status: "SUSPENDED",
        roles: [
          {
            ...role,
            id: "admin",
            name: "Store Admin",
            systemCode: "store-admin",
          },
        ],
      },
    ],
    pagination: { total: 2 },
  } as never);
  vi.mocked(listStoreRoles).mockResolvedValue({
    data: [role],
    pagination: { total: 1 },
  } as never);
  vi.mocked(listPlatformRoles).mockResolvedValue({
    data: [{ ...role, id: "platform", name: "Platform Staff" }],
  } as never);
  vi.mocked(listPlatformUsers).mockResolvedValue({
    data: [
      {
        id: "protected",
        email: "protected@example.test",
        displayName: "Protected Account",
        status: "ACTIVE",
        isProtectedSuperadmin: true,
        platformRoles: [],
      },
      {
        id: "support",
        email: "support@example.test",
        displayName: "Support",
        status: "ACTIVE",
        isProtectedSuperadmin: false,
        platformRoles: [],
      },
    ],
  } as never);
  vi.mocked(addStoreUser).mockResolvedValue(member as never);
  vi.mocked(addPlatformUser).mockResolvedValue({} as never);
  vi.mocked(replaceStoreUserRoles).mockResolvedValue(member as never);
  vi.mocked(updateStoreUserStatus).mockResolvedValue({
    ...member,
    status: "SUSPENDED",
  } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("loads only the merchant Store staff and preserves status operations", async () => {
  render(<StaffPage />);
  const row = (await screen.findByText("Jane Operator")).closest("tr")!;
  expect(listStoreUsers).toHaveBeenCalledWith("token", "north", {
    deleted: "active",
    pageSize: 100,
  });
  expect(listPlatformUsers).not.toHaveBeenCalled();
  fireEvent.click(within(row).getByRole("button", { name: "Suspend" }));
  await waitFor(() =>
    expect(updateStoreUserStatus).toHaveBeenCalledWith(
      "token",
      "north",
      "membership-1",
      "SUSPENDED",
    ),
  );
});
it("keeps Staff scoped with a searchable list and one optional filter group", async () => {
  render(<StaffPage />);
  await screen.findByText("Jane Operator");
  expect(
    screen
      .getByRole("heading", { name: "Staff" })
      .closest("[data-selfx-admin-ui]"),
  ).toBeTruthy();
  expect(screen.queryByLabelText("Staff status")).toBeNull();
  fireEvent.change(screen.getByLabelText("Search staff"), {
    target: { value: "chris" },
  });
  expect(screen.queryByText("Jane Operator")).toBeNull();
  expect(screen.getByText("Chris Supervisor")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  expect(screen.getByLabelText("Staff status")).toBeTruthy();
  expect(screen.getByLabelText("Staff role")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByText("Jane Operator")).toBeTruthy();
});
it("locks a pending Store staff form and preserves its exact payload", async () => {
  let finish!: (value: never) => void;
  vi.mocked(addStoreUser).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  render(<StaffPage />);
  await screen.findByText("Jane Operator");
  fireEvent.click(screen.getByRole("button", { name: "Add Store Staff" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.getAttribute("data-dialog-size")).toBe("standard");
  fireEvent.change(within(dialog).getByLabelText("Email"), {
    target: { value: "new@example.test" },
  });
  fireEvent.click(
    await within(dialog).findByRole("checkbox", {
      name: "Staff",
    }),
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(
    await within(dialog).findByRole("button", { name: "Saving…" }),
  ).toHaveProperty("disabled", true);
  expect(within(dialog).getByLabelText("Email")).toHaveProperty(
    "disabled",
    true,
  );
  expect(within(dialog).getByRole("button", { name: "Close" })).toHaveProperty(
    "disabled",
    true,
  );
  expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveProperty(
    "disabled",
    true,
  );
  expect(addStoreUser).toHaveBeenCalledWith("token", "north", {
    email: "new@example.test",
    roleIds: ["staff"],
  });
  finish(member as never);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
it("retains the Store staff draft and reports a failed save", async () => {
  vi.mocked(addStoreUser).mockRejectedValueOnce(
    new Error("Unable to add staff"),
  );
  render(<StaffPage />);
  await screen.findByText("Jane Operator");
  fireEvent.click(screen.getByRole("button", { name: "Add Store Staff" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Email"), {
    target: { value: "retry@example.test" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByRole("alert")).toHaveProperty(
    "textContent",
    "Unable to add staff",
  );
  expect(within(dialog).getByLabelText("Email")).toHaveProperty(
    "value",
    "retry@example.test",
  );
});
it("keeps zero-location plans locked and does not request Store staff", async () => {
  vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
    ...access,
    storeLocationLimit: 0,
  });
  render(<StaffPage />);
  expect(await screen.findByText("Store staff is locked")).toBeTruthy();
  expect(listStoreUsers).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Add Store Staff" }),
  ).toHaveProperty("disabled", true);
});
it("preserves protected Platform roles and uses Platform APIs", async () => {
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  vi.mocked(listStores).mockResolvedValue({
    data: [],
    pagination: { total: 0 },
  } as never);
  render(<StaffPage />);
  const row = (await screen.findByText("Protected Account")).closest("tr")!;
  expect(within(row).getByRole("button", { name: "Roles" })).toHaveProperty(
    "disabled",
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add Platform User" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Email"), {
    target: { value: "platform@example.test" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(addPlatformUser).toHaveBeenCalledWith("token", {
      email: "platform@example.test",
      roleIds: [],
    }),
  );
  expect(replacePlatformUserRoles).not.toHaveBeenCalled();
});
it("retains read-only staff permission gates", async () => {
  vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
    ...access,
    permissions: ["users.view"],
  });
  render(<StaffPage />);
  await screen.findByText("Jane Operator");
  expect(
    screen.getByRole("button", { name: "Add Store Staff" }),
  ).toHaveProperty("disabled", true);
  for (const button of screen.getAllByRole("button", {
    name: /^(Roles|Suspend|Reactivate)$/,
  }))
    expect(button).toHaveProperty("disabled", true);
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
});
it("edits roles only on the selected Store membership", async () => {
  render(<StaffPage />);
  const row = (await screen.findByText("Jane Operator")).closest("tr")!;
  await waitFor(() =>
    expect(within(row).getByRole("button", { name: "Roles" })).toHaveProperty(
      "disabled",
      false,
    ),
  );
  fireEvent.click(within(row).getByRole("button", { name: "Roles" }));
  const dialog = screen.getByRole("dialog");
  const checkbox = await within(dialog).findByRole("checkbox", {
    name: "Staff",
  });
  expect(checkbox.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(checkbox);
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(replaceStoreUserRoles).toHaveBeenCalledWith(
      "token",
      "north",
      "membership-1",
      [],
    ),
  );
  expect(replacePlatformUserRoles).not.toHaveBeenCalled();
});
it("does not restore Platform staff authority during impersonation", async () => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store,
    permissions: access,
    impersonation: { id: "impersonation" },
  } as never);
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  render(<StaffPage />);
  await screen.findByText("Jane Operator");
  expect(getCurrentPlatformAccess).not.toHaveBeenCalled();
  expect(listPlatformUsers).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Add Platform User" }),
  ).toBeNull();
});
it("shows the derived primary location and preserves its Store profile edit link", async () => {
  render(<LocationsPage />);
  await screen.findByText("Default location");
  expect(screen.getByRole("link", { name: "Edit" }).getAttribute("href")).toBe(
    "/app/stores/north",
  );
  expect(screen.getByText("north@example.test")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add location" })).toBeNull();
  expect(
    screen
      .getByRole("heading", { name: "Locations" })
      .closest("[data-selfx-admin-ui]"),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Search locations"), {
    target: { value: "unmatched" },
  });
  expect(screen.getByText("No locations match your search.")).toBeTruthy();
});
it("keeps Locations locked when the plan has no locations", async () => {
  vi.mocked(getStore).mockResolvedValue({
    ...store,
    subscription: {
      subscription: { pricingPlan: { name: "Trial", storeLocationLimit: 0 } },
    },
  } as never);
  render(<LocationsPage />);
  expect(await screen.findByText("Team and locations are locked")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
});
it("keeps location access denied without the Store viewing permission", async () => {
  vi.mocked(getEffectiveStorePermissions).mockResolvedValue({
    ...access,
    permissions: [],
  });
  render(<LocationsPage />);
  expect(
    await screen.findByText(
      "You do not have permission to view Store locations.",
    ),
  ).toBeTruthy();
  expect(screen.queryByText("north@example.test")).toBeNull();
});
