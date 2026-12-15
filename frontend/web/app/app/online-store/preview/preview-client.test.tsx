import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HomepagePreviewClient } from "./preview-client";
import { getCurrentMerchantStoreAccess } from "@/lib/current-store";
import { getStorefrontHomepageDraft, type StorefrontHomepageDraft } from "@/lib/storefront-homepage";
import { getStore } from "@/lib/stores";
import { getStorefrontContent, defaultStorefrontAboutPage, defaultStorefrontContactPage } from "@/lib/storefront-content";

const locationQuery = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(locationQuery.value) }));
vi.mock("@/lib/storefront-content", async (original) => ({ ...await original<typeof import("@/lib/storefront-content")>(), getStorefrontContent: vi.fn() }));

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: vi.fn(),
}));
vi.mock("@/lib/storefront-homepage", () => ({
  getStorefrontHomepageDraft: vi.fn(),
}));
vi.mock("@/lib/stores", () => ({ getStore: vi.fn() }));

beforeEach(() => {
  locationQuery.value = "";
  vi.mocked(getStorefrontContent).mockResolvedValue({ version: 0, collections: [], menus: [], headerMenuId: "", footerMenuId: "", footer: { enabled: true, about: "", copyright: "", showEmail: true, showPhone: true, socialLinks: [] }, products: [] });
  vi.mocked(getStore).mockResolvedValue({
    id: "store-a",
    name: "Store A",
    contactEmail: "hello@store.example",
    contactPhone: "123456789",
  } as Awaited<ReturnType<typeof getStore>>);
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions: {
      storeId: "store-a",
      membershipId: "membership-a",
      permissions: ["stores.view"],
      resourcePermissions: ["stores.view"],
      platformBypass: false,
      featureKeys: [],
    },
    impersonation: null,
    hasMultipleStores: false,
  });
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValue({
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
    heroTitle: "Saved homepage",
    heroDescription: "From the Store draft",
    heroImageUrl: null,
    bannerTitle: "",
    bannerDescription: "",
    bannerImageUrl: null,
    bannerImageStorageKey: null,
    featuredProductIds: ["product-a"],
    catalogProducts: [],
    featuredProducts: [
      {
        id: "product-a",
        name: "Cotton coat",
        imageUrl: null,
        priceAmountCents: 12500,
        priceCurrency: "INR",
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each(["frontkit", "vastra", "vastra-teal", "atelier"] as const)("shows every default homepage section in %s without Store products or collections", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId, featuredProductIds: [], featuredProducts: [], catalogProducts: [], heroSettings: { ...saved.heroSettings, badgeText: "" } });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { name: /new arrivals|new & notable/i })).toBeTruthy();
  const headings = [...document.querySelectorAll("main h2")].map((heading) => heading.textContent?.toLowerCase() || "");
  for (const name of ["category", "best sellers", "fabric", "occasion", "collection"]) {
    expect(headings.some((heading) => heading.includes(name)), `${themeId} is missing ${name}`).toBe(true);
  }
  expect(screen.getByText("Discover the latest collection")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next hero slide" })).toBeTruthy();
  expect(screen.getAllByRole("heading", { name: themeId === "atelier" ? "Soft Silk Edit" : "Silk Saree" }).length).toBeGreaterThan(0);
  expect(document.querySelector("footer")).toBeTruthy();
  expect(screen.getByLabelText("Email address")).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Subscribe" })).toHaveProperty("disabled", true);
});

