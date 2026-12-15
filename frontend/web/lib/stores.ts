import { selfxApi } from "@/lib/api";
import {
  type KioskConfiguration,
  type KioskConfigurationAssetUploadIntent,
  type KioskConfigurationUpdateInput,
  type KioskDevice,
} from "@/lib/kiosks";

export type ProductVertical = "GARMENT" | "JEWELLERY";
export type JewelleryType = "RING" | "BRACELET" | "NECKLACE" | "EARRING";
export type StoreTryOnCapability = "GARMENT_TRY_ON" | "JEWELLERY_TRY_ON";

export type StoreStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";

export type AdminStore = {
  id: string;
  name: string;
  slug: string;
  status: StoreStatus;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  stateRegion: string | null;
  postalCode: string | null;
  country: string | null;
  timezone: string;
  totalKiosks: number;
  activeKiosks: number;
  offlineKiosks: number;
  lastActivityAt: string | null;
  createdAt: string;
  updatedAt: string;
  subscription?: StoreSubscriptionSummary;
  internalLegacyModel: "ORGANIZATION_AS_STORE";
};

export type StoreSubscriptionSummary = {
  postpaid?: {
    pricingPlanId?: string;
    billingMode: "POSTPAID_PAYG";
    timezone: "UTC";
    periodStart: string;
    periodEnd: string;
    currency: string;
    creditUnitPriceCents: number;
    billableCredits: number;
    historicalCredits: number;
    estimatedAmountCents: string;
  } | null;
  availableCredits: number;
  subscription: {
    id: string;
    status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED";
    channels: string[];
    includedCredits: number;
    trialCredits: number;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    trialStartedAt: string | null;
    trialEndsAt: string | null;
    featureKeys: string[];
    pricingPlan: {
      billingMode?: "CREDIT_LIMITED" | "POSTPAID_PAYG";
      creditUnitPriceCents?: number | null;
      id: string;
      code: string;
      name: string;
      currency: string;
      monthlyPriceCents: number;
      includedCredits: number;
      storeLocationLimit: number | null;
      extraCreditPriceCents: number | null;
      kioskMonthlyRentCents: number | null;
      kioskDeviceLimit: number | null;
      channels: string[];
      featureKeys: string[];
    } | null;
  } | null;
};

export type StoreCreditDiagnostics = {
  availableCredits: number;
  totals: {
    grantedCredits: number;
    consumedCredits: number;
    manualAdjustments: number;
    netCredits: number;
  };
  byChannel: Array<{
    channel: string;
    consumedCredits: number;
    runs: number;
  }>;
  topProducts: Array<{
    productId: string;
    productName: string;
    productSlug: string;
    consumedCredits: number;
    runs: number;
  }>;
  recentLedgerEntries: Array<{
    id: string;
    entryType: string;
    channel: string | null;
    quantity: number;
    balanceAfter: number | null;
    reason: string | null;
    productId: string | null;
    occurredAt: string;
  }>;
};

export type AdminStoreDetail = AdminStore & {
  kiosks: { data: KioskDevice[] };
  subscription: StoreSubscriptionSummary;
};

export type StorePermission = {
  id: string;
  code: string;
  module: string;
  action: string;
  label: string;
  description: string | null;
  isSystem: boolean;
  applicability: "PLATFORM_ONLY" | "STORE" | "BOTH";
  granted: boolean;
};

export type StoreRole = {
  id: string;
  name: string;
  description: string | null;
  systemCode: string | null;
  isSystem: boolean;
  isActive: boolean;
  permissionsCount: number;
  assignedUsersCount: number;
  permissions: StorePermission[];
  createdAt: string;
  updatedAt: string;
};

export type StoreUser = {
  deletedAt?: string | null;
  membershipId: string;
  userId: string;
  email: string;
  displayName: string | null;
  status: "INVITED" | "PENDING_ACTIVATION" | "ACTIVE" | "SUSPENDED" | "REVOKED";
  roles: StoreRole[];
  joinedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StoreRbacListResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
};

