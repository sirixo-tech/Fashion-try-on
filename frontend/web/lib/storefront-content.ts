import { selfxApi } from "./api";
import type { HomepageFeaturedProduct } from "./storefront-homepage";

export type StorefrontCollection = {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrl: string;
  imageStorageKey: string;
  visible: boolean;
  productIds: string[];
};
export type StorefrontMenuItem = {
  id: string;
  parentId: string;
  label: string;
  type: "home" | "collections" | "collection" | "product" | "external" | "page";
  target: string;
};
export type StorefrontMenu = {
  id: string;
  title: string;
  items: StorefrontMenuItem[];
};
export type StorefrontContent = {
  aboutPage?: StorefrontAboutPage;
  contactPage?: StorefrontContactPage;
  version: number;
  collections: StorefrontCollection[];
  menus: StorefrontMenu[];
  headerMenuId: string;
  footerMenuId: string;
  footer: {
    enabled: boolean;
    about: string;
    copyright: string;
    showEmail: boolean;
    showPhone: boolean;
    socialLinks: { label: string; url: string }[];
  };
  products: HomepageFeaturedProduct[];
};
export type StorefrontContentInput = Omit<StorefrontContent, "products">;
export const storefrontHome = "/app/online-store/view";
export type StorefrontAboutSection = {
  id: "story" | "craftsmanship" | "values" | "founder" | "cta";
  visible: boolean;
  heading: string;
  body: string;
  imageUrl: string;
  imageStorageKey: string;
  personName: string;
  personRole: string;
  cards: { title: string; body: string }[];
  buttons: {
    label: string;
    type: "collections" | "collection" | "contact";
    target: string;
  }[];
};
export type StorefrontAboutPage = {
  visible: boolean;
  title: string;
  slug: string;
  introduction: string;
  imageUrl: string;
  imageStorageKey: string;
  seoTitle: string;
  seoDescription: string;
  sections: StorefrontAboutSection[];
};
export type StorefrontContactPage = {
  visible: boolean;
  title: string;
  slug: string;
  introduction: string;
  openingHours: string;
  directionsUrl: string;
  whatsappNumber: string;
  seoTitle: string;
  seoDescription: string;
};
export function defaultStorefrontContactPage(): StorefrontContactPage {
  return {
    visible: true,
    title: "Contact us",
    slug: "contact-us",
    introduction:
      "Questions about a piece, an order or a visit? We would love to hear from you. Find the best way to reach the Store below.",
    openingHours: "Monday to Saturday · 10:00 AM–7:00 PM (sample hours)",
    directionsUrl: "https://example.test/store-directions",
    whatsappNumber: "+910000000000",
    seoTitle: "Contact this Store",
    seoDescription:
      "Find contact details, opening hours, directions, and support for this Store.",
  };
}
export function defaultStorefrontAboutPage(): StorefrontAboutPage {
  const sections: StorefrontAboutSection[] = [
    {
      id: "story",
      heading: "Our story",
      body: "Our edit begins with a simple idea: pieces should feel as considered as the moments they become part of. We bring together fabric, form and detail in a collection made to be explored and enjoyed.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
    },
    {
      id: "craftsmanship",
      heading: "Made with care",
      body: "From the first choice of fabric to the finishing touch, each detail deserves attention. Explore textures, colours and silhouettes chosen to make the collection feel personal.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
    },
    {
      id: "values",
      heading: "What matters to us",
      body: "The ideas that shape the collection and the experience around it.",
      imageUrl: "",
      imageStorageKey: "",
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
      cards: [
        {
          title: "Thoughtful quality",
          body: "Materials and finishing details chosen with care.",
        },
        {
          title: "Everyday ease",
          body: "Styles that move naturally through different moments.",
        },
        {
          title: "Personal service",
          body: "A welcoming experience from discovery to delivery.",
        },
      ],
    },
    {
      id: "founder",
      heading: "The people behind the Store",
      body: "Every collection has a point of view. This is the place to introduce the people who select the pieces, care for the details and help customers discover what feels right.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "Sample Store Team",
      personRole: "Design and customer care",
      buttons: [],
      visible: true,
    },
    {
      id: "cta",
      heading: "Explore the collection",
      body: "Find pieces selected for every occasion and discover what is new in the Store.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      visible: true,
      buttons: [{ label: "Shop collections", type: "collections", target: "" }],
    },
  ];
  return {
    visible: true,
    title: "About us",
    slug: "about-us",
    introduction:
      "A considered edit of fabric, form and everyday stories. Meet the people and ideas behind the collection.",
    imageUrl: "",
    imageStorageKey: "",
    seoTitle: "About this Store",
    seoDescription:
      "Meet the people and discover the story behind this Store's collection.",
    sections,
  };
}
export function aboutPageHref(page: StorefrontAboutPage) {
  return `${storefrontHome}?page=${encodeURIComponent(page.slug)}`;
}
export function contactPageHref(page: StorefrontContactPage) {
  return `${storefrontHome}?page=${encodeURIComponent(page.slug)}`;
}
export function collectionHref(collection: StorefrontCollection) {
  return `${storefrontHome}?collection=${encodeURIComponent(collection.slug)}`;
}
export function categoryHref(categorySlug: string) {
  return `${storefrontHome}?category=${encodeURIComponent(categorySlug)}`;
}
export function productHref(productId: string) {
  return `${storefrontHome}?product=${encodeURIComponent(productId)}`;
}
export function menuItemHref(
  item: StorefrontMenuItem,
  content: StorefrontContent,
) {
  if (item.type === "home") return storefrontHome;
  if (item.type === "collections") return `${storefrontHome}?collections=all`;
  if (item.type === "collection") {
    const collection = content.collections.find(
      (entry) => entry.id === item.target && entry.visible,
    );
    return collection ? collectionHref(collection) : null;
  }
  if (item.type === "product")
    return content.products.some((product) => product.id === item.target)
      ? productHref(item.target)
      : null;
  if (item.type === "page") {
    if (item.target === "about" && content.aboutPage?.visible)
      return aboutPageHref(content.aboutPage);
    if (item.target === "contact" && content.contactPage?.visible)
      return contactPageHref(content.contactPage);
    return null;
  }
  try {
    const url = new URL(item.target);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function getStorefrontContent(accessToken: string, storeId: string) {
  return selfxApi<StorefrontContent>(
    `/api/v1/admin/stores/${storeId}/storefront/content`,
    { accessToken, cache: "no-store" },
  );
}
export function saveStorefrontContent(
  accessToken: string,
  storeId: string,
  input: StorefrontContentInput,
) {
  return selfxApi<StorefrontContent>(
    `/api/v1/admin/stores/${storeId}/storefront/content`,
    { accessToken, method: "PUT", body: JSON.stringify(input) },
  );
}