it.each(["frontkit", "vastra", "vastra-teal", "atelier"] as const)("renders the About Us page with shared menus and styling in %s", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  const shared = await getStorefrontContent("token", "store-a");
  const about = defaultStorefrontAboutPage();
  about.title = "Our textile story"; about.introduction = "Made with intention."; about.seoTitle = "Meet our makers"; about.seoDescription = "The story behind our Store.";
  about.sections[0]!.body = "A family tradition, woven into every piece.";
  about.sections[2]!.cards = [{ title: "Thoughtful materials", body: "We select fabrics with care." }];
  about.sections[4]!.buttons = [{ label: "Contact the Store", type: "contact", target: "" }];
  locationQuery.value = "page=about-us";
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId });
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, version: 3, aboutPage: about, headerMenuId: "main", menus: [{ id: "main", title: "Explore", items: [{ id: "about", parentId: "", label: "Our story", type: "page", target: "about" }] }] });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "Our textile story" })).toBeTruthy();
  expect(screen.getByText("A family tradition, woven into every piece.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Thoughtful materials" })).toBeTruthy();
  const expectedImage = {
    frontkit: "/storefront/juice/campaign-8.webp",
    vastra: "/storefront/vastra/weave.png",
    "vastra-teal": "/storefront/vastra-teal/editorial-textile.png",
    atelier: "/storefront/atelier/craft-detail.webp",
  }[themeId];
  expect(document.querySelector(`img[src="${expectedImage}"]`)).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Meet the founder" })).toBeNull();
  expect(screen.getByRole("link", { name: /Contact the Store/ })).toHaveProperty("href", "mailto:hello@store.example");
  await waitFor(() => expect(document.title).toBe("Meet our makers"));
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe("The story behind our Store.");
});

it("blocks direct access to a hidden About Us page", async () => {
  locationQuery.value = "page=about-us";
  const shared = await getStorefrontContent("token", "store-a");
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, aboutPage: { ...defaultStorefrontAboutPage(), visible: false } });
  render(<HomepagePreviewClient />);
  expect(await screen.findByText("Page unavailable")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "About us" })).toBeNull();
});

it("links an About contact button to the enabled Contact page", async () => {
  const shared = await getStorefrontContent("token", "store-a");
  const about = defaultStorefrontAboutPage();
  about.visible = true;
  about.sections[4]!.buttons = [{ label: "Get in touch", type: "contact", target: "" }];
  const contact = { ...defaultStorefrontContactPage(), visible: true, slug: "reach-us" };
  locationQuery.value = "page=about-us";
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, aboutPage: about, contactPage: contact });
  render(<HomepagePreviewClient />);
  expect((await screen.findByRole("link", { name: /Get in touch/ })).getAttribute("href")).toBe("/app/online-store/view?page=reach-us");
});

it.each(["frontkit", "vastra", "vastra-teal", "atelier"] as const)("renders shared Store contact details in %s", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  const shared = await getStorefrontContent("token", "store-a");
  const contact = { ...defaultStorefrontContactPage(), introduction: "We would love to hear from you.", openingHours: "Mon–Sat 10–6", directionsUrl: "https://maps.google.com/?q=store", whatsappNumber: "+919876543210" };
  locationQuery.value = "page=contact-us";
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId });
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, contactPage: contact, headerMenuId: "main", menus: [{ id: "main", title: "Main", items: [{ id: "contact", parentId: "", label: "Contact", type: "page", target: "contact" }] }] });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "Contact us" })).toBeTruthy();
  expect(screen.getByText("We would love to hear from you.")).toBeTruthy();
  expect(screen.getAllByRole("link", { name: /hello@store.example/ }).some((link) => link.getAttribute("href") === "mailto:hello@store.example")).toBe(true);
  expect(screen.getByRole("link", { name: /Chat on WhatsApp/ })).toHaveProperty("href", "https://wa.me/919876543210");
  expect(screen.getAllByRole("link", { name: "Contact" }).some((link) => link.getAttribute("href") === "/app/online-store/view?page=contact-us")).toBe(true);
  expect(document.title).toBe("Contact this Store");
});

it("blocks a hidden Contact page", async () => {
  locationQuery.value = "page=contact-us";
  const shared = await getStorefrontContent("token", "store-a");
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, contactPage: { ...defaultStorefrontContactPage(), visible: false } });
  render(<HomepagePreviewClient />);
  expect(await screen.findByText("Page unavailable")).toBeTruthy();
});

it("shows complete sample Contact details without clickable dummy destinations", async () => {
  locationQuery.value = "page=contact-us";
  const shared = await getStorefrontContent("token", "store-a");
  vi.mocked(getStore).mockResolvedValueOnce({ id: "store-a", name: "Store A" } as Awaited<ReturnType<typeof getStore>>);
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, contactPage: { ...defaultStorefrontContactPage(), visible: true } });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "Contact us" })).toBeTruthy();
  expect(screen.getByText("hello@example.test")).toBeTruthy();
  expect(screen.getByText("+91 00000 00000")).toBeTruthy();
  expect(screen.getByText(/123 Sample Street/)).toBeTruthy();
  expect(screen.getByRole("button", { name: /WhatsApp support · Sample number/ })).toHaveProperty("disabled", true);
  expect(screen.queryByRole("link", { name: /hello@example.test/ })).toBeNull();
  expect(document.querySelector('a[href*="example.test"]')).toBeNull();
  expect(document.querySelector('a[href*="wa.me/910000000000"]')).toBeNull();
});

