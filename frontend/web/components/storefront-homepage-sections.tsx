import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import type { StorefrontHomepageDraft } from "@/lib/storefront-homepage";
import type { StorefrontCollection, StorefrontContent } from "@/lib/storefront-content";

type ThemeId = StorefrontHomepageDraft["themeId"];

const sampleImages: Record<ThemeId, string[]> = {
  frontkit: ["/storefront/juice/campaign-6.webp", "/storefront/juice/campaign-2.webp", "/storefront/juice/campaign-7.webp", "/storefront/juice/campaign-1.webp"],
  vastra: ["/storefront/vastra/saree.png", "/storefront/vastra/lookbook.png", "/storefront/vastra/menswear.png", "/storefront/vastra/lookbook-menswear.png"],
  "vastra-teal": ["/storefront/vastra-teal/hero-teal.png", "/storefront/vastra/lookbook.png", "/storefront/vastra/menswear.png", "/storefront/vastra-teal/hero-atelier.png"],
  atelier: ["/storefront/atelier/studio-portrait.webp", "/storefront/atelier/hero-studio.webp", "/storefront/atelier/textile-study.webp", "/storefront/atelier/craft-detail.webp"],
  vastraa: ["/storefront/vastraa/07.jpg", "/storefront/vastraa/10.jpg", "/storefront/vastraa/14.jpg", "/storefront/vastraa/15.jpg"],
};
const sampleBestSellerImages: Record<ThemeId, string[]> = {
  frontkit: ["/storefront/juice/campaign-3.webp", "/storefront/juice/campaign-9.webp", "/storefront/juice/campaign-10.webp", "/storefront/juice/campaign-5.webp"],
  vastra: ["/storefront/vastra/lookbook.png", "/storefront/vastra/menswear.png", "/storefront/vastra/saree.png", "/storefront/vastra/lookbook-menswear.png"],
  "vastra-teal": ["/storefront/vastra-teal/hero-atelier.png", "/storefront/vastra-teal/editorial-textile.png", "/storefront/vastra/lookbook.png", "/storefront/vastra/saree.png"],
  atelier: ["/storefront/atelier/craft-detail.webp", "/storefront/atelier/textile-study.webp", "/storefront/atelier/hero-studio.webp", "/storefront/atelier/studio-portrait.webp"],
  vastraa: ["/storefront/vastraa/13.jpg", "/storefront/vastraa/11.jpg", "/storefront/vastraa/17.jpg", "/storefront/vastraa/16.jpg"],
};

export function sampleHomepageProducts(theme: ThemeId) {
  const names = theme === "vastraa"
    ? ["Mustard Embroidered Kurta", "Black Floral Anarkali", "Ethnic Fusion Dress", "Cream Embroidered Kurta"]
    : theme === "atelier"
    ? ["Linen Studio Jacket", "Cotton Shirt", "Soft Silk Edit", "Everyday Dress"]
    : ["Silk Saree", "Cotton Kurta Set", "Linen Shirt", "Festive Dress"];
  return names.map((name, index) => ({
    id: `sample-${index}`,
    name,
    imageUrl: sampleImages[theme][index]!,
    priceAmountCents: [249900, 189900, 129900, 219900][index]!,
    priceCurrency: "INR",
  }));
}

export function sampleHomepageBestSellers(theme: ThemeId) {
  const names = theme === "vastraa"
    ? ["Royal Heritage Saree", "Handwoven Silk Drape", "Mustard Festive Kurta", "Cream Border Kurta"]
    : theme === "atelier"
    ? ["The Tailored Edit", "Linen Essentials", "The Studio Set", "Soft Layers"]
    : ["Heritage Silk Edit", "The Festive Drape", "Woven Classics", "Celebration Pieces"];
  return names.map((name, index) => ({
    id: `sample-best-${index}`,
    name,
    imageUrl: sampleBestSellerImages[theme][index]!,
    priceAmountCents: [279900, 229900, 199900, 249900][index]!,
    priceCurrency: "INR",
  }));
}

export function isSampleCollection(collection: StorefrontCollection) {
  return collection.id.startsWith("sample-");
}

export const HOMEPAGE_SECTION_ORDER = [
  "announcement",
  "header",
  "hero",
  "category",
  "new-arrivals",
  "featured-collections",
  "best-sellers",
  "fabric",
  "occasion",
  "story",
  "trust",
  "footer",
] as const;

export type HomepageSectionId = (typeof HOMEPAGE_SECTION_ORDER)[number];

export function homepageProducts(draft: Pick<StorefrontHomepageDraft, "featuredProductIds" | "featuredProducts" | "catalogProducts" | "themeId">) {
  const products = draft.featuredProductIds.length && draft.featuredProducts.length ? draft.featuredProducts : draft.catalogProducts;
  return products.length ? products : sampleHomepageProducts(draft.themeId);
}

export function homepageCollections(content: StorefrontContent | undefined, theme: ThemeId) {
  if (content?.collections.length) return content.collections.filter((collection) => collection.visible);
  return [
    { id: "sample-heritage", title: "The Heritage Edit", slug: "heritage-edit", description: "Textiles for moments worth remembering.", imageUrl: sampleImages[theme][0]!, imageStorageKey: "", visible: true, productIds: [] },
    { id: "sample-everyday", title: "Everyday Stories", slug: "everyday-stories", description: "Considered pieces for each day.", imageUrl: sampleImages[theme][1]!, imageStorageKey: "", visible: true, productIds: [] },
  ];
}

export function homepageAnnouncement(draft: { heroSettings: Pick<StorefrontHomepageDraft["heroSettings"], "badgeText"> }) {
  return draft.heroSettings.badgeText.trim() || "Discover the latest collection";
}

const contentOrder = HOMEPAGE_SECTION_ORDER.filter(
  (id) => id !== "announcement" && id !== "header" && id !== "hero" && id !== "footer",
);

export function HomepageSection({ children }: { id: HomepageSectionId; children: ReactNode }) {
  return <>{children}</>;
}

export function HomepageSections({ children }: { children: ReactNode }) {
  const sections = Children.toArray(children).filter(
    (child): child is ReactElement<{ id: HomepageSectionId; children: ReactNode }> =>
      isValidElement(child) && child.type === HomepageSection,
  );

  return <>{contentOrder.flatMap((id) => sections
    .filter((section) => section.props.id === id)
    .map((section) => <Fragment key={section.key}>{section.props.children}</Fragment>))}</>;
}
