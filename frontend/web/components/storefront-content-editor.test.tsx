import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@selfx/ui";
import { StorefrontContentEditor } from "./storefront-content-editor";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import {
  getStorefrontContent,
  saveStorefrontContent,
  type StorefrontContent,
} from "@/lib/storefront-content";
import { listStoreProducts } from "@/lib/stores";
vi.mock("./store-launch-button", () => ({ StoreLaunchButton: () => null }));
vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: vi.fn(),
}));
vi.mock("@/lib/storefront-content", async (original) => ({
  ...(await original<typeof import("@/lib/storefront-content")>()),
  getStorefrontContent: vi.fn(),
  saveStorefrontContent: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({ listStoreProducts: vi.fn() }));
const content = (): StorefrontContent => ({
  version: 0,
  collections: [],
  menus: [],
  headerMenuId: "",
  footerMenuId: "",
  footer: {
    enabled: true,
    about: "",
    copyright: "",
    showEmail: true,
    showPhone: true,
    socialLinks: [],
  },
  products: [],
});
beforeEach(() => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "A", status: "ACTIVE" },
    permissions: {
      resourcePermissions: ["stores.view", "stores.update"],
      permissions: ["stores.view", "stores.update"],
      featureKeys: [],
    },
    impersonation: null,
  } as never);
  vi.mocked(getStorefrontContent).mockResolvedValue(content());
  vi.mocked(listStoreProducts).mockResolvedValue({
    data: [],
    pagination: {
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 1,
      hasMore: false,
    },
  });
  vi.mocked(saveStorefrontContent).mockImplementation(
    async (_token, _store, input) => ({
      ...input,
      version: input.version + 1,
      products: [],
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("lets a reader inspect collections while disabling mutations", async () => {
  const access = await getCurrentMerchantStoreAccess("token");
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValueOnce({
    ...access,
    permissions: {
      ...access.permissions,
      resourcePermissions: ["stores.view"],
      permissions: ["stores.view"],
    },
  } as never);
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({
    ...content(),
    collections: ["First", "Second"].map((title) => ({
      id: title,
      title,
      slug: title.toLowerCase(),
      description: "",
      imageUrl: "",
      imageStorageKey: "",
      visible: true,
      productIds: [],
    })),
  });
  render(
    <ToastProvider>
      <StorefrontContentEditor section="collections" />
    </ToastProvider>,
  );
  const second = await screen.findByRole("button", { name: /Second Visible/ });
  fireEvent.click(second);
  expect(
    screen.getByRole("textbox", { name: "Collection title" }),
  ).toHaveProperty("value", "Second");
  expect(
    screen
      .getByRole("textbox", { name: "Collection title" })
      .matches(":disabled"),
  ).toBe(true);
  expect(screen.getByRole("button", { name: "Add collection" })).toHaveProperty(
    "disabled",
    true,
  );
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
});
it("reorders menu siblings without moving a child out of its parent", async () => {
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({
    ...content(),
    menus: [
      {
        id: "menu",
        title: "Header menu",
        items: [
          {
            id: "root",
            parentId: "",
            label: "First",
            type: "home",
            target: "",
          },
          {
            id: "child",
            parentId: "root",
            label: "Child",
            type: "home",
            target: "",
          },
          {
            id: "second",
            parentId: "",
            label: "Second",
            type: "home",
            target: "",
          },
        ],
      },
    ],
  });
  render(
    <ToastProvider>
      <StorefrontContentEditor section="navigation" />
    </ToastProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Header menu" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Move Second up" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(saveStorefrontContent).toHaveBeenCalled());
  const saved = vi.mocked(saveStorefrontContent).mock.calls[0]![2];
  expect(saved.menus[0]!.items.map((item) => item.label)).toEqual([
    "Second",
    "Child",
    "First",
  ]);
  expect(saved.menus[0]!.items[1]!.parentId).toBe("root");
});
it("creates an ordered Store collection and shows a save toast", async () => {
  render(
    <ToastProvider>
      <StorefrontContentEditor section="collections" />
    </ToastProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Add collection" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Collection title" }), {
    target: { value: "Silk edit" },
  });
  fireEvent.change(
    screen.getByRole("textbox", { name: "Collection URL name" }),
    { target: { value: "silk-edit" } },
  );
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "Show this collection on the storefront",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(saveStorefrontContent).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        collections: [
          expect.objectContaining({
            title: "Silk edit",
            slug: "silk-edit",
            visible: true,
          }),
        ],
      }),
    ),
  );
  expect(await screen.findByText("Collections saved")).toBeTruthy();
});
it("keeps unsaved collection changes after a rejected save", async () => {
  vi.mocked(saveStorefrontContent).mockRejectedValueOnce(
    new Error("Content changed in another window."),
  );
  render(
    <ToastProvider>
      <StorefrontContentEditor section="collections" />
    </ToastProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Add collection" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Collection title" }), {
    target: { value: "Keep my edit" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    expect.stringContaining("Content changed"),
  );
  expect(
    screen.getByRole("textbox", { name: "Collection title" }),
  ).toHaveProperty("value", "Keep my edit");
});
it("saves shared footer content and contact visibility", async () => {
  render(
    <ToastProvider>
      <StorefrontContentEditor section="navigation" />
    </ToastProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Header & footer" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Footer about" }), {
    target: { value: "Woven by hand." },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Show contact phone" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(saveStorefrontContent).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        footer: expect.objectContaining({
          about: "Woven by hand.",
          showPhone: false,
        }),
      }),
    ),
  );
  expect(await screen.findByText("Navigation and footer saved")).toBeTruthy();
});