it.each(["frontkit", "vastra", "vastra-teal", "atelier"] as const)("uses shared collections, nested menus and footer in %s", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId });
  locationQuery.value = "collection=silk-edit";
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({
    version: 1, collections: [{ id: "collection-1", title: "Silk edit", slug: "silk-edit", description: "Woven by hand.", imageUrl: "", imageStorageKey: "", visible: true, productIds: ["a"] }],
    menus: [{ id: "menu-1", title: "Explore", items: [{ id: "root", parentId: "", label: "Shop", type: "collections", target: "" }, { id: "child", parentId: "root", label: "Silk collection", type: "collection", target: "collection-1" }] }],
    headerMenuId: "menu-1", footerMenuId: "menu-1",
    footer: { enabled: true, about: "Shared Store story.", copyright: "Store copyright", showEmail: true, showPhone: false, socialLinks: [{ label: "Instagram", url: "https://instagram.com/store" }] },
    products: [{ id: "a", name: "Silk saree", imageUrl: null, priceAmountCents: 25000, priceCurrency: "INR" }],
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: "Silk edit" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Silk saree" })).toBeTruthy();
  expect(screen.getByText("Shared Store story.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "123456789" })).toBeNull();
  expect(screen.getByRole("link", { name: "Instagram ↗" })).toHaveProperty("href", "https://instagram.com/store");
  const navigation = screen.getByRole("navigation", { name: "Primary Store navigation" });
  const summary = navigation.querySelector("summary")!;
  fireEvent.click(summary);
  expect(navigation.querySelector('a[href="/app/online-store/view?collection=silk-edit"]')).toBeTruthy();
  expect(screen.queryByText("A considered collection for every occasion")).toBeNull();
});

it.each(["frontkit", "vastra", "vastra-teal", "atelier"] as const)("uses shared header and footer on an unsaved Store in %s", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("navigation", { name: "Primary Store navigation" })).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Footer navigation" })).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Collections" }).length).toBeGreaterThan(0);
});

it("does not display a hidden collection through a direct URL", async () => {
  locationQuery.value = "collection=private-edit";
  const shared = await getStorefrontContent("token", "store-a");
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, collections: [{ id: "hidden", title: "Private edit", slug: "private-edit", description: "", imageUrl: "", imageStorageKey: "", visible: false, productIds: [] }] });
  render(<HomepagePreviewClient />);
  expect(await screen.findByText("Collection or product unavailable")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Private edit" })).toBeNull();
});

it.each(["frontkit", "atelier"] as const)("keeps product Search when a custom header menu is assigned in %s", async (themeId) => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  const shared = await getStorefrontContent("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({ ...saved, themeId });
  vi.mocked(getStorefrontContent).mockResolvedValueOnce({ ...shared, version: 1, headerMenuId: "main", menus: [{ id: "main", title: "Main", items: [{ id: "home", parentId: "", label: "Home", type: "home", target: "" }] }] });
  render(<HomepagePreviewClient />);
  fireEvent.click(await screen.findByRole("button", { name: "Search" }));
  expect(screen.getByRole("searchbox")).toBeTruthy();
});

it("renders the selected Store's saved homepage draft", async () => {
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: /Try the look/ })).toBeTruthy();
  expect(document.querySelector('iframe')).toBeNull();
  expect(document.querySelector('img[src="/storefront/juice/campaign-0.webp"]')).toBeTruthy();
  expect(getStorefrontHomepageDraft).toHaveBeenCalledWith("token", "store-a");
  expect(screen.getByRole("heading", { name: "Cotton coat" })).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "hello@store.example" }),
  ).toBeTruthy();
  expect(screen.queryByText("Private homepage preview")).toBeNull();
  expect(
    screen.queryByRole("link", { name: /Back to Online Store settings/ }),
  ).toBeNull();
});

