import { selfxApi } from "./api";

export type HomepageFeaturedProduct = {
  id: string;
  name: string;
  imageUrl: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  description?: string | null;
  vtoEnabled?: boolean;
  productUrl?: string | null;
  categoryName?: string;
  categorySlug?: string;
  sizes?: string[];
  colors?: string[];
  inStock?: boolean | null;
  variants?: { size: string | null; color: string | null; stockQuantity: number; priceOverrideAmountCents: number | null }[];
  colorImages?: { color: string; url: string | null }[];
  createdAt?: string;
};

export type StorefrontHeroSlide = {
  eyebrow: string;
  headline: string;
  description: string;
  imageUrl: string;
  imageStorageKey: string;
  mobileImageUrl: string;
  mobileImageStorageKey: string;
  primaryLabel: string;
  primaryTarget: "products" | "categories" | "fabrics" | "story";
  secondaryLabel: string;
  secondaryTarget: "products" | "categories" | "fabrics" | "story";
};

export type FrontkitHeroSettings = {
  atelierBackgroundColor?: string;
  atelierAccentColor?: string;
  atelierSoftColor?: string;
  atelierFontPair?: "LATO_COURIER" | "MANROPE_INTER";
  atelierImageUrls?: string[];
  atelierImageStorageKeys?: string[];
  vastraaBackgroundColor?: string;
  vastraaAccentColor?: string;
  vastraaSoftColor?: string;
  vastraaImageUrls?: string[];
  vastraaImageStorageKeys?: string[];
  juiceBackgroundColor?: string;
  juiceAccentColor?: string;
  juiceSoftColor?: string;
  juiceFontPair?: "INSTRUMENT_ROBOTO" | "INTER_MANROPE" | "FIGTREE_MANROPE" | "MANROPE_INTER";
  themeId?: "frontkit" | "vastra" | "vastra-teal" | "atelier" | "vastraa";
  tealSlides?: StorefrontHeroSlide[];
  tealBackgroundColor?: string;
  tealAccentColor?: string;
  tealSoftColor?: string;
  vastraBackgroundColor?: string;
  vastraAccentColor?: string;
  vastraSoftColor?: string;
  vastraImageUrls?: string[];
  vastraImageStorageKeys?: string[];
  displayName: string;
  logoUrl: string | null;
  logoStorageKey: string;
  backgroundColor: string;
  accentColor: string;
  softColor: string;
  fontPair: "INTER_MANROPE" | "FIGTREE_MANROPE" | "MANROPE_INTER";
  badgeText: string;
  headlineFirst: string;
  headlineSecond: string;
  ctaText: string;
  carouselImageUrls: string[];
  carouselImageStorageKeys: string[];
};

export type StorefrontHomepageDraft = {
  storeId: string;
  storeName: string;
  storeBrandingLogoUrl?: string | null;
  themeId: "frontkit" | "vastra" | "vastra-teal" | "atelier" | "vastraa";
  version: number;
  updatedAt: string | null;
  heroSettings: FrontkitHeroSettings;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  heroImageUrl: string | null;
  bannerTitle: string;
  bannerDescription: string;
  bannerImageUrl: string | null;
  bannerImageStorageKey: string | null;
  featuredProductIds: string[];
  catalogProducts: HomepageFeaturedProduct[];
  featuredProducts: HomepageFeaturedProduct[];
};

export type HomepageDraftInput = Pick<
  StorefrontHomepageDraft,
  | "version"
  | "heroSettings"
  | "heroEyebrow"
  | "heroTitle"
  | "heroDescription"
  | "heroImageUrl"
  | "bannerTitle"
  | "bannerDescription"
  | "bannerImageUrl"
  | "bannerImageStorageKey"
  | "featuredProductIds"
>;

export function getStorefrontHomepageDraft(
  accessToken: string,
  storeId: string,
) {
  return Promise.all([
    selfxApi<StorefrontHomepageDraft>(
      `/api/v1/admin/stores/${storeId}/storefront/homepage`,
      { accessToken, cache: "no-store" },
    ),
    selfxApi<{ logoUrl: string | null }>(
      `/api/v1/branding?storeId=${encodeURIComponent(storeId)}`,
      { cache: "no-store" },
    ).catch(() => null),
  ]).then(([draft, branding]) => ({
    ...draft,
    ...(branding ? { storeBrandingLogoUrl: branding.logoUrl } : {}),
  }));
}

export function saveStorefrontHomepageDraft(
  accessToken: string,
  storeId: string,
  input: HomepageDraftInput,
) {
  return selfxApi<StorefrontHomepageDraft>(
    `/api/v1/admin/stores/${storeId}/storefront/homepage`,
    { accessToken, method: "PUT", body: JSON.stringify(input) },
  );
}

export type StorefrontAssetUploadIntent = {
  storageKey: string;
  uploadUrl: string;
  readUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  maxImageBytes: number;
};

export function createStorefrontAssetUploadIntent(
  accessToken: string,
  storeId: string,
  input: {
    contentType: string;
    sizeBytes: number;
  },
) {
  return selfxApi<StorefrontAssetUploadIntent>(
    `/api/v1/admin/stores/${storeId}/storefront/homepage/assets/upload-intent`,
    { accessToken, method: "POST", body: JSON.stringify(input) },
  );
}
