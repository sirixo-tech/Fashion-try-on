import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@selfx/ui";
import { StorefrontContactEditor } from "./storefront-contact-editor";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import { getStore } from "@/lib/stores";
import {
  getStorefrontContent,
  saveStorefrontContent,
} from "@/lib/storefront-content";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({ getStore: vi.fn() }));
vi.mock("@/lib/storefront-content", async (original) => ({
  ...(await original<typeof import("@/lib/storefront-content")>()),
  getStorefrontContent: vi.fn(),
  saveStorefrontContent: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a" },
    permissions: {
      permissions: ["stores.view", "stores.update"],
      resourcePermissions: ["stores.view", "stores.update"],
      featureKeys: [],
    },
  } as never);
  vi.mocked(getStore).mockResolvedValue({
    id: "store-a",
    contactEmail: "hello@store.example",
    contactPhone: "123456789",
    address: "12 Silk Street",
    city: "Jaipur",
    stateRegion: "Rajasthan",
    postalCode: "302001",
    country: "India",
  } as never);
  vi.mocked(getStorefrontContent).mockResolvedValue({
    version: 3,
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

it("shows shared Store details and saves only page-specific contact content", async () => {
  render(
    <ToastProvider>
      <StorefrontContactEditor />
    </ToastProvider>,
  );
  expect(await screen.findByText("hello@store.example")).toBeTruthy();
  expect(
    screen.getByText("12 Silk Street, Jaipur, Rajasthan, 302001, India"),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Show Contact us on the storefront" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Opening hours" }), {
    target: { value: "Mon–Sat 10–6" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Directions URL" }), {
    target: { value: "https://maps.google.com/?q=store" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(saveStorefrontContent).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        version: 3,
        footer: expect.objectContaining({ about: "Shared footer" }),
        contactPage: expect.objectContaining({
          visible: false,
          openingHours: "Mon–Sat 10–6",
          directionsUrl: "https://maps.google.com/?q=store",
        }),
      }),
    ),
  );
  expect(await screen.findByText("Contact us saved")).toBeTruthy();
});

it("keeps unsaved content when a save fails", async () => {
  vi.mocked(saveStorefrontContent).mockRejectedValueOnce(
    new Error("Content changed in another window."),
  );
  render(
    <ToastProvider>
      <StorefrontContactEditor />
    </ToastProvider>,
  );
  fireEvent.change(
    await screen.findByRole("textbox", { name: "Short introduction" }),
    { target: { value: "Talk to our team." } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    expect.stringContaining("Content changed"),
  );
  expect(
    screen.getByRole("textbox", { name: "Short introduction" }),
  ).toHaveProperty("value", "Talk to our team.");
});
