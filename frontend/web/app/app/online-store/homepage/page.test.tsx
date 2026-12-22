import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@selfx/ui";
import HomepageEditorPage from "./online-store-settings-client";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import { selfxApi } from "@/lib/api";
import { getStore, listStoreProducts, updateStore } from "@/lib/stores";
import {
  getStorefrontHomepageDraft,
  saveStorefrontHomepageDraft,
  type StorefrontHomepageDraft,
} from "@/lib/storefront-homepage";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));
vi.mock("@/lib/stores", () => ({
  getStore: vi.fn(),
  updateStore: vi.fn(),
  listStoreProducts: vi.fn(),
}));
vi.mock("@/lib/storefront-homepage", () => ({
  getStorefrontHomepageDraft: vi.fn(),
  saveStorefrontHomepageDraft: vi.fn(),
  createStorefrontAssetUploadIntent: vi.fn(),
}));

const homepage: StorefrontHomepageDraft = {
  storeId: "store-a",
  storeName: "Store A",
  themeId: "frontkit",
  version: 1,
  updatedAt: null,
  heroSettings: {
    displayName: "",
    logoUrl: null,
    logoStorageKey: "",
    backgroundColor: "#FFF8F2",
    accentColor: "#FF7119",
    softColor: "#FFE2CF",
    fontPair: "INTER_MANROPE",
    badgeText: "Virtual Try-On for stores & shoppers",
    headlineFirst: "Try the look",
    headlineSecond: "before you decide to buy",
    ctaText: "Get started",
    carouselImageUrls: Array(10).fill(""),
    carouselImageStorageKeys: Array(10).fill(""),
  },
  heroEyebrow: "New season",
  heroTitle: "First look",
  heroDescription: "",
  heroImageUrl: null,
  bannerTitle: "",
  bannerDescription: "",
  bannerImageUrl: null,
  bannerImageStorageKey: null,
  featuredProductIds: [],
  featuredProducts: [],
  catalogProducts: [],
};
const permissions = {
  storeId: "store-a",
  membershipId: "membership-a",
  permissions: ["stores.view", "stores.update"],
  resourcePermissions: ["stores.view", "stores.update"],
  platformBypass: false,
  featureKeys: [],
};

beforeEach(() => {
  vi.mocked(getStore).mockResolvedValue({
    id: "store-a",
    name: "Store A",
    contactEmail: "hello@store.example",
    contactPhone: "123456789",
  } as Awaited<ReturnType<typeof getStore>>);
  vi.mocked(updateStore).mockResolvedValue({
    id: "store-a",
    name: "Maison A",
    contactEmail: "new@store.example",
    contactPhone: "987654321",
  } as Awaited<ReturnType<typeof updateStore>>);
  vi.mocked(selfxApi).mockImplementation(async (url, options) =>
    url.endsWith("/kiosk-modules")
      ? {
          selectedModules: options?.method === "PUT" ? JSON.parse(String(options.body)).selectedModules : ["GARMENTS", "JEWELLERY"],
          eligibleModules: ["GARMENTS", "JEWELLERY", "FUNNY_IMAGES", "LIVE_TRY_ON"],
          maximumSelectable: 2,
        } as never
      : {
          catalogCurrency: "INR",
          platformCurrency: "INR",
          timezone: "Asia/Kolkata",
          dateFormat: "DMY",
          timeFormat: "H12",
        } as never,
  );
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions,
    impersonation: null,
    hasMultipleStores: false,
  });
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValue(homepage);
  vi.mocked(saveStorefrontHomepageDraft).mockResolvedValue({
    ...homepage,
    version: 2,
    bannerTitle: "Second look",
  });
  vi.mocked(listStoreProducts).mockResolvedValue({
    data: [],
    pagination: {
      page: 1,
      pageSize: 50,
      total: 0,
      totalPages: 1,
      hasMore: false,
    },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("saves the selected Store's draft with its expected version", async () => {
  render(<ToastProvider><HomepageEditorPage /></ToastProvider>);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Editorial banner",
      pressed: false,
    }),
  );
  const title = await screen.findByRole("textbox", { name: "Banner title" });
  fireEvent.change(title, { target: { value: "Second look" } });
  const save = screen.getByRole("button", { name: "Save draft" });
  expect(save.className).toContain("fixed bottom-4 right-4");
  expect(save.closest("header")).toBeNull();
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  fireEvent.click(save);
  await waitFor(() =>
    expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({ version: 1, bannerTitle: "Second look" }),
    ),
  );
  expect(
    await screen.findByText("General settings saved"),
  ).toBeTruthy();
  expect(screen.queryByText("General settings saved. Select View store to see the saved changes.")).toBeNull();
});

