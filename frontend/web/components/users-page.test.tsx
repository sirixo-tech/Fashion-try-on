import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { UsersPage } from "./users-page";
import { UserEditor } from "./user-editor";
import { UserDeletionHistory } from "./user-deletion-history";
import {
  getCurrentPlatformAccess,
  listPlatformRoles,
} from "@/lib/access-control";
import {
  assignFirstStoreOwner,
  deleteUser,
  getUser,
  listUsers,
  listUserStores,
  updateUser,
  type ManagedUser,
} from "@/lib/users";
import { listStoreRoles } from "@/lib/stores";
import { SafeApiError, selfxApi } from "@/lib/api";

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  selfxApi: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "test-token" }),
}));
vi.mock("@/lib/access-control", () => ({
  getCurrentPlatformAccess: vi.fn(),
  listPlatformRoles: vi.fn(),
}));
vi.mock("@/lib/users", () => ({
  getUser: vi.fn(),
  listUsers: vi.fn(),
  listUserStores: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  assignFirstStoreOwner: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({ listStoreRoles: vi.fn() }));
vi.mock("@selfx/ui", async (original) => ({
  ...(await original<typeof import("@selfx/ui")>()),
  SelectMenu: ({
    ariaLabel,
    value,
    onChange,
    options,
    disabled,
  }: {
    ariaLabel: string;
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: ReactNode; disabled?: boolean }[];
    disabled?: boolean;
  }) => (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  ),
}));
const user: ManagedUser = {
  id: "user",
  email: "owner@example.com",
  displayName: "Avinash",
  status: "ACTIVE",
  createdAt: "2026-10-18T00:00:00.000Z",
  updatedAt: "2026-10-18T00:00:00.000Z",
  version: "a".repeat(64),
  isProtectedSuperadmin: false,
  staticPlatformRoles: [],
  platformRoles: [],
  memberships: [
    {
      membershipId: "archived-member",
      storeId: "old-store",
      storeName: "Old Store",
      storeStatus: "ARCHIVED",
      membershipRole: "ORGANIZATION_OWNER",
      status: "ACTIVE",
      storeScopeMode: "ALL_STORES",
      updatedAt: "2026-10-18T00:00:00.000Z",
      roles: [{ id: "old-role", name: "Store Admin", isActive: true }],
    },
  ],
};
const pagination = {
  page: 1,
  pageSize: 25,
  total: 1,
  totalPages: 1,
  hasMore: false,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(selfxApi).mockReset().mockResolvedValue({ data: [], pagination });
  // jsdom lacks PointerEvent; Base UI dispatches pointer clicks to its input.
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  vi.mocked(listPlatformRoles).mockResolvedValue({ data: [] });
  vi.mocked(listUsers).mockResolvedValue({ data: [user], pagination });
  vi.mocked(getUser).mockResolvedValue(user);
  vi.mocked(listUserStores)
    .mockReset()
    .mockResolvedValue({
      data: [{ id: "new-store", name: "Avinash stores", status: "ACTIVE" }],
      pagination,
    });
  vi.mocked(listStoreRoles).mockResolvedValue({
    data: [{ id: "admin-role", name: "Store Admin", isActive: true } as never],
    pagination,
  });
  vi.mocked(updateUser).mockResolvedValue(user);
  vi.mocked(assignFirstStoreOwner).mockResolvedValue({
    ...user,
    version: "b".repeat(64),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const editor = () =>
  render(
    <UserEditor
      token="test-token"
      user={user}
      roles={[]}
      onClose={vi.fn()}
      onSaved={vi.fn()}
      onOwnerAssigned={vi.fn()}
    />,
  );

it("confirms discarding edits and preserves them when continuing", async () => {
  const onClose = vi.fn();
  render(
    <UserEditor
      token="test-token"
      user={user}
      roles={[]}
      onClose={onClose}
      onSaved={vi.fn()}
      onOwnerAssigned={vi.fn()}
    />,
  );
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: "Unsaved name" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  const confirmation = await screen.findByRole("alertdialog");
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(
    within(confirmation).getByRole("button", { name: "Keep editing" }),
  );
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
    "Unsaved name",
  );
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  const next = await screen.findByRole("alertdialog");
  fireEvent.click(
    within(next).getByRole("button", { name: "Discard changes" }),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(updateUser).not.toHaveBeenCalled();
});

it("blocks every dismissal while saving and completes only once", async () => {
  let finish!: (value: ManagedUser) => void;
  vi.mocked(updateUser).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const onClose = vi.fn(),
    onSaved = vi.fn();
  render(
    <UserEditor
      token="test-token"
      user={user}
      roles={[]}
      onClose={onClose}
      onSaved={onSaved}
      onOwnerAssigned={vi.fn()}
    />,
  );
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: "Saved name" },
  });
  fireEvent.submit(screen.getByRole("form", { name: "Edit user" }));
  const saving = await screen.findByRole("button", { name: "Saving…" });
  expect(saving.getAttribute("aria-busy")).toBe("true");
  expect(
    (
      screen.getByRole("button", {
        name: "Close",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  finish(user);
  await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(user));
});

it("preserves access edits when a section is collapsed and reopened", async () => {
  render(
    <UserEditor
      token="test-token"
      user={user}
      roles={[
        {
          id: "platform-role",
          name: "Platform Staff",
          isActive: true,
        } as never,
      ]}
      onClose={vi.fn()}
      onSaved={vi.fn()}
      onOwnerAssigned={vi.fn()}
    />,
  );
  const trigger = screen.getByRole("button", {
    name: "Platform access",
  });
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(trigger);
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "Platform Staff" }),
  );
  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(
    (
      screen.getByRole("checkbox", {
        name: "Platform Staff",
      }) as HTMLInputElement
    ).getAttribute("aria-checked"),
  ).toBe("true");
  fireEvent.submit(screen.getByRole("form", { name: "Edit user" }));
  await waitFor(() => expect(updateUser).toHaveBeenCalled());
  expect(vi.mocked(updateUser).mock.calls[0]![2].platformRoleIds).toEqual([
    "platform-role",
  ]);
});

it("keeps Status, Role and Store behind one Filters control", async () => {
  render(<UsersPage />);
  await screen.findByText("Old Store (Archived)");
  expect(screen.getAllByRole("heading", { name: "Users" })).toHaveLength(1);
  expect(screen.getByLabelText("Search users")).toBeTruthy();
  expect(screen.queryByLabelText("Filter account status")).toBeNull();
  expect(screen.queryByLabelText("Filter access")).toBeNull();
  expect(screen.queryByLabelText("Deleted users filter")).toBeNull();
  expect(screen.queryByLabelText("Filter role")).toBeNull();
  expect(screen.queryByLabelText("Filter Store")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.change(screen.getByLabelText("Filter account status"), {
    target: { value: "ACTIVE" },
  });
  fireEvent.change(screen.getByLabelText("Filter role"), {
    target: { value: "staff" },
  });
  fireEvent.click(screen.getByLabelText("Filter Store"));
  fireEvent.click(
    await screen.findByRole("option", { name: "Avinash stores" }),
  );
  expect(screen.queryByRole("button", { name: "Previous Stores" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Next Stores" })).toBeNull();
  await waitFor(() =>
    expect(listUsers).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({
        role: "staff",
        status: "ACTIVE",
        storeId: "new-store",
        deleted: "active",
        page: 1,
      }),
    ),
  );
  expect(vi.mocked(listUsers).mock.calls.at(-1)![1]).not.toHaveProperty(
    "access",
  );
  fireEvent.click(screen.getByRole("button", { name: "Filters (3)" }));
  expect(screen.queryByLabelText("Filter role")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Filters (3)" }));
  expect(
    (screen.getByLabelText("Filter role") as HTMLSelectElement).value,
  ).toBe("staff");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() =>
    expect(listUsers).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({
        status: "",
        role: "",
        storeId: undefined,
        page: 1,
      }),
    ),
  );
});

it("loads later Store choices inside the dropdown and resets Store search to page one", async () => {
  vi.mocked(listUserStores).mockImplementation(async (_token, query) => ({
    data: query.search
      ? []
      : [
          {
            id: query.page === 2 ? "second-store" : "first-store",
            name: query.page === 2 ? "Second Store" : "First Store",
            status: "ACTIVE",
          },
        ],
    pagination: {
      ...pagination,
      page: query.page ?? 1,
      totalPages: query.search ? 1 : 2,
    },
  }));
  render(<UsersPage />);
  await screen.findByText("Old Store (Archived)");
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.click(screen.getByLabelText("Filter Store"));
  await screen.findByRole("option", { name: "First Store" });
  fireEvent.click(screen.getByRole("button", { name: "Load more Stores" }));
  await screen.findByRole("option", { name: "Second Store" });
  expect(screen.getByRole("option", { name: "First Store" })).toBeTruthy();
  fireEvent.change(
    screen.getByRole("combobox", { name: "Search Filter Store" }),
    { target: { value: "missing" } },
  );
  await screen.findByText("No Stores found.");
  expect(listUserStores).toHaveBeenLastCalledWith("test-token", {
    page: 1,
    search: "missing",
  });
  fireEvent.change(
    screen.getByRole("combobox", { name: "Search Filter Store" }),
    { target: { value: "" } },
  );
  await screen.findByRole("option", { name: "First Store" });
  fireEvent.click(screen.getByRole("button", { name: "Load more Stores" }));
  fireEvent.click(await screen.findByRole("option", { name: "Second Store" }));
  await waitFor(() =>
    expect(listUsers).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ storeId: "second-store", page: 1 }),
    ),
  );
});

