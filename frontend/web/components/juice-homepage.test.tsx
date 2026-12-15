import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { StorefrontHomepageDraft } from "@/lib/storefront-homepage";
import type { StorefrontContent } from "@/lib/storefront-content";
import { JuiceHomepage } from "./juice-homepage";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

afterEach(cleanup);

it("shows products before browse sections and filters and sorts the Store catalog", () => {
  const draft = {
    storeId: "store-a",
    storeName: "Textile Store",
    themeId: "frontkit",
    version: 1,
    updatedAt: null,
    heroSettings: {
      displayName: "",
      logoUrl: null,
      logoStorageKey: "",
      backgroundColor: "#230D29",
      accentColor: "#F8F5E9",
      softColor: "#D2C9CE",
      fontPair: "INTER_MANROPE",
      badgeText: "The edit",
      headlineFirst: "Woven with heritage",
      headlineSecond: "Designed for today",
      ctaText: "Shop now",
      carouselImageUrls: Array(10).fill(""),
      carouselImageStorageKeys: Array(10).fill(""),
    },
    heroEyebrow: "The new edit",
    heroTitle: "Woven with care",
    heroDescription: "A story in every thread.",
    heroImageUrl: null,
    bannerTitle: "Our story",
    bannerDescription: "Made for the moments that matter.",
    bannerImageUrl: null,
    bannerImageStorageKey: null,
    featuredProductIds: [],
    featuredProducts: [],
    catalogProducts: [
      { id: "saree", name: "Teal Silk Saree", imageUrl: null, priceAmountCents: 24900, priceCurrency: "INR" },
      { id: "dress", name: "Emerald Dress", imageUrl: null, priceAmountCents: 18900, priceCurrency: "INR" },
      { id: "shirt", name: "Linen Shirt", imageUrl: null, priceAmountCents: 12900, priceCurrency: "INR" },
    ],
  } satisfies StorefrontHomepageDraft;
  const content = {
    version: 1,
    collections: [{ id: "edit", title: "The Edit", slug: "the-edit", description: "", imageUrl: "", imageStorageKey: "", visible: true, productIds: ["saree"] }],
    menus: [],
    headerMenuId: "",
    footerMenuId: "",
    footer: { enabled: false, about: "", copyright: "", showEmail: false, showPhone: false, socialLinks: [] },
    products: [],
  } satisfies StorefrontContent;

  render(<JuiceHomepage draft={draft} content={content} />);
  const headings = [...document.querySelectorAll("main h2")].map((heading) => heading.textContent);
  expect(headings).toEqual(["Shop by category", "New arrivals", "Shop by collection", "Best sellers", "Shop by fabric & color", "Shop by occasion", "Our story", "The Store experience"]);
  expect(screen.getByRole("link", { name: /The Edit/ }).getAttribute("href")).toBe("/app/online-store/view?collection=the-edit");

  fireEvent.click(screen.getByRole("button", { name: "Dresses" }));
  expect(screen.getByRole("heading", { name: "Emerald Dress" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Teal Silk Saree" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "All pieces" }));
  fireEvent.change(screen.getByLabelText("Sort by"), { target: { value: "price-asc" } });
  expect([...document.querySelectorAll('#storefront-products article[class*="product-card"] h3')].map((heading) => heading.textContent))
    .toEqual(["Linen Shirt", "Emerald Dress", "Teal Silk Saree"]);
});
