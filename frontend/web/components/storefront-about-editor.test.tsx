import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@selfx/ui";
import { StorefrontAboutEditor } from "./storefront-about-editor";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import {
  defaultStorefrontAboutPage,
  defaultStorefrontContactPage,
  getStorefrontContent,
  saveStorefrontContent,
  type StorefrontContent,
} from "@/lib/storefront-content";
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
const content = (): StorefrontContent => ({
  version: 2,
  collections: [],
  menus: [],
  headerMenuId: "",
  footerMenuId: "",
  footer: {
    enabled: true,
    about: "Shared footer",
    copyright: "",
    showEmail: true,
    showPhone: true,
    socialLinks: [],
  },
  products: [],
  aboutPage: defaultStorefrontAboutPage(),
  contactPage: defaultStorefrontContactPage(),
});
beforeEach(() => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions: {
      permissions: ["stores.view", "stores.update"],
      resourcePermissions: ["stores.view", "stores.update"],
      featureKeys: [],
    },
  } as never);
  vi.mocked(getStorefrontContent).mockResolvedValue(content());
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
it("lists About Us as the first page with visibility status", async () => {
  render(
    <ToastProvider>
      <StorefrontAboutEditor indexOnly />
    </ToastProvider>,
  );
  expect(
    await screen.findByRole("link", { name: "Edit About us" }),
  ).toHaveProperty("href", expect.stringContaining("/pages/about"));
  expect(screen.getByRole("link", { name: "Edit Contact us" })).toHaveProperty("href", expect.stringContaining("/pages/contact"));
  expect(screen.getAllByText("Visible on the storefront")).toHaveLength(2);
});
it("saves introduction, section content/order and SEO without changing navigation/footer", async () => {
  render(
    <ToastProvider>
      <StorefrontAboutEditor />
    </ToastProvider>,
  );
  fireEvent.change(await screen.findByRole("textbox", { name: "Page title" }), {
    target: { value: "The people behind our Store" },
  });
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Show About us on the storefront" }),
  );
  fireEvent.click(screen.getByRole("button", { name: /Our story Enabled/ }));
  fireEvent.change(screen.getByRole("textbox", { name: "Content" }), {
    target: { value: "Our first loom started a family tradition." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Move What matters to us up" }));
  fireEvent.click(screen.getByRole("button", { name: "Search & sharing" }));
  fireEvent.change(screen.getByRole("textbox", { name: "SEO title" }), {
    target: { value: "Meet our makers" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(saveStorefrontContent).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        version: 2,
        footer: expect.objectContaining({ about: "Shared footer" }),
        aboutPage: expect.objectContaining({
          visible: false,
          title: "The people behind our Store",
          seoTitle: "Meet our makers",
          sections: expect.arrayContaining([
            expect.objectContaining({
              id: "story",
              body: "Our first loom started a family tradition.",
            }),
          ]),
        }),
      }),
    ),
  );
  const saved = vi.mocked(saveStorefrontContent).mock.calls[0]![2];
  expect(saved.aboutPage?.sections.map((section) => section.id)).toEqual([
    "story",
    "values",
    "craftsmanship",
    "founder",
    "cta",
  ]);
  expect(await screen.findByText("About us saved")).toBeTruthy();
});
it("preserves the edited page when a save is rejected", async () => {
  vi.mocked(saveStorefrontContent).mockRejectedValueOnce(
    new Error("Content changed in another window."),
  );
  render(
    <ToastProvider>
      <StorefrontAboutEditor />
    </ToastProvider>,
  );
  fireEvent.change(await screen.findByRole("textbox", { name: "Page title" }), {
    target: { value: "Keep this story" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    expect.stringContaining("Content changed"),
  );
  expect(screen.getByRole("textbox", { name: "Page title" })).toHaveProperty(
    "value",
    "Keep this story",
  );
});
it("allows readers to inspect sections without editing or saving", async () => {
  const access = await getCurrentMerchantStoreAccess("token");
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValueOnce({
    ...access,
    permissions: {
      ...access.permissions,
      resourcePermissions: ["stores.view"],
      permissions: ["stores.view"],
    },
  } as never);
  render(
    <ToastProvider>
      <StorefrontAboutEditor />
    </ToastProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /Values Enabled/ }),
  );
  expect(
    screen
      .getByRole("textbox", { name: "Section heading" })
      .matches(":disabled"),
  ).toBe(true);
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
});
