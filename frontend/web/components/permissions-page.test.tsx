import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PermissionsPage from "../app/app/permissions/page";
import { listAccessPermissions } from "@/lib/access-control";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/access-control", () => ({ listAccessPermissions: vi.fn() }));
const permissions = [
  {
    id: "stores",
    code: "STORES_VIEW",
    label: "View Stores",
    module: "Stores",
    action: "view",
    description: "Read stores",
  },
  {
    id: "users",
    code: "USERS_MANAGE",
    label: "Manage users",
    module: "Users",
    action: "manage",
    description: "Manage accounts",
  },
];
beforeEach(() => {
  vi.mocked(listAccessPermissions).mockResolvedValue({
    data: permissions,
  } as never);
  vi.stubGlobal("PointerEvent", MouseEvent);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps one labelled search and a single optional filter group", async () => {
  render(<PermissionsPage />);
  await screen.findByText("View Stores");
  expect(screen.getByLabelText("Search permissions")).toBeTruthy();
  expect(
    screen.queryByRole("heading", { name: "Global Permissions" }),
  ).toBeNull();
  expect(screen.queryByLabelText("Permission module filter")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  expect(screen.getByLabelText("Permission module filter")).toBeTruthy();
  expect(screen.getByLabelText("Permission action filter")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Search permissions"), {
    target: { value: "accounts" },
  });
  expect(screen.queryByText("View Stores")).toBeNull();
  expect(screen.getByText("Manage users")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByText("View Stores")).toBeTruthy();
  expect(listAccessPermissions).toHaveBeenCalledWith("token");
});

it("retains an honest unavailable state on a failed permission request", async () => {
  vi.mocked(listAccessPermissions).mockRejectedValueOnce(
    new Error("unavailable"),
  );
  render(<PermissionsPage />);
  expect(
    await screen.findByText("The request could not be completed."),
  ).toBeTruthy();
});