export type EffectiveStorePermissions = {
  paymentAccess?: { view: boolean; manage: boolean };
  resourcePermissions?: string[];
  storeId: string;
  permissions: string[];
  platformBypass: boolean;
  featureKeys: string[];
  storeLocationLimit?: number | null;
  membershipId: string | null;
};

export type StoreVirtualTryOnSettings = {
  platformGarmentPreviewEnabled: boolean;
  storeHasGarmentPreviewPermission: boolean;
  storeGarmentPreviewEnabled: boolean;
  effectiveGarmentPreviewEnabled: boolean;
  enabledTryOnCapabilities: StoreTryOnCapability[];
  garmentTryOnEnabled: boolean;
  jewelleryTryOnEnabled: boolean;
};

export type ProductLabelBlockId =
  | "STORE_NAME"
  | "PRODUCT_NAME"
  | "PRICE"
  | "BARCODE"
  | "BARCODE_NUMBER"
  | "CUSTOM_TEXT";

export type StoreProductLabelBlock = {
  id: ProductLabelBlockId;
  visible: boolean;
  align: "LEFT" | "CENTER" | "RIGHT";
  emphasis: "NORMAL" | "BOLD" | "LARGE";
};

export type StoreProductLabelSettings = {
  labelSize: "40X30" | "50X60";
  showDivider: boolean;
  customText: string | null;
  blocks: StoreProductLabelBlock[];
  barcodePrefix: string | null;
};

export type StoreProduct = {
  catalogSource?: "SELFX" | "SHOPIFY" | "WOOCOMMERCE";
  barcode: string | null;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  audience: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  active: boolean;
  vtoEnabled: boolean;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  productUrl: string | null;
  productVertical: ProductVertical;
  jewelleryType: JewelleryType | null;
  garmentIntent: string;
  garmentCategory: string;
  garmentPhotoType: string;
  image: {
    url: string | null;
    storageKey: string | null;
    contentType: string | null;
    width: number | null;
    height: number | null;
  };
  createdAt: string;
  updatedAt: string;
};

export type StoreProductListResponse = {
  defaultCurrency?: string;
  data: StoreProduct[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
};

export type BulkImportedProductVtoResponse = {
  enabled: boolean;
  productVertical: ProductVertical;
  matchedImportedProducts: number;
  eligibleProducts: number;
  updatedProducts: number;
  updatedDevices: number;
};

export type StoreProductInput = {
  name: string;
  categoryName: string;
  slug?: string;
  description?: string | null;
  audience?: string;
  priceAmountCents?: number | null;
  priceCurrency?: string | null;
  productUrl?: string | null;
  productVertical?: ProductVertical;
  jewelleryType?: JewelleryType | null;
  garmentIntent?: string;
  garmentCategory?: string;
  garmentPhotoType?: string;
  active?: boolean;
  vtoEnabled?: boolean;
  image?: {
    url?: string | null;
    storageKey?: string | null;
    contentType?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
};

export type StoreProductImageUploadIntent = {
  storageKey: string;
  uploadUrl: string;
  method: "PUT";
  expiresAt: string;
  headers: Record<string, string>;
  maxImageBytes: number;
  supportedContentTypes: string[];
};

export type StoreListResponse = {
  data: AdminStore[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
};

export type StoreInput = {
  name: string;
  slug?: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string;
  address?: string;
  city?: string;
  stateRegion?: string;
  postalCode?: string;
  country?: string;
  timezone?: string;
};

export type StoreImpersonationSession = {
  id: string;
  actorUserId: string | null;
  targetStoreId: string;
  targetStoreName: string;
  targetStoreSlug: string;
  effectiveRoleCode: "store-admin" | "staff";
  status: "ACTIVE" | "ENDED" | "EXPIRED";
  startedAt: string;
  expiresAt: string;
  endedAt: string | null;
};

export function listStores(
  accessToken: string,
  query: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: StoreStatus | "ALL";
    sort?: "createdDesc" | "createdAsc" | "nameAsc" | "nameDesc";
  } = {},
): Promise<StoreListResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? 25));
  if (query.search) {
    params.set("search", query.search);
  }
  if (query.status) {
    params.set("status", query.status);
  }
  if (query.sort) {
    params.set("sort", query.sort);
  }
  return selfxApi<StoreListResponse>(`/api/v1/admin/stores?${params}`, {
    accessToken,
  });
}