it("saves the second theme choice with the same Store draft", async () => {
  render(<ToastProvider><HomepageEditorPage /></ToastProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Store theme" }));
  fireEvent.click(screen.getByRole("button", { name: /Theme 2 Maroon heritage/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
    "token",
    "store-a",
    expect.objectContaining({
      heroSettings: expect.objectContaining({ themeId: "vastra" }),
      featuredProductIds: [],
    }),
  ));
  expect(await screen.findByText("Theme saved")).toBeTruthy();
});

it("saves Atelier Studio and its image and palette without replacing other theme artwork", async () => {
  render(<ToastProvider><HomepageEditorPage /></ToastProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Store theme" }));
  fireEvent.click(screen.getByRole("button", { name: /Theme 4 Minimal atelier/ }));
  fireEvent.click(screen.getByRole("button", { name: "Natural studio" }));
  fireEvent.click(screen.getByRole("button", { name: "Hero header" }));
  fireEvent.click(screen.getByText("Campaign images"));
  fireEvent.change(screen.getByLabelText("Hero studio"), { target: { value: "https://images.example/new-studio.webp" } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith("token", "store-a", expect.objectContaining({
    heroSettings: expect.objectContaining({ themeId: "atelier", atelierBackgroundColor: "#FFFAF0", atelierImageUrls: ["https://images.example/new-studio.webp", "", "", ""], carouselImageUrls: Array(10).fill("") }),
  })));
  expect(await screen.findByText("Theme saved")).toBeTruthy();
});

it("saves the third theme with separately edited hero slides", async () => {
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...homepage,
    heroSettings: {
      ...homepage.heroSettings,
      tealSlides: [
        { eyebrow: "Heritage", headline: "First campaign", description: "A collection", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Shop now", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" },
      ],
    },
  });
  render(<ToastProvider><HomepageEditorPage /></ToastProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Store theme" }));
  fireEvent.click(screen.getByRole("button", { name: /Theme 3 Teal & gold heritage/ }));
  fireEvent.click(screen.getByRole("button", { name: "Hero header" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Headline" }), { target: { value: "New festive edit" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Slide 1 image URL" }), { target: { value: "https://images.example/festive.jpg" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Slide 1 mobile image URL" }), { target: { value: "https://images.example/festive-mobile.jpg" } });
  fireEvent.click(screen.getByRole("button", { name: "Add slide" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
    "token", "store-a", expect.objectContaining({
      heroSettings: expect.objectContaining({
        themeId: "vastra-teal",
        tealSlides: [
          expect.objectContaining({ headline: "New festive edit", imageUrl: "https://images.example/festive.jpg", mobileImageUrl: "https://images.example/festive-mobile.jpg" }),
          expect.objectContaining({ headline: "Discover the collection." }),
        ],
      }),
    }),
  ));
  expect(await screen.findByText("Theme saved")).toBeTruthy();
});

it("saves Vastra's editorial artwork in its own image slot", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Store theme" }));
  fireEvent.click(screen.getByRole("button", { name: /Theme 2 Maroon heritage/ }));
  fireEvent.click(screen.getByRole("button", { name: "Editorial banner" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Or use an image URL" }), {
    target: { value: "https://images.example/editorial.jpg" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
    "token",
    "store-a",
    expect.objectContaining({
      bannerImageUrl: null,
      heroSettings: expect.objectContaining({
        vastraImageUrls: ["", "", "", "", "", "", "", "https://images.example/editorial.jpg"],
      }),
    }),
  ));
});

it("shows icons and moves the active marker with the selected settings category", async () => {
  render(<HomepageEditorPage />);
  const nav = await screen.findByRole("navigation", {
    name: "General settings sections",
  });
  expect(within(nav).queryByText("Settings")).toBeNull();
  expect(screen.queryByText("Online Store / Settings")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Settings" })).toBeNull();
  expect(screen.queryByText(/Private draft/)).toBeNull();
  const basics = within(nav).getByRole("button", {
    name: "General settings",
    pressed: true,
  });
  expect(basics.querySelector("svg[aria-hidden='true']")).toBeTruthy();
  expect(basics.classList.contains("bg-primary/10")).toBe(true);
  expect(basics.querySelector("span[aria-hidden='true']")).toBeTruthy();

  fireEvent.click(within(nav).getByRole("button", { name: "Store theme" }));
  const theme = within(nav).getByRole("button", {
    name: "Store theme",
    pressed: true,
  });
  expect(theme.querySelector("svg[aria-hidden='true']")).toBeTruthy();
  expect(theme.classList.contains("bg-primary/10")).toBe(true);
  expect(theme.querySelector("span[aria-hidden='true']")).toBeTruthy();
  expect(basics.getAttribute("aria-pressed")).toBe("false");
  expect(basics.querySelector("span[aria-hidden='true']")).toBeNull();
});

it("keeps homepage product selection in Settings with a link to the catalog", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Homepage products" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Featured products" }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Manage Store catalog" })
      .getAttribute("href"),
  ).toBe("/app/online-store/products/garments");
  expect(
    screen.getByRole("navigation", { name: "General settings sections" }),
  ).toBeTruthy();
});

it("lets Store viewers preview without showing edit controls", async () => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions: { ...permissions, resourcePermissions: ["stores.view"] },
    impersonation: null,
    hasMultipleStores: false,
  });
  render(<HomepageEditorPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Hero header", pressed: false }),
  );
  expect(
    await screen.findByText(/Edit the headline, button, and campaign images/),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Hero details" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "View store" }).getAttribute("href"),
  ).toBe("/app/online-store/view");
});

it("clears the previous Store's draft when the selected Store changes", async () => {
  vi.mocked(getCurrentMerchantStoreAccess)
    .mockResolvedValueOnce({
      store: { id: "store-a", name: "Store A", status: "ACTIVE" },
      permissions,
      impersonation: null,
      hasMultipleStores: true,
    })
    .mockResolvedValue({
      store: { id: "store-b", name: "Store B", status: "ACTIVE" },
      permissions: { ...permissions, storeId: "store-b" },
      impersonation: null,
      hasMultipleStores: true,
    });
  vi.mocked(getStorefrontHomepageDraft)
    .mockResolvedValueOnce(homepage)
    .mockResolvedValue({
      ...homepage,
      storeId: "store-b",
      storeName: "Store B",
      heroTitle: "Store B title",
      heroSettings: { ...homepage.heroSettings, badgeText: "Store B collection" },
    });
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Hero header" }));
  expect(
    (screen.getByRole("textbox", { name: "Badge text" }) as HTMLInputElement)
      .value,
  ).toBe(homepage.heroSettings.badgeText);
  fireEvent(window, new Event("selfx:store-changed"));
  await waitFor(() =>
    expect(getStorefrontHomepageDraft).toHaveBeenCalledWith("token", "store-b"),
  );
  await screen.findByRole("button", { name: "General settings", pressed: true });
  fireEvent.click(await screen.findByRole("button", { name: "Hero header" }));
  await waitFor(() =>
    expect(
      (screen.getByRole("textbox", { name: "Badge text" }) as HTMLInputElement)
        .value,
    ).toBe("Store B collection"),
  );
  expect(screen.queryByText(/Private draft/)).toBeNull();
});

it("opens the matching settings form from the settings menu", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Editorial banner" }),
  );
  const title = screen.getByRole("textbox", { name: "Banner title" });
  fireEvent.change(title, { target: { value: "A new collection" } });
  fireEvent.click(
    screen.getByRole("button", { name: "Homepage products", pressed: false }),
  );
  expect(
    within(
      screen.getByRole("form", { name: "Storefront settings form" }),
    ).getByRole("heading", { name: "Featured products" }),
  ).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Banner title" })).toBeNull();
});

it("opens product fields from the settings menu", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Homepage products" }),
  );
  expect(
    within(
      screen.getByRole("form", { name: "Storefront settings form" }),
    ).getByRole("heading", { name: "Featured products" }),
  ).toBeTruthy();
});