it("renders the fourth theme with Store products, image overrides and category search", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved, themeId: "atelier",
    heroSettings: { ...saved.heroSettings, themeId: "atelier", atelierImageUrls: ["https://images.example/atelier.webp", "", "", ""], atelierBackgroundColor: "#FFFAF0" },
    featuredProducts: [
      { id: "a", name: "Silk saree", imageUrl: "https://images.example/saree.webp", priceAmountCents: 25000, priceCurrency: "INR" },
      { id: "b", name: "Linen shirt", imageUrl: "https://images.example/shirt.webp", priceAmountCents: 12000, priceCurrency: "INR" },
    ],
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { level: 1, name: /Try the look/ })).toBeTruthy();
  expect(document.querySelector('img[src="https://images.example/atelier.webp"]')).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Silk saree" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Linen shirt" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sarees" }));
  expect(screen.queryByRole("heading", { name: "Linen shirt" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "All pieces" }));
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Search Store products" }), { target: { value: "linen" } });
  expect(screen.queryByRole("heading", { name: "Silk saree" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Linen shirt" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "hello@store.example" })).toBeTruthy();
  expect(screen.queryByText("Watercolor Paper")).toBeNull();
  expect(screen.queryByRole("button", { name: "Open chat" })).toBeNull();
});

it("uses the shared loading screen until the Store theme is ready", async () => {
  let resolveDraft!: (draft: StorefrontHomepageDraft) => void;
  vi.mocked(getStorefrontHomepageDraft).mockReturnValueOnce(new Promise((resolve) => {
    resolveDraft = resolve;
  }));
  render(<HomepagePreviewClient />);
  expect(await screen.findByText("Opening your Store…")).toBeTruthy();
  expect(screen.queryByText("Loading store")).toBeNull();
  expect(screen.queryByRole("link", { name: /Back to Online Store settings/ })).toBeNull();
  resolveDraft(await getStorefrontHomepageDraft("token", "store-a"));
  expect(await screen.findByRole("heading", { level: 1, name: /Try the look/ })).toBeTruthy();
});

it("renders the second theme from the saved Store selection", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    themeId: "vastra",
    heroSettings: { ...saved.heroSettings, themeId: "vastra" },
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { name: /Try the look/ })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Cotton coat" })).toBeTruthy();
  expect(screen.queryByTitle("Storefront theme hero")).toBeNull();
});

it("changes the third theme's hero slide and keeps Store products", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    themeId: "vastra-teal",
    bannerImageUrl: "https://images.example/editorial.jpg",
    heroSettings: {
      ...saved.heroSettings,
      themeId: "vastra-teal",
      tealSlides: [
        { eyebrow: "First edit", headline: "First campaign", description: "First description", imageUrl: "", imageStorageKey: "", mobileImageUrl: "https://images.example/mobile.jpg", mobileImageStorageKey: "", primaryLabel: "See products", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" },
        { eyebrow: "Second edit", headline: "Second campaign", description: "Second description", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Read story", primaryTarget: "story", secondaryLabel: "", secondaryTarget: "products" },
      ],
    },
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("heading", { name: "First campaign" })).toBeTruthy();
  expect(document.querySelector('img[src="https://images.example/mobile.jpg"]')).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pause hero slides" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Next hero slide" }));
  expect(screen.getByRole("heading", { name: "Second campaign" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Play hero slides" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Read story" }).getAttribute("href")).toBe("#story");
  expect(screen.getByRole("heading", { name: "Cotton coat" })).toBeTruthy();
  expect(document.querySelector('img[src="https://images.example/editorial.jpg"]')).toBeTruthy();
});

it("filters Vastra category links to products in this Store", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    themeId: "vastra",
    heroSettings: { ...saved.heroSettings, themeId: "vastra" },
    featuredProductIds: ["saree", "dress"],
    featuredProducts: [
      { id: "saree", name: "Silk saree", imageUrl: null, priceAmountCents: 15000, priceCurrency: "INR" },
      { id: "dress", name: "Cotton dress", imageUrl: null, priceAmountCents: 9000, priceCurrency: "INR" },
    ],
  });
  render(<HomepagePreviewClient />);
  fireEvent.click(await screen.findByRole("link", { name: "Sarees" }));
  expect(screen.getByRole("heading", { name: "Silk saree" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Cotton dress" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Show all/ }));
  expect(screen.getByRole("heading", { name: "Cotton dress" })).toBeTruthy();
});

it("shows the website display name in the saved preview", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    heroSettings: {
      ...saved.heroSettings,
      displayName: "Maison A",
    },
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByRole("link", { name: "Maison A" })).toBeTruthy();
});