export function createStore(
  accessToken: string,
  input: StoreInput,
): Promise<AdminStore> {
  return selfxApi<AdminStore>("/api/v1/admin/stores", {
    method: "POST",
    accessToken,
    body: JSON.stringify(input),
  });
}

export type StoreOnboardingInput = StoreInput & {
  pricingPlanId: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
};

export function onboardStore(
  accessToken: string,
  input: StoreOnboardingInput,
): Promise<AdminStore> {
  return selfxApi<AdminStore>("/api/v1/admin/stores/onboard", {
    method: "POST",
    accessToken,
    body: JSON.stringify(input),
  });
}

export function startStoreImpersonation(
  accessToken: string,
  storeId: string,
  effectiveRoleCode: "store-admin" | "staff",
): Promise<{ session: StoreImpersonationSession }> {
  return selfxApi<{ session: StoreImpersonationSession }>(
    `/api/v1/admin/stores/${storeId}/impersonation/start`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify({ effectiveRoleCode }),
    },
  );
}

export function getCurrentStoreImpersonation(
  accessToken: string,
): Promise<{ session: StoreImpersonationSession | null }> {
  return selfxApi<{ session: StoreImpersonationSession | null }>(
    "/api/v1/admin/impersonation/current",
    { accessToken },
  );
}

export function endStoreImpersonation(
  accessToken: string,
  sessionId: string,
): Promise<{ session: StoreImpersonationSession }> {
  return selfxApi<{ session: StoreImpersonationSession }>(
    `/api/v1/admin/impersonation/${sessionId}/end`,
    {
      method: "POST",
      accessToken,
    },
  );
}

export function getStore(
  accessToken: string,
  storeId: string,
): Promise<AdminStoreDetail> {
  return selfxApi<AdminStoreDetail>(`/api/v1/admin/stores/${storeId}`, {
    accessToken,
  });
}

export function assignStorePricingPlan(
  accessToken: string,
  storeId: string,
  pricingPlanId: string,
): Promise<StoreSubscriptionSummary> {
  return selfxApi<StoreSubscriptionSummary>(
    `/api/v1/admin/stores/${storeId}/subscription`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify({ pricingPlanId }),
    },
  );
}

export function getStoreCreditDiagnostics(
  accessToken: string,
  storeId: string,
): Promise<StoreCreditDiagnostics> {
  return selfxApi<StoreCreditDiagnostics>(
    `/api/v1/admin/stores/${storeId}/credits/diagnostics`,
    { accessToken },
  );
}