it("brings the selected settings into view on a narrow screen", async () => {
  const width = window.innerWidth;
  const scrollIntoView = Element.prototype.scrollIntoView;
  const scroll = vi.fn();
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 390,
  });
  Element.prototype.scrollIntoView = scroll;
  try {
    render(<HomepageEditorPage />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Hero header",
        pressed: false,
      }),
    );
    expect(scroll).toHaveBeenCalledWith({ block: "start" });
    expect(
      screen.getByText(/Edit the headline, button, and campaign images/),
    ).toBeTruthy();
  } finally {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: width,
    });
    Element.prototype.scrollIntoView = scrollIntoView;
  }
});

it("saves Store-specific hero settings", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Hero header" }));
  fireEvent.change(
    screen.getByRole("textbox", { name: "Headline first line" }),
    {
      target: { value: "New season" },
    },
  );
  fireEvent.click(screen.getByText("Theme images"));
  fireEvent.change(screen.getByLabelText("Hero portrait"), {
    target: { value: "https://example.com/look-one.jpg" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        heroSettings: expect.objectContaining({
          headlineFirst: "New season",
          carouselImageUrls: [
            "https://example.com/look-one.jpg",
            ...Array(9).fill(""),
          ],
        }),
      }),
    ),
  );
});

it("saves the selected storefront palette with this Store's draft", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Store theme", pressed: false }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Forest studio" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() =>
    expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({
        heroSettings: expect.objectContaining({
          juiceBackgroundColor: "#14241F",
          juiceAccentColor: "#F7F5EB",
          juiceSoftColor: "#CDD5C8",
          fontPair: "INTER_MANROPE",
        }),
      }),
    ),
  );
});

