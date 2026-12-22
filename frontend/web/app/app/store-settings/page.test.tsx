import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StoreSettingsPage from "./page";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import { getStore } from "@/lib/stores";
import { getStorefrontHomepageDraft } from "@/lib/storefront-homepage";
import { listStoreProducts } from "@/lib/stores";
import { selfxApi } from "@/lib/api";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "test-token" }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: vi.fn(),
}));
vi.mock("@/lib/storefront-homepage", () => ({
  getStorefrontHomepageDraft: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({
  listStoreProducts: vi.fn(),
  getStore: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));

const permissions = {
  storeId: "store-a",
  membershipId: "membership-a",
  permissions: ["stores.view"],
  resourcePermissions: ["stores.view"],
  platformBypass: false,
  featureKeys: [],
};

beforeEach(() => {
  vi.mocked(selfxApi).mockImplementation(async (url) =>
    url.endsWith("/kiosk-modules")
      ? { selectedModules: ["GARMENTS", "JEWELLERY"], eligibleModules: ["GARMENTS", "JEWELLERY"], maximumSelectable: 2 } as never
      : { catalogCurrency: "INR", platformCurrency: "INR", timezone: "Asia/Kolkata", dateFormat: "DMY", timeFormat: "H12" } as never,
  );
  vi.mocked(getStore).mockResolvedValue({
    id: "store-a",
    name: "Store A",
    contactEmail: null,
    contactPhone: null,
  } as Awaited<ReturnType<typeof getStore>>);
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValue({
    storeId: "store-a",
    storeName: "Store A",
    themeId: "frontkit",
    version: 0,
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
    heroEyebrow: "",
    heroTitle: "Welcome to Store A",
    heroDescription: "",
    heroImageUrl: null,
    bannerTitle: "",
    bannerDescription: "",
    bannerImageUrl: null,
    bannerImageStorageKey: null,
    featuredProductIds: [],
    featuredProducts: [],
    catalogProducts: [],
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
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions,
    impersonation: null,
    hasMultipleStores: false,
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("opens the Store's settings workspace with a separate store view", async () => {
  render(<StoreSettingsPage />);
  expect(
    await screen.findByRole("heading", { name: "General settings" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("navigation", { name: "General settings sections" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "View store" }).getAttribute("href"),
  ).toBe("/app/online-store/view");
  expect(
    await screen.findByRole("textbox", { name: "Store name" }),
  ).toBeTruthy();
  expect(screen.queryByTitle("Storefront theme hero")).toBeNull();
});

it("does not show Store content or the view link without Store view permission", async () => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions: { ...permissions, resourcePermissions: [] },
    impersonation: null,
    hasMultipleStores: false,
  });
  render(<StoreSettingsPage />);
  expect(await screen.findByText("Store access required")).toBeTruthy();
  expect(screen.queryByTitle("Storefront theme hero")).toBeNull();
  expect(screen.queryByRole("link", { name: "View store" })).toBeNull();
});
