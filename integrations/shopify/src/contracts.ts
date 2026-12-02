export type CommerceProductStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";

export type SelfxCatalogVariant = {
  externalVariantId: string;
  sku: string | null;
  title: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  imageUrl: string | null;
  available: boolean;
};

export type SelfxCatalogProduct = {
  externalProductId: string;
  title: string;
  handle: string | null;
  description: string | null;
  status: CommerceProductStatus;
  vtoEnabled?: boolean;
  shopifyCategoryId?: string | null;
  shopifyCategoryName?: string | null;
  sourceCategoryNames?: string[];
  suggestedJewelleryType?: "RING" | "EARRING" | "NECKLACE" | "BRACELET" | null;
  sourceBarcodes?: string[];
  productUrl: string | null;
  featuredImageUrl: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  sourceUpdatedAt: string;
  variants: SelfxCatalogVariant[];
};

export type SelfxCatalogSyncRequest = {
  mode: "INCREMENTAL" | "FULL";
  sourceSnapshotAt?: string;
  finalize?: boolean;
  products: SelfxCatalogProduct[];
};

export type SelfxCatalogSyncResponse = {
  direction: "COMMERCE_TO_SELFX";
  sourceOfTruth: "COMMERCE_PLATFORM";
  finalized: boolean;
  created: number;
  updated: number;
  archived: number;
  ignoredAsStale: number;
  skippedWithoutImage: number;
  processedAt: string;
};

export type ShopifyVariant = {
  id: string;
  title: string;
  sku: string | null;
  barcode?: string | null;
  price: string;
  availableForSale: boolean;
  image: { url: string } | null;
};

export type ShopifyProduct = {
  id: string;
  title: string;
  handle: string;
  description: string;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT" | "UNLISTED";
  tags: string[];
  category: { id: string; fullName: string } | null;
  updatedAt: string;
  onlineStoreUrl: string | null;
  featuredMedia: {
    preview: { image: { url: string } | null } | null;
  } | null;
  variants: ShopifyVariant[];
};

export type ShopifyProductPage = {
  currencyCode: string;
  products: ShopifyProduct[];
  endCursor: string | null;
  hasNextPage: boolean;
};

export type ShopifyProductResult = {
  currencyCode: string;
  product: ShopifyProduct | null;
};

export type ShopifyCollectionProduct = {
  id: string;
  title: string;
};

export type ShopifyProductCollection = {
  id: string;
  title: string;
  handle: string;
  productsCount: number;
  products: ShopifyCollectionProduct[];
};

export type ShopifyShopIdentity = {
  id: string;
  name: string;
  myshopifyDomain: string;
};

export type ShopifyThemeAppBlockStatus =
  | {
      status: "INSTALLED" | "NOT_INSTALLED";
      themeId: string;
      themeName: string;
      checkedFilenames: string[];
    }
  | {
      status: "NO_MAIN_THEME";
      checkedFilenames: string[];
    };