it("replaces the first theme choice with Juice while retaining its saved identifier", async () => {
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Store theme" }));
  expect(screen.getByRole("button", { name: /Theme 1 Monochrome editorial/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByRole("button", { name: /Frontkit/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Plum atelier" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(saveStorefrontHomepageDraft).toHaveBeenCalledWith("token", "store-a", expect.objectContaining({
    heroSettings: expect.objectContaining({ juiceBackgroundColor: "#230D29", juiceAccentColor: "#F8F5E9" }),
  })));
});

it("uses the shared Store name and keeps branding out of Online Store settings", async () => {
  render(<HomepageEditorPage />);
  expect(
    (
      (await screen.findByRole("textbox", {
        name: "Store name",
      })) as HTMLInputElement
    ).value,
  ).toBe("Store A");
  expect(screen.queryByRole("button", { name: "Branding & header" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Website name" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Store logo" })).toBeTruthy();
});

it("saves shared Store profile fields through the Store API", async () => {
  render(<HomepageEditorPage />);
  const save = await screen.findByRole("button", { name: "Save changes" });
  expect(save.className).toContain("ml-auto");
  fireEvent.change(await screen.findByRole("textbox", { name: "Store name" }), {
    target: { value: "Maison A" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Contact email" }), {
    target: { value: "new@store.example" },
  });
  fireEvent.click(save);
  await waitFor(() =>
    expect(updateStore).toHaveBeenCalledWith("token", "store-a", {
      name: "Maison A",
      contactEmail: "new@store.example",
      contactPhone: "123456789",
    }),
  );
  expect(
    (screen.getByRole("textbox", { name: "Store name" }) as HTMLInputElement)
      .value,
  ).toBe("Maison A");
  expect(saveStorefrontHomepageDraft).not.toHaveBeenCalled();
});

it("saves kiosk modules with the page's Save changes button", async () => {
  render(<HomepageEditorPage />);
  await screen.findByRole("textbox", { name: "Store name" });
  fireEvent.click(screen.getByLabelText("Jewellery"));
  fireEvent.click(screen.getByLabelText("Live Try-On"));
  expect(screen.queryByRole("button", { name: "Save modules" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(selfxApi).toHaveBeenCalledWith(
    "/api/v1/admin/stores/store-a/kiosk-modules",
    expect.objectContaining({ method: "PUT", body: JSON.stringify({ selectedModules: ["GARMENTS", "LIVE_TRY_ON"] }) }),
  ));
});

it("waits for Save changes before removing the Store logo", async () => {
  vi.mocked(selfxApi).mockImplementation(async (url, options) =>
    url.includes("/admin/branding")
      ? { customLogo: options?.method !== "DELETE", logoUrl: options?.method === "DELETE" ? null : "https://example.com/logo.png" } as never
      : url.endsWith("/kiosk-modules")
        ? { selectedModules: ["GARMENTS", "JEWELLERY"], eligibleModules: ["GARMENTS", "JEWELLERY"], maximumSelectable: 2 } as never
        : { catalogCurrency: "INR", platformCurrency: "INR", timezone: "Asia/Kolkata", dateFormat: "DMY", timeFormat: "H12" } as never,
  );
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove logo" }));
  expect(vi.mocked(selfxApi).mock.calls.some(([url, options]) => url.includes("/admin/branding") && options?.method === "DELETE")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(selfxApi).toHaveBeenCalledWith(
    "/api/v1/admin/branding?storeId=store-a",
    expect.objectContaining({ method: "DELETE" }),
  ));
});

it("saves the Store favicon with the same Save changes button", async () => {
  vi.mocked(selfxApi).mockImplementation(async (url, options) =>
    url.includes("/admin/branding")
      ? { customFavicon: options?.method !== "DELETE", faviconUrl: options?.method === "DELETE" ? null : "https://example.com/favicon.png" } as never
      : url.endsWith("/kiosk-modules")
        ? { selectedModules: ["GARMENTS", "JEWELLERY"], eligibleModules: ["GARMENTS", "JEWELLERY"], maximumSelectable: 2 } as never
        : { catalogCurrency: "INR", platformCurrency: "INR", timezone: "Asia/Kolkata", dateFormat: "DMY", timeFormat: "H12" } as never,
  );
  render(<HomepageEditorPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove favicon" }));
  expect(vi.mocked(selfxApi).mock.calls.some(([url, options]) => url.includes("/branding/favicon") && options?.method === "DELETE")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(selfxApi).toHaveBeenCalledWith(
    "/api/v1/admin/branding/favicon?storeId=store-a",
    expect.objectContaining({ method: "DELETE" }),
  ));
});

it("saves regional preferences through the existing Store regional API", async () => {
  render(<HomepageEditorPage />);
  await screen.findByRole("textbox", { name: "Store name" });
  fireEvent.change(screen.getByLabelText("Time zone"), {
    target: { value: "UTC" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/admin/stores/store-a/regional-settings",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          timezone: "UTC",
          catalogCurrency: "INR",
          dateFormat: "DMY",
          timeFormat: "H12",
        }),
      }),
    ),
  );
  expect(updateStore).not.toHaveBeenCalled();
});

it("clears shared contact details with null values accepted by the Store API", async () => {
  render(<HomepageEditorPage />);
  fireEvent.change(
    await screen.findByRole("textbox", { name: "Contact email" }),
    {
      target: { value: "" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(updateStore).toHaveBeenCalledWith(
      "token",
      "store-a",
      expect.objectContaining({ contactEmail: null }),
    ),
  );
});

