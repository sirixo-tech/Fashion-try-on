import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  HOMEPAGE_SECTION_ORDER,
  HomepageSection,
  HomepageSections,
  homepageAnnouncement,
  homepageCollections,
  homepageProducts,
} from "./storefront-homepage-sections";
import type { StorefrontContent } from "@/lib/storefront-content";

afterEach(cleanup);

it("keeps one default section order while allowing a theme to render its own sections", () => {
  expect(HOMEPAGE_SECTION_ORDER).toEqual([
    "announcement", "header", "hero", "category", "new-arrivals", "featured-collections",
    "best-sellers", "fabric", "occasion", "story", "trust", "footer",
  ]);

  const { container } = render(<HomepageSections>
    <HomepageSection id="trust"><p>Benefits</p></HomepageSection>
    <HomepageSection id="story"><p>Story image</p></HomepageSection>
    <HomepageSection id="new-arrivals"><p>Products</p></HomepageSection>
    <HomepageSection id="category"><p>Categories</p></HomepageSection>
    <HomepageSection id="story"><p>Story copy</p></HomepageSection>
  </HomepageSections>);

  expect([...container.querySelectorAll("p")].map((item) => item.textContent)).toEqual([
    "Categories", "Products", "Story image", "Story copy", "Benefits",
  ]);
});

it("uses the same saved Store data for every theme", () => {
  const products = [{ id: "a", name: "Silk Saree", imageUrl: null, priceAmountCents: 1000, priceCurrency: "INR" }];
  const draft = {
    themeId: "frontkit" as const,
    featuredProductIds: ["a"], featuredProducts: products, catalogProducts: [],
    heroSettings: { badgeText: "  New pieces available  " },
  };
  const content = {
    collections: [
      { id: "shown", title: "The Edit", slug: "edit", description: "", imageUrl: "", imageStorageKey: "", visible: true, productIds: ["a"] },
      { id: "hidden", title: "Private Edit", slug: "private", description: "", imageUrl: "", imageStorageKey: "", visible: false, productIds: [] },
    ],
  } as StorefrontContent;

  expect(homepageProducts(draft)).toBe(products);
  expect(homepageCollections(content, "frontkit").map((item) => item.title)).toEqual(["The Edit"]);
  expect(homepageAnnouncement(draft)).toBe("New pieces available");
  expect(homepageProducts({ ...draft, featuredProductIds: [], featuredProducts: [], catalogProducts: [] }).length).toBe(4);
  expect(homepageCollections(undefined, "frontkit").length).toBe(2);
  expect(homepageAnnouncement({ heroSettings: { badgeText: "" } })).toBe("Discover the latest collection");
});