it("applies the saved palette and font pairing across the storefront", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    heroSettings: {
      ...saved.heroSettings,
      juiceBackgroundColor: "#14241F",
      juiceAccentColor: "#F7F5EB",
      juiceSoftColor: "#CDD5C8",
      juiceFontPair: "MANROPE_INTER",
    },
  });
  render(<HomepagePreviewClient />);
  await screen.findByRole("heading", { level: 1, name: /Try the look/ });
  const theme = document.querySelector<HTMLElement>(
    '[style*="--ground"]',
  );
  expect(theme?.style.getPropertyValue("--ground")).toBe("#14241F");
  expect(theme?.style.getPropertyValue("--ink")).toBe("#F7F5EB");
  expect(theme?.style.getPropertyValue("--wordmark")).toBe("#CDD5C8");
  expect(theme?.style.getPropertyValue("--font-mono")).toContain(
    "Manrope",
  );
});

it("uses the Juice design with real Store products and working search", async () => {
  const saved = await getStorefrontHomepageDraft("token", "store-a");
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...saved,
    bannerTitle: "Our latest edit",
    bannerDescription: "A Store-specific collection.",
    bannerImageUrl: "https://images.example/store-editorial.webp",
    heroSettings: {
      ...saved.heroSettings,
      logoUrl: "https://images.example/store-logo.webp",
      carouselImageUrls: ["https://images.example/store-campaign.webp", ...Array(9).fill("")],
    },
  });
  render(<HomepagePreviewClient />);
  await screen.findByRole("heading", { name: "Cotton coat" });
  expect(document.querySelector('img[src="https://images.example/store-campaign.webp"]')).toBeTruthy();
  expect(document.querySelector('img[src="https://images.example/store-editorial.webp"]')).toBeTruthy();
  expect(screen.getByRole("img", { name: "Store A" }).getAttribute("src")).toBe("https://images.example/store-logo.webp");
  expect(screen.getByRole("heading", { name: "Our latest edit" })).toBeTruthy();
  expect(screen.queryByText("13, BETHELEN ROAD")).toBeNull();
  expect(screen.getByRole("button", { name: "Subscribe" })).toHaveProperty("disabled", true);
  expect(screen.queryByRole("link", { name: /BAG/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Search Store products" }), { target: { value: "saree" } });
  expect(screen.queryByRole("heading", { name: "Cotton coat" })).toBeNull();
  expect(screen.getByText("No products match your search.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole("heading", { name: "Cotton coat" })).toBeTruthy();
});

it("shows active Store catalog products when none are featured", async () => {
  vi.mocked(getStorefrontHomepageDraft).mockResolvedValueOnce({
    ...(await getStorefrontHomepageDraft("token", "store-a")),
    featuredProductIds: [],
    featuredProducts: [],
    catalogProducts: [
      {
        id: "product-b",
        name: "Linen shirt",
        imageUrl: null,
        priceAmountCents: 3900,
        priceCurrency: "INR",
      },
    ],
  });
  render(<HomepagePreviewClient />);
  expect(
    await screen.findByRole("heading", { name: "Linen shirt" }),
  ).toBeTruthy();
  expect(screen.getByRole("heading", { name: "New arrivals" })).toBeTruthy();
});

it("does not request the draft without Store view permission", async () => {
  vi.mocked(getCurrentMerchantStoreAccess).mockResolvedValue({
    store: { id: "store-a", name: "Store A", status: "ACTIVE" },
    permissions: null,
    impersonation: null,
    hasMultipleStores: false,
  });
  render(<HomepagePreviewClient />);
  expect(await screen.findByText("Store unavailable")).toBeTruthy();
  expect(getStorefrontHomepageDraft).not.toHaveBeenCalled();
});