export function topUpStoreCredits(
  accessToken: string,
  storeId: string,
  input: { quantity: number; reason?: string },
): Promise<StoreSubscriptionSummary> {
  return selfxApi<StoreSubscriptionSummary>(
    `/api/v1/admin/stores/${storeId}/credits/manual-adjustments`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function updateStore(
  accessToken: string,
  storeId: string,
  input: StoreInput & { status?: StoreStatus },
): Promise<AdminStore> {
  return selfxApi<AdminStore>(`/api/v1/admin/stores/${storeId}`, {
    method: "PATCH",
    accessToken,
    body: JSON.stringify(input),
  });
}

export function getStoreVirtualTryOnSettings(
  accessToken: string,
  storeId: string,
): Promise<StoreVirtualTryOnSettings> {
  return selfxApi<StoreVirtualTryOnSettings>(
    `/api/v1/admin/stores/${storeId}/virtual-try-on-settings`,
    { accessToken },
  );
}

export function updateStoreVirtualTryOnSettings(
  accessToken: string,
  storeId: string,
  input: {
    garmentPreviewEnabled?: boolean;
    enabledTryOnCapabilities?: StoreTryOnCapability[];
  },
): Promise<StoreVirtualTryOnSettings> {
  return selfxApi<StoreVirtualTryOnSettings>(
    `/api/v1/admin/stores/${storeId}/virtual-try-on-settings`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function getStoreProductLabelSettings(
  accessToken: string,
  storeId: string,
): Promise<StoreProductLabelSettings> {
  return selfxApi<StoreProductLabelSettings>(
    `/api/v1/admin/stores/${storeId}/product-label-settings`,
    { accessToken },
  );
}

export function updateStoreProductLabelSettings(
  accessToken: string,
  storeId: string,
  input: Omit<StoreProductLabelSettings, "barcodePrefix">,
): Promise<StoreProductLabelSettings> {
  return selfxApi<StoreProductLabelSettings>(
    `/api/v1/admin/stores/${storeId}/product-label-settings`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function deactivateStore(
  accessToken: string,
  storeId: string,
): Promise<AdminStore> {
  return selfxApi<AdminStore>(`/api/v1/admin/stores/${storeId}/deactivate`, {
    method: "POST",
    accessToken,
  });
}

export function activateStore(
  accessToken: string,
  storeId: string,
): Promise<AdminStore> {
  return selfxApi<AdminStore>(`/api/v1/admin/stores/${storeId}/activate`, {
    method: "POST",
    accessToken,
  });
}

export function deleteStore(
  accessToken: string,
  storeId: string,
): Promise<AdminStore> {
  return selfxApi<AdminStore>(`/api/v1/admin/stores/${storeId}`, {
    method: "DELETE",
    accessToken,
  });
}

export function permanentlyDeleteStore(
  accessToken: string,
  store: AdminStore,
  confirmName: string,
) {
  return selfxApi<{ id: string; deletedUsers: number; preservedUsers: number }>(
    `/api/v1/admin/stores/${store.id}/permanent`,
    {
      accessToken,
      method: "DELETE",
      body: JSON.stringify({ confirmName, updatedAt: store.updatedAt }),
    },
  );
}

export function listStoreProducts(
  accessToken: string,
  storeId: string,
  query: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: "ALL" | "ACTIVE" | "INACTIVE" | "VTO_ENABLED";
    productVertical?: ProductVertical;
  } = {},
): Promise<StoreProductListResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? 25));
  if (query.search) {
    params.set("search", query.search);
  }
  if (query.status && query.status !== "ALL") {
    params.set("status", query.status);
  }
  if (query.productVertical) {
    params.set("productVertical", query.productVertical);
  }
  return selfxApi<StoreProductListResponse>(
    `/api/v1/admin/stores/${storeId}/products?${params}`,
    { accessToken },
  );
}

export function createStoreProduct(
  accessToken: string,
  storeId: string,
  input: StoreProductInput,
): Promise<StoreProduct> {
  return selfxApi<StoreProduct>(`/api/v1/admin/stores/${storeId}/products`, {
    method: "POST",
    accessToken,
    body: JSON.stringify(input),
  });
}

export function updateStoreProduct(
  accessToken: string,
  storeId: string,
  productId: string,
  input: Partial<StoreProductInput>,
): Promise<StoreProduct> {
  return selfxApi<StoreProduct>(
    `/api/v1/admin/stores/${storeId}/products/${productId}`,
    {
      method: "PATCH",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function setImportedProductsVtoEnabled(
  accessToken: string,
  storeId: string,
  input: { enabled: boolean; productVertical: ProductVertical },
): Promise<BulkImportedProductVtoResponse> {
  return selfxApi<BulkImportedProductVtoResponse>(
    `/api/v1/admin/stores/${storeId}/products/imported/vto`,
    {
      method: "PATCH",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function getStoreProduct(
  accessToken: string,
  storeId: string,
  productId: string,
): Promise<StoreProduct> {
  return selfxApi(`/api/v1/admin/stores/${storeId}/products/${productId}`, {
    accessToken,
    cache: "no-store",
  });
}

export function deleteStoreProduct(
  accessToken: string,
  storeId: string,
  productId: string,
): Promise<StoreProduct> {
  return selfxApi<StoreProduct>(
    `/api/v1/admin/stores/${storeId}/products/${productId}`,
    {
      method: "DELETE",
      accessToken,
    },
  );
}

export function createStoreProductImageUploadIntent(
  accessToken: string,
  storeId: string,
  input: { contentType: string; sizeBytes: number; fileName?: string },
): Promise<StoreProductImageUploadIntent> {
  return selfxApi<StoreProductImageUploadIntent>(
    `/api/v1/admin/stores/${storeId}/products/images/upload-intent`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function requestStoreCatalogSync(
  accessToken: string,
  storeId: string,
  productVertical: ProductVertical,
): Promise<{ updatedDevices: number; requestedAt: string }> {
  return selfxApi<{ updatedDevices: number; requestedAt: string }>(
    `/api/v1/admin/stores/${storeId}/products/sync`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify({ productVertical }),
    },
  );
}

export function pairStoreKiosk(
  accessToken: string,
  storeId: string,
  input: { pairingCode: string; displayName: string },
): Promise<KioskDevice> {
  return selfxApi<{ device: KioskDevice }>(
    `/api/v1/admin/stores/${storeId}/kiosks/pair`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify(input),
    },
  ).then((response) => response.device);
}

export function getStoreKiosk(
  token: string,
  storeId: string,
  deviceId: string,
): Promise<KioskDevice> {
  return selfxApi<KioskDevice>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}`,
    { accessToken: token },
  );
}
export function updateStoreKiosk(
  token: string,
  storeId: string,
  deviceId: string,
  input: { displayName: string },
): Promise<KioskDevice> {
  return selfxApi<KioskDevice>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}`,
    { accessToken: token, method: "PATCH", body: JSON.stringify(input) },
  );
}
export function pairExistingStoreKiosk(
  token: string,
  storeId: string,
  deviceId: string,
  pairingCode: string,
): Promise<KioskDevice> {
  return selfxApi<KioskDevice>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}/pair`,
    {
      accessToken: token,
      method: "POST",
      body: JSON.stringify({ pairingCode }),
    },
  );
}
export function changeStoreKioskState(
  token: string,
  storeId: string,
  deviceId: string,
  action: "revoke" | "activate" | "deactivate" | "delete",
): Promise<KioskDevice> {
  return selfxApi<KioskDevice>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}${action === "delete" ? "" : `/${action}`}`,
    { accessToken: token, method: action === "delete" ? "DELETE" : "POST" },
  );
}

export async function listStoreKiosks(
  accessToken: string,
  storeId: string,
): Promise<KioskDevice[]> {
  const response = await selfxApi<{ data: KioskDevice[] }>(
    `/api/v1/admin/stores/${storeId}/kiosks`,
    { accessToken },
  );
  return response.data;
}

export function getStoreKioskConfiguration(
  accessToken: string,
  storeId: string,
  deviceId: string,
): Promise<KioskConfiguration> {
  return selfxApi<KioskConfiguration>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}/configuration`,
    { accessToken },
  );
}

export function updateStoreKioskConfiguration(
  accessToken: string,
  storeId: string,
  deviceId: string,
  input: KioskConfigurationUpdateInput,
): Promise<KioskConfiguration> {
  return selfxApi<KioskConfiguration>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}/configuration`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function createStoreKioskConfigurationAssetUploadIntent(
  accessToken: string,
  storeId: string,
  deviceId: string,
  input: {
    contentType: string;
    sizeBytes: number;
    durationSeconds?: number;
    fileName?: string;
  },
): Promise<KioskConfigurationAssetUploadIntent> {
  return selfxApi<KioskConfigurationAssetUploadIntent>(
    `/api/v1/admin/stores/${storeId}/kiosks/${deviceId}/configuration/assets/upload-intent`,
    {
      method: "POST",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function listStorePermissions(
  accessToken: string,
  storeId: string,
): Promise<{ data: StorePermission[] }> {
  return selfxApi<{ data: StorePermission[] }>(
    `/api/v1/admin/stores/${storeId}/permissions`,
    { accessToken },
  );
}

export function getEffectiveStorePermissions(
  accessToken: string,
  storeId: string,
): Promise<EffectiveStorePermissions> {
  return selfxApi<EffectiveStorePermissions>(
    `/api/v1/admin/stores/${storeId}/effective-permissions`,
    { accessToken },
  );
}

export function listStoreRoles(
  accessToken: string,
  storeId: string,
  query: { page?: number; pageSize?: number; search?: string } = {},
): Promise<StoreRbacListResponse<StoreRole>> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? 25));
  if (query.search) {
    params.set("search", query.search);
  }
  return selfxApi<StoreRbacListResponse<StoreRole>>(
    `/api/v1/admin/stores/${storeId}/roles?${params}`,
    { accessToken },
  );
}

export function createStoreRole(
  accessToken: string,
  storeId: string,
  input: { name: string; description?: string; permissionCodes?: string[] },
): Promise<StoreRole> {
  return selfxApi<StoreRole>(`/api/v1/admin/stores/${storeId}/roles`, {
    method: "POST",
    accessToken,
    body: JSON.stringify(input),
  });
}

export function updateStoreRole(
  accessToken: string,
  storeId: string,
  roleId: string,
  input: { name?: string; description?: string | null; isActive?: boolean },
): Promise<StoreRole> {
  return selfxApi<StoreRole>(
    `/api/v1/admin/stores/${storeId}/roles/${roleId}`,
    {
      method: "PATCH",
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export function replaceStoreRolePermissions(
  accessToken: string,
  storeId: string,
  roleId: string,
  permissionCodes: string[],
  expectedUpdatedAt?: string,
): Promise<StoreRole> {
  return selfxApi<StoreRole>(
    `/api/v1/admin/stores/${storeId}/roles/${roleId}/permissions`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify({ permissionCodes, expectedUpdatedAt }),
    },
  );
}

export function deleteStoreRole(
  accessToken: string,
  storeId: string,
  roleId: string,
): Promise<StoreRole> {
  return selfxApi<StoreRole>(
    `/api/v1/admin/stores/${storeId}/roles/${roleId}`,
    { method: "DELETE", accessToken },
  );
}

export function listStoreUsers(
  accessToken: string,
  storeId: string,
  query: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    deleted?: string;
  } = {},
): Promise<StoreRbacListResponse<StoreUser>> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? 25));
  if (query.search) {
    params.set("search", query.search);
  }
  if (query.status) {
    params.set("status", query.status);
  }
  if (query.deleted) params.set("deleted", query.deleted);
  return selfxApi<StoreRbacListResponse<StoreUser>>(
    `/api/v1/admin/stores/${storeId}/users?${params}`,
    { accessToken },
  );
}

export function addStoreUser(
  accessToken: string,
  storeId: string,
  input: { email: string; roleIds?: string[] },
): Promise<StoreUser> {
  return selfxApi<StoreUser>(`/api/v1/admin/stores/${storeId}/users`, {
    method: "POST",
    accessToken,
    body: JSON.stringify(input),
  });
}

export function updateStoreUserStatus(
  accessToken: string,
  storeId: string,
  membershipId: string,
  status: "ACTIVE" | "SUSPENDED",
): Promise<StoreUser> {
  return selfxApi<StoreUser>(
    `/api/v1/admin/stores/${storeId}/users/${membershipId}/status`,
    {
      method: "PATCH",
      accessToken,
      body: JSON.stringify({ status }),
    },
  );
}

export function replaceStoreUserRoles(
  accessToken: string,
  storeId: string,
  membershipId: string,
  roleIds: string[],
): Promise<StoreUser> {
  return selfxApi<StoreUser>(
    `/api/v1/admin/stores/${storeId}/users/${membershipId}/roles`,
    {
      method: "PUT",
      accessToken,
      body: JSON.stringify({ roleIds }),
    },
  );
}