it("keeps a failed Store search inside the popup and allows retry", async () => {
  vi.mocked(listUserStores).mockRejectedValueOnce(new Error("unavailable"));
  render(<UsersPage />);
  await screen.findByText("Old Store (Archived)");
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.click(screen.getByLabelText("Filter Store"));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  fireEvent.click(
    await screen.findByRole("option", { name: "Avinash stores" }),
  );
  await waitFor(() =>
    expect(listUsers).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ storeId: "new-store" }),
    ),
  );
});

it("shows clear account and archived Store details, and opens one Edit modal", async () => {
  render(<UsersPage />);
  expect(await screen.findByText("Old Store (Archived)")).toBeTruthy();
  expect(screen.getAllByText("Users").length).toBeGreaterThan(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Edit owner@example.com" }),
  );
  const dialog = await screen.findByRole("dialog");
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(dialog.getAttribute("data-dialog-size")).toBe("standard");
  const panel = dialog.querySelector('[data-slot="dialog-panel"]');
  expect(panel?.contains(within(dialog).getByLabelText("Login email"))).toBe(
    true,
  );
  expect(
    panel?.contains(
      within(dialog).getByRole("button", { name: "Save changes" }),
    ),
  ).toBe(false);
  expect(
    (within(dialog).getByLabelText("Login email") as HTMLInputElement).value,
  ).toBe("owner@example.com");
  expect(
    (
      within(dialog).getByLabelText(
        "New password (optional)",
      ) as HTMLInputElement
    ).value,
  ).toBe("");
  expect(
    within(dialog).getByText(/Store Admin links are protected/),
  ).toBeTruthy();
});
it("omits the blank optional password and preserves unrelated memberships", async () => {
  editor();
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: "Avinash J" },
  });
  fireEvent.submit(screen.getByRole("form", { name: "Edit user" }));
  await waitFor(() => expect(updateUser).toHaveBeenCalled());
  expect(vi.mocked(updateUser).mock.calls[0]![2]).toEqual({
    version: user.version,
    displayName: "Avinash J",
    email: user.email,
    status: "ACTIVE",
    memberships: [],
  });
});
it("keeps the modal open on duplicate email and clears a submitted password", async () => {
  vi.mocked(updateUser).mockRejectedValue(
    new SafeApiError(
      "USER_EMAIL_CONFLICT",
      "This login email is already used by another account.",
      409,
    ),
  );
  editor();
  fireEvent.change(screen.getByLabelText("Login email"), {
    target: { value: "duplicate@example.com" },
  });
  fireEvent.change(screen.getByLabelText("New password (optional)"), {
    target: { value: "Replacement password 123!" },
  });
  fireEvent.submit(screen.getByRole("form", { name: "Edit user" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(
    (screen.getByLabelText("New password (optional)") as HTMLInputElement)
      .value,
  ).toBe("");
  expect(
    screen.getByLabelText("Login email").getAttribute("aria-invalid"),
  ).toBe("true");
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
});
it("links another Store and its own roles without resubmitting archived memberships", async () => {
  editor();
  fireEvent.click(screen.getByRole("button", { name: "Store memberships" }));
  await waitFor(() =>
    expect(
      within(screen.getByLabelText("Link to Store")).getByText(
        "Avinash stores",
      ),
    ).toBeTruthy(),
  );
  fireEvent.change(screen.getByLabelText("Link to Store"), {
    target: { value: "new-store" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add Store membership" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: "Store Admin" }));
  fireEvent.submit(screen.getByRole("form", { name: "Edit user" }));
  await waitFor(() => expect(updateUser).toHaveBeenCalled());
  expect(vi.mocked(updateUser).mock.calls[0]![2].memberships).toEqual([
    { storeId: "new-store", status: "ACTIVE", roleIds: ["admin-role"] },
  ]);
});
it("requires explicit Store name confirmation for first-owner assignment", async () => {
  editor();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Assign first Store Admin settings",
    }),
  );
  await waitFor(() =>
    expect(
      within(screen.getByLabelText("Admin Store")).getByText("Avinash stores"),
    ).toBeTruthy(),
  );
  fireEvent.change(screen.getByLabelText("Admin Store"), {
    target: { value: "new-store" },
  });
  const action = screen.getByRole("button", {
    name: "Assign first Store Admin",
  }) as HTMLButtonElement;
  expect(action.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Type “Avinash stores” to confirm"), {
    target: { value: "Avinash stores" },
  });
  fireEvent.click(action);
  await waitFor(() =>
    expect(assignFirstStoreOwner).toHaveBeenCalledWith("test-token", "user", {
      version: user.version,
      storeId: "new-store",
      confirmStoreName: "Avinash stores",
    }),
  );
  expect(updateUser).not.toHaveBeenCalled();
});
it("uses server-side search and resets the page when filters change", async () => {
  render(<UsersPage />);
  await screen.findByText("Old Store (Archived)");
  fireEvent.change(screen.getByLabelText("Search users"), {
    target: { value: "Avinash" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.change(screen.getByLabelText("Filter account status"), {
    target: { value: "ACTIVE" },
  });
  await waitFor(() =>
    expect(listUsers).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({
        search: "Avinash",
        status: "ACTIVE",
        page: 1,
        pageSize: 25,
      }),
    ),
  );
});
it("keeps protected Superadmin accounts uneditable", async () => {
  vi.mocked(listUsers).mockResolvedValue({
    data: [{ ...user, isProtectedSuperadmin: true }],
    pagination,
  });
  render(<UsersPage />);
  expect(await screen.findByText("Super Admin")).toBeTruthy();
  expect(
    (
      (await screen.findByRole("button", {
        name: "Edit owner@example.com",
      })) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

it("requires email confirmation and keeps a failed deletion open", async () => {
  vi.mocked(deleteUser).mockRejectedValue(
    new SafeApiError(
      "STORE_FINAL_ADMIN_PROTECTED",
      "Assign another active Store Admin first.",
      409,
    ),
  );
  render(<UsersPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete owner@example.com" }),
  );
  const action = screen.getByRole("button", {
    name: "Delete user",
  }) as HTMLButtonElement;
  expect(action.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Type owner@example.com to confirm"), {
    target: { value: user.email },
  });
  fireEvent.click(action);
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(deleteUser).toHaveBeenCalledWith("test-token", user, user.email);
});

it("requests only non-deleted accounts while retaining disabled accounts", async () => {
  vi.mocked(listUsers).mockResolvedValue({
    data: [{ ...user, status: "DISABLED", deletedAt: null }],
    pagination,
  });
  render(<UsersPage />);
  await screen.findByText(user.email, { selector: "div" });
  expect(listUsers).toHaveBeenLastCalledWith(
    "test-token",
    expect.objectContaining({ deleted: "active", status: "" }),
  );
  expect(screen.queryByText(/\(Deleted user\)/)).toBeNull();
});

it("pairs Platform and each Store with its roles without duplicating user actions", async () => {
  vi.mocked(listUsers).mockResolvedValue({
    data: [
      {
        ...user,
        staticPlatformRoles: ["SELFX_STAFF_ADMIN"],
        memberships: [
          ...user.memberships,
          {
            ...user.memberships[0]!,
            membershipId: "second-member",
            storeId: "second-store",
            storeName: "Second Store",
            storeStatus: "ACTIVE",
            roles: [{ id: "staff", name: "Store Staff", isActive: true }],
          },
        ],
      },
    ],
    pagination,
  });
  render(<UsersPage />);
  await screen.findByText("Old Store (Archived)");
  const table = within(screen.getByRole("table", { name: "User accounts" }));
  expect(
    table.getAllByRole("columnheader").map((cell) => cell.textContent),
  ).toEqual(["User details", "Store", "Role", "Joined", "Actions"]);
  expect(
    within(table.getByRole("row", { name: /Platform Admin/ })).getByText(
      "Platform",
    ),
  ).toBeTruthy();
  expect(
    within(table.getByRole("row", { name: /Old Store/ })).getByText(
      "Store Admin",
    ),
  ).toBeTruthy();
  expect(
    within(table.getByRole("row", { name: /Second Store/ })).getByText(
      "Store Staff",
    ),
  ).toBeTruthy();
  expect(table.getAllByText(user.email, { selector: "div" })).toHaveLength(1);
  expect(
    table.getAllByRole("button", { name: "Edit owner@example.com" }),
  ).toHaveLength(1);
  expect(
    table.getAllByRole("button", { name: "Delete owner@example.com" }),
  ).toHaveLength(1);
});

const deletionEvent = {
  id: "deleted-event",
  action: "USER_DELETED",
  createdAt: user.createdAt,
  metadata: {
    deleted_user: {
      id: "deleted-user",
      displayName: "Deleted account",
      email: "deleted@example.test",
    },
  },
};

it("shows a compact empty history without table headings or pagination", async () => {
  render(<UserDeletionHistory token="test-token" onClose={vi.fn()} />);
  await screen.findByText("No deletion history yet.");
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("button", { name: "Previous" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
});

it("shows deleted identity snapshots only in history and omits single-page navigation", async () => {
  vi.mocked(selfxApi).mockResolvedValue({ data: [deletionEvent], pagination });
  render(<UserDeletionHistory token="test-token" onClose={vi.fn()} />);
  await screen.findByText("deleted@example.test");
  expect(screen.getByText("Deleted account (Deleted user)")).toBeTruthy();
  expect(
    screen.getByRole("table", { name: "Deletion history records" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  expect(screen.queryByRole("button", { name: /^(Edit|Delete) / })).toBeNull();
});

it("preserves history Next/Previous navigation for multiple pages", async () => {
  vi.mocked(selfxApi).mockImplementation(async (path) => {
    const page = new URL(String(path), "http://localhost").searchParams.get(
      "page",
    );
    return {
      data: [
        {
          ...deletionEvent,
          metadata: { deleted_user: { email: `page-${page}@example.test` } },
        },
      ],
      pagination: { ...pagination, page: Number(page), totalPages: 2 },
    };
  });
  render(<UserDeletionHistory token="test-token" onClose={vi.fn()} />);
  await screen.findByText("page-1@example.test");
  expect(
    (screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("page-2@example.test");
  expect(selfxApi).toHaveBeenLastCalledWith(
    "/api/v1/admin/users/deletion-history?page=2&pageSize=25",
    { accessToken: "test-token" },
  );
  expect(
    (screen.getByRole("button", { name: "Next" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await screen.findByText("page-1@example.test");
});

it("does not mistake a failed history request for an empty history", async () => {
  vi.mocked(selfxApi).mockRejectedValue(new Error("unavailable"));
  render(<UserDeletionHistory token="test-token" onClose={vi.fn()} />);
  await screen.findByRole("alert");
  expect(screen.queryByText("No deletion history yet.")).toBeNull();
});
