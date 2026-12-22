import { HttpStatus, Injectable, Optional } from "@nestjs/common";
import { MailAutomationService } from "../mail/mail-automation.service.js";
import {
  CatalogProductScope,
  ExternalProductMappingStatus,
  IntegrationCredentialStatus,
  IntegrationStatus,
  KioskAssignmentScope,
  KioskDeviceStatus,
  OrganizationStatus,
  MembershipStatus,
  MembershipStoreScopeMode,
  OrganizationMembershipRole,
  UserStatus,
  Prisma,
  type KioskDevice,
  type KioskDeviceConfiguration,
  type Organization,
} from "@prisma/client";

import { createSelfxId } from "@selfx/database";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { PasswordService } from "../auth/password.service.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { KioskService, mapDevice } from "../kiosks/kiosk.service.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import {
  GarmentPreviewSettingsService,
  type StoreGarmentPreviewSettingsDto,
  type StoreVirtualTryOnSettingsUpdate,
} from "../try-on/garment-preview-settings.service.js";
import { normalizeSelfxGarmentCategory } from "../catalog/garment-category-normalization.js";
import {
  assertJewelleryProductImageDimensions,
  jewelleryLegacyGarmentFields,
  resolveCreateProductKind,
  resolveUpdateProductKind,
  type JewelleryType,
  type ProductVertical,
} from "../catalog/product-kind.js";
import {
  AdminStoreStatus,
  type AssignStorePricingPlanDto,
  type AdminStoreDetailResponseDto,
  type AdminStoreListQueryDto,
  type AdminStoreListResponseDto,
  type AdminStoreResponseDto,
  type BulkImportedProductVtoDto,
  type BulkImportedProductVtoResponseDto,
  type CreateStoreProductDto,
  type CreateStoreProductImageUploadDto,
  type CreateAdminStoreDto,
  type OnboardAdminStoreDto,
  type ManualStoreCreditAdjustmentDto,
  type PairStoreKioskDto,
  type StoreCreditDiagnosticsDto,
  type StoreKioskDeviceResponseDto,
  type StoreKioskPairResponseDto,
  type StoreKioskModulesResponseDto,
  type StoreProductDto,
  type StoreProductListQueryDto,
  type StoreProductListResponseDto,
  type StoreProductLabelSettingsDto,
  type StoreRegionalSettingsDto,
  type StoreSubscriptionSummaryDto,
  type StoreProductImageUploadIntentDto,
  type UpdateStoreProductDto,
  type UpdateStoreProductLabelSettingsDto,
  type UpdateAdminStoreDto,
  pairStoreKioskToPairKioskDto,
  PRODUCT_LABEL_BLOCK_IDS,
} from "./dto/admin-store.dto.js";
import { isValidEan13 } from "./ean13.js";
import { allocateStoreProductBarcode } from "./store-product-barcode.js";
import {
  eligibleStoreKioskModules,
  selectedStoreKioskModules,
  type StoreKioskModule,
} from "./store-kiosk-modules.js";

export const STORE_ERROR_CODES = {
  storeNotFound: "STORE_NOT_FOUND",
  storeInactive: "STORE_INACTIVE",
  storeSlugConflict: "STORE_SLUG_CONFLICT",
  ownerEmailConflict: "STORE_OWNER_EMAIL_CONFLICT",
  storeFeatureUnavailable: "STORE_FEATURE_UNAVAILABLE",
  pricingPlanUnavailable: "STORE_PRICING_PLAN_UNAVAILABLE",
  kioskNotFound: "KIOSK_NOT_FOUND",
  kioskStoreMismatch: "KIOSK_STORE_MISMATCH",
  productNotFound: "PRODUCT_NOT_FOUND",
  productInvalid: "PRODUCT_INVALID",
  productBarcodeInvalid: "PRODUCT_BARCODE_INVALID",
  productSlugConflict: "PRODUCT_SLUG_CONFLICT",
} as const;

type DeviceWithAssignment = KioskDevice & {
  organization: { id: string; name: string } | null;
  store: { id: string; name: string } | null;
  configuration?: Pick<KioskDeviceConfiguration, "version"> | null;
};

type StoreProfile = {
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  stateRegion?: string | null;
  postalCode?: string | null;
  country?: string | null;
};

type StoreStats = {
  totalKiosks: number;
  activeKiosks: number;
  offlineKiosks: number;
  lastActivityAt: Date | null;
};

type StoreProductRow = {
  catalog_source?: string;
  barcode: string | null;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  audience: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  active: boolean;
  vto_enabled: boolean;
  price_amount_cents: number | null;
  price_currency: string | null;
  product_url: string | null;
  product_vertical: ProductVertical;
  jewellery_type: JewelleryType | null;
  garment_intent: string;
  garment_category: string;
  garment_photo_type: string;
  image_url: string | null;
  image_storage_key: string | null;
  image_content_type: string | null;
  image_width: number | null;
  image_height: number | null;
  created_at: Date;
  updated_at: Date;
};

const defaultPage = 1;
const defaultPageSize = 25;
const maxPageSize = 100;
const productUploadContentTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
const productUploadContentTypeSet = new Set<string>(productUploadContentTypes);
const maxProductImageBytes = 12 * 1024 * 1024;
const productUploadIntentTtlSeconds = 300;
const catalogReadUrlTtlSeconds = 900;

@Injectable()
export class AdminStoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kiosks: KioskService,
    private readonly rbac: StoreRbacService,
    private readonly garmentPreviewSettings: GarmentPreviewSettingsService,
    @Optional() private readonly storage?: ObjectStorageService,
    @Optional() private readonly entitlements?: EntitlementsService,
    @Optional()
    private readonly passwords: PasswordService = new PasswordService(),
    @Optional() private readonly mail?: MailAutomationService,
  ) {}

  async listStores(
    query: AdminStoreListQueryDto,
    includeKiosks = true,
  ): Promise<AdminStoreListResponseDto> {
    const page = boundedPositiveInt(query.page, defaultPage);
    const pageSize = Math.min(
      boundedPositiveInt(query.pageSize, defaultPageSize),
      maxPageSize,
    );
    const where = storeWhere(query);
    const [total, stores] = await Promise.all([
      this.prisma.organization.count({ where }),
      this.prisma.organization.findMany({
        where,
        orderBy: storeOrderBy(query.sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const stats = includeKiosks
      ? await this.kioskStatsForStores(stores.map((store) => store.id))
      : new Map<string, StoreStats>();
    const subscriptions = await this.storeCreditSummariesForStores(
      stores.map((store) => store.id),
    );
    return {
      data: stores.map((store) =>
        mapStore(store, stats.get(store.id), subscriptions.get(store.id)),
      ),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        hasMore: page * pageSize < total,
      },
    };
  }

  async createStore(
    input: CreateAdminStoreDto,
  ): Promise<AdminStoreResponseDto> {
    const slug = normalizeSlug(input.slug ?? slugFromName(input.name));
    try {
      const store = await this.prisma.$transaction(async (tx) => {
        const created = await tx.organization.create({
          data: {
            id: createSelfxId(),
            name: input.name.trim(),
            slug,
            status: OrganizationStatus.ACTIVE,
            timezone: input.timezone?.trim() || "UTC",
            settings: storeSettingsFromInput(input),
          },
        });
        await this.rbac.ensureStoreRbacInTransaction(tx, created.id, true);
        await this.entitlements?.ensureTrialCredits(created.id, tx);
        await this.mail?.storeEvent(
          tx,
          "STORE_CREATED",
          created.id,
          created.id,
        );
        return created;
      });
      return mapStore(store);
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          STORE_ERROR_CODES.storeSlugConflict,
          "Store slug is already in use.",
        );
      }
      throw error;
    }
  }

  async getStore(
    storeId: string,
    includeKiosks = true,
  ): Promise<AdminStoreDetailResponseDto> {
    const store = await this.findStoreOrThrow(storeId);
    const stats = includeKiosks
      ? await this.kioskStatsForStores([store.id])
      : new Map<string, StoreStats>();
    return {
      ...mapStore(store, stats.get(store.id)),
      kiosks: includeKiosks
        ? await this.listStoreKiosks(store.id)
        : { data: [] },
      subscription: await this.storeCreditSummary(store.id),
    };
  }

  async onboardStore(
    input: OnboardAdminStoreDto,
    actorUserId: string,
  ): Promise<AdminStoreResponseDto> {
    const entitlements = this.entitlements;
    if (!entitlements) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.pricingPlanUnavailable,
        "Store entitlements are not available.",
      );
    }
    const email = input.ownerEmail.trim().toLowerCase();
    const passwordHash = await this.passwords.hashPassword(input.ownerPassword);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (
          await tx.user.findUnique({ where: { email }, select: { id: true } })
        ) {
          throw new ApiErrorException(
            HttpStatus.CONFLICT,
            STORE_ERROR_CODES.ownerEmailConflict,
            "This email already has an account. Use the controlled Store membership flow to link an existing user.",
          );
        }
        const store = await tx.organization.create({
          data: {
            id: createSelfxId(),
            name: input.name.trim(),
            slug: normalizeSlug(input.slug ?? slugFromName(input.name)),
            status: OrganizationStatus.ACTIVE,
            timezone: input.timezone?.trim() || "UTC",
            settings: storeSettingsFromInput(input),
          },
        });
        const owner = await tx.user.create({
          data: {
            id: createSelfxId(),
            email,
            passwordHash,
            displayName: input.ownerName.trim(),
            status: UserStatus.ACTIVE,
          },
          select: { id: true },
        });
        const membershipId = createSelfxId();
        await tx.organizationMembership.create({
          data: {
            id: membershipId,
            orgId: store.id,
            userId: owner.id,
            role: OrganizationMembershipRole.ORGANIZATION_OWNER,
            storeScopeMode: MembershipStoreScopeMode.ALL_STORES,
            status: MembershipStatus.ACTIVE,
            joinedAt: new Date(),
          },
        });
        await this.rbac.ensureStoreRbacInTransaction(tx, store.id, true);
        await this.rbac.assignInitialMembershipRoleInTransaction(
          tx,
          store.id,
          membershipId,
          OrganizationMembershipRole.ORGANIZATION_OWNER,
        );
        const subscription = await entitlements.activatePlanForStore(
          {
            organizationId: store.id,
            pricingPlanId: input.pricingPlanId,
          },
          tx,
        );
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            action: "STORE_ONBOARDED",
            actorUserId,
            organizationId: store.id,
            resourceType: "store",
            resourceId: store.id,
            metadata: {
              ownerUserId: owner.id,
              pricingPlanId: input.pricingPlanId,
              status: OrganizationStatus.ACTIVE,
            },
          },
        });
        await this.mail?.storeEvent(tx, "STORE_CREATED", store.id, store.id, [
          email,
        ]);
        return mapStore(store, undefined, subscription);
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        const target = (error as Prisma.PrismaClientKnownRequestError).meta
          ?.target;
        const emailConflict = Array.isArray(target) && target.includes("email");
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          emailConflict
            ? STORE_ERROR_CODES.ownerEmailConflict
            : STORE_ERROR_CODES.storeSlugConflict,
          emailConflict
            ? "This email already has an account."
            : "Store slug is already in use.",
        );
      }
      throw error;
    }
  }

  async assignPricingPlan(
    storeId: string,
    input: AssignStorePricingPlanDto,
    actorUserId?: string,
  ): Promise<StoreSubscriptionSummaryDto> {
    const store = await this.findStoreOrThrow(storeId);
    if (!this.entitlements) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.pricingPlanUnavailable,
        "Store entitlements are not available.",
      );
    }
    return this.entitlements.activatePlanForStore({
      organizationId: store.id,
      pricingPlanId: input.pricingPlanId,
      actorUserId,
    });
  }

  async topUpCredits(
    storeId: string,
    input: ManualStoreCreditAdjustmentDto,
    actorUserId: string,
  ): Promise<StoreSubscriptionSummaryDto> {
    const store = await this.findStoreOrThrow(storeId);
    if (!this.entitlements) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.pricingPlanUnavailable,
        "Store entitlements are not available.",
      );
    }
    return this.entitlements.topUpStoreCredits({
      organizationId: store.id,
      quantity: input.quantity,
      reason: input.reason,
      actorUserId,
    });
  }

  async getCreditDiagnostics(
    storeId: string,
  ): Promise<StoreCreditDiagnosticsDto> {
    const store = await this.findStoreOrThrow(storeId);
    if (!this.entitlements) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.pricingPlanUnavailable,
        "Store entitlements are not available.",
      );
    }
    return this.entitlements.getStoreCreditDiagnostics(store.id);
  }

  private async storeCreditSummary(
    storeId: string,
  ): Promise<StoreSubscriptionSummaryDto> {
    if (this.entitlements) {
      return this.entitlements.getStoreCreditSummary(storeId);
    }
    return { availableCredits: 0, subscription: null };
  }

  private async storeCreditSummariesForStores(
    storeIds: string[],
  ): Promise<Map<string, StoreSubscriptionSummaryDto>> {
    const summaries = new Map<string, StoreSubscriptionSummaryDto>();
    if (!this.entitlements || storeIds.length === 0) {
      return summaries;
    }
    const rows = await Promise.all(
      storeIds.map(
        async (storeId) =>
          [
            storeId,
            await this.entitlements!.getStoreCreditSummary(storeId),
          ] as const,
      ),
    );
    for (const [storeId, summary] of rows) {
      summaries.set(storeId, summary);
    }
    return summaries;
  }

  async getVirtualTryOnSettings(
    storeId: string,
  ): Promise<StoreGarmentPreviewSettingsDto> {
    await this.findStoreOrThrow(storeId);
    return this.garmentPreviewSettings.storeSettings(storeId);
  }

  async getKioskModules(storeId: string): Promise<StoreKioskModulesResponseDto> {
    const store = await this.findStoreOrThrow(storeId);
    const featureKeys = this.entitlements
      ? await this.entitlements.getStoreFeatureKeys(storeId)
      : [];
    const eligibleModules = eligibleStoreKioskModules(featureKeys);
    return {
      selectedModules: selectedStoreKioskModules(store.settings, eligibleModules),
      eligibleModules,
      maximumSelectable: 2,
    };
  }

  async updateKioskModules(
    storeId: string,
    selectedModules: StoreKioskModule[],
  ): Promise<StoreKioskModulesResponseDto> {
    const current = await this.getKioskModules(storeId);
    if (
      !Array.isArray(selectedModules) ||
      selectedModules.length < 1 ||
      selectedModules.length > current.maximumSelectable ||
      new Set(selectedModules).size !== selectedModules.length ||
      selectedModules.some((module) => !current.eligibleModules.includes(module))
    ) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.storeFeatureUnavailable,
        "Select one or two modules included in this Store's current plan.",
      );
    }
    await this.prisma.$executeRaw`
      UPDATE organizations
      SET settings = jsonb_set(
        COALESCE(settings, '{}'::jsonb),
        '{kioskModules}',
        ${JSON.stringify({ selectedModules })}::jsonb,
        true
      ), updated_at = CURRENT_TIMESTAMP
      WHERE id = ${storeId}::uuid
    `;
    return this.getKioskModules(storeId);
  }

  async updateVirtualTryOnSettings(
    storeId: string,
    input: StoreVirtualTryOnSettingsUpdate,
  ): Promise<StoreGarmentPreviewSettingsDto> {
    const store = await this.findStoreOrThrow(storeId);
    const current = await this.garmentPreviewSettings.storeSettings(storeId);
    const nextCapabilities =
      input.enabledTryOnCapabilities ?? current.enabledTryOnCapabilities;
    if (
      input.garmentPreviewEnabled === true &&
      (!current.platformGarmentPreviewEnabled ||
        !current.storeHasGarmentPreviewPermission)
    ) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.storeFeatureUnavailable,
        "Captured garment preview is not available for this Store.",
      );
    }
    if (
      input.garmentPreviewEnabled === true &&
      !nextCapabilities.includes("GARMENT_TRY_ON")
    ) {
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        STORE_ERROR_CODES.storeFeatureUnavailable,
        "Captured garment preview requires garment Try-On to be enabled.",
      );
    }
    const settings = this.garmentPreviewSettings.storeSettingsFromValue(
      store.settings,
      input,
    );
    await this.prisma.organization.update({
      where: { id: storeId },
      data: { settings },
    });
    return this.garmentPreviewSettings.storeSettings(storeId);
  }

  async updateStore(
    storeId: string,
    input: UpdateAdminStoreDto,
    actorUserId?: string,
  ): Promise<AdminStoreResponseDto> {
    await this.findStoreOrThrow(storeId);
    try {
      const updated = await this.updateWithMail(
        storeId,
        {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.slug !== undefined
            ? { slug: normalizeSlug(input.slug) }
            : {}),
          ...(input.status !== undefined
            ? { status: organizationStatusFromStoreStatus(input.status) }
            : {}),
          ...(input.timezone !== undefined
            ? { timezone: input.timezone.trim() || "UTC" }
            : {}),
          settings: await this.updatedStoreSettings(storeId, input),
        },
        actorUserId,
      );
      return mapStore(updated);
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          STORE_ERROR_CODES.storeSlugConflict,
          "Store slug is already in use.",
        );
      }
      throw error;
    }
  }

  async deactivateStore(storeId: string): Promise<AdminStoreResponseDto> {
    await this.findStoreOrThrow(storeId);
    const store = await this.updateWithMail(storeId, {
      status: OrganizationStatus.SUSPENDED,
    });
    return mapStore(store);
  }

  async activateStore(storeId: string): Promise<AdminStoreResponseDto> {
    const existing = await this.prisma.organization.findUnique({
      where: { id: storeId },
    });
    if (!existing) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        STORE_ERROR_CODES.storeNotFound,
        "Store was not found.",
      );
    }
    const store = await this.updateWithMail(storeId, {
      status: OrganizationStatus.ACTIVE,
    });
    return mapStore(store);
  }

  async archiveStore(
    storeId: string,
    actorUserId?: string,
  ): Promise<AdminStoreResponseDto> {
    await this.findStoreOrThrow(storeId);
    const store = await this.updateWithMail(
      storeId,
      { status: OrganizationStatus.ARCHIVED },
      actorUserId,
    );
    return mapStore(store);
  }

  private async updateWithMail(
    storeId: string,
    data: Prisma.OrganizationUpdateInput,
    actorUserId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizations WHERE id=${storeId}::uuid FOR UPDATE`;
      const previous = await tx.organization.findUniqueOrThrow({
        where: { id: storeId },
      });
      const updated = await tx.organization.update({
        where: { id: storeId },
        data,
      });
      if (updated.status === OrganizationStatus.ARCHIVED) {
        if (
          await tx.shopifyBillingAgreement.count({
            where: {
              organizationId: storeId,
              externalSubscriptionId: { not: null },
              status: { in: ["ACTIVE", "FROZEN", "PENDING"] },
            },
          })
        )
          throw new ApiErrorException(
            HttpStatus.CONFLICT,
            "SHOPIFY_BILLING_CANCEL_REQUIRED",
            "Cancel this Store's Shopify subscription and pending approvals before archiving it.",
          );
        await this.disconnectArchivedStoreIntegrations(
          tx,
          storeId,
          actorUserId,
        );
      }
      if (this.mail && previous.status !== updated.status) {
        const code =
          updated.status === "SUSPENDED"
            ? "STORE_SUSPENDED"
            : updated.status === "ACTIVE"
              ? "STORE_REACTIVATED"
              : updated.status === "ARCHIVED"
                ? "STORE_ARCHIVED"
                : null;
        if (code)
          await this.mail!.storeEvent(
            tx,
            code,
            storeId,
            `${storeId}:${updated.updatedAt.toISOString()}`,
          );
      }
      return updated;
    });
  }

  private async disconnectArchivedStoreIntegrations(
    tx: Prisma.TransactionClient,
    storeId: string,
    actorUserId?: string,
  ): Promise<void> {
    const integrations = await tx.integration.findMany({
      where: { organizationId: storeId },
      select: { id: true, type: true, status: true },
    });
    const integrationIds = integrations.map(({ id }) => id);
    const now = new Date();

    await tx.integrationProviderCredential.deleteMany({
      where: { organizationId: storeId },
    });
    await tx.integrationOauthState.deleteMany({
      where: { organizationId: storeId, consumedAt: null },
    });
    await tx.shopifyLinkSession.deleteMany({
      where: { organizationId: storeId, redeemedAt: null },
    });
    await tx.wooCommerceLinkSession.deleteMany({
      where: { organizationId: storeId, redeemedAt: null },
    });
    await tx.integrationCredential.updateMany({
      where: {
        organizationId: storeId,
        status: IntegrationCredentialStatus.ACTIVE,
      },
      data: { status: IntegrationCredentialStatus.REVOKED, revokedAt: now },
    });
    if (integrationIds.length > 0) {
      const mappings = await tx.externalProductMapping.findMany({
        where: {
          integrationId: { in: integrationIds },
          externalVariantId: null,
        },
        select: { productId: true },
      });
      const productIds = [
        ...new Set(mappings.map(({ productId }) => productId)),
      ];
      if (productIds.length > 0) {
        await tx.product.updateMany({
          where: { id: { in: productIds }, organizationId: storeId },
          data: { active: false },
        });
      }
      await tx.externalProductMapping.updateMany({
        where: { integrationId: { in: integrationIds } },
        // A restored Store must accept a fresh full snapshot even when the
        // source product's updated timestamp has not changed since archiving.
        data: {
          status: ExternalProductMappingStatus.ARCHIVED,
          externalUpdatedAt: null,
        },
      });
      await tx.integration.updateMany({
        where: { organizationId: storeId },
        data: {
          status: IntegrationStatus.DISCONNECTED,
          externalAccountId: null,
          externalAccountName: null,
          metadata: Prisma.DbNull,
          disconnectedAt: now,
        },
      });
      for (const integration of integrations) {
        if (integration.status === IntegrationStatus.DISCONNECTED) continue;
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            action: "STORE_ARCHIVE_INTEGRATION_DISCONNECTED",
            actorUserId,
            organizationId: storeId,
            resourceType: "integration",
            resourceId: integration.id,
            metadata: { type: integration.type },
          },
        });
      }
    }
  }

  async listStoreKiosks(storeId: string) {
    await this.findStoreOrThrow(storeId);
    const data = await this.prisma.kioskDevice.findMany({
      where: {
        organizationId: storeId,
        status: { not: KioskDeviceStatus.DELETED },
      },
      include: assignmentInclude(),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
    return { data: data.map((device) => mapDevice(device)) };
  }

  async getRegionalSettings(storeId: string) {
    const store = await this.findStoreOrThrow(storeId);
    return {
      timezone: store.timezone,
      catalogCurrency: store.catalogCurrency,
      dateFormat: store.regionalDateFormat,
      timeFormat: store.regionalTimeFormat,
      platformCurrency:
        await this.garmentPreviewSettings.platformDefaultCurrency(),
    };
  }

  async updateRegionalSettings(
    storeId: string,
    settings: StoreRegionalSettingsDto,
  ) {
    await this.prisma.organization.update({
      where: { id: storeId, status: OrganizationStatus.ACTIVE },
      data: {
        timezone: settings.timezone,
        catalogCurrency: settings.catalogCurrency,
        regionalDateFormat: settings.dateFormat,
        regionalTimeFormat: settings.timeFormat,
      },
    });
    return this.getRegionalSettings(storeId);
  }

  async listStoreProducts(
    storeId: string,
    query: StoreProductListQueryDto,
  ): Promise<StoreProductListResponseDto> {
    const store = await this.findStoreOrThrow(storeId);
    const page = boundedPositiveInt(query.page, defaultPage);
    const pageSize = Math.min(
      boundedPositiveInt(query.pageSize, defaultPageSize),
      maxPageSize,
    );
    const where = storeProductWhere(storeId, query);
    const [countRows, rows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ total: bigint | number }>>`
        SELECT COUNT(*) AS total
        FROM products p
        INNER JOIN product_categories c ON c.id = p.category_id
        WHERE ${where}
      `,
      this.prisma.$queryRaw<StoreProductRow[]>`
        ${storeProductSelect()}
        WHERE ${where}
        ORDER BY p.updated_at DESC, p.name ASC, p.id ASC
        LIMIT ${pageSize}
        OFFSET ${(page - 1) * pageSize}
      `,
    ]);
    const total = Number(countRows[0]?.total ?? 0);
    return {
      data: rows.map((row) => this.mapStoreProduct(row)),
      defaultCurrency:
        store.catalogCurrency ??
        (await this.garmentPreviewSettings.platformDefaultCurrency()),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        hasMore: page * pageSize < total,
      },
    };
  }

  async createStoreProduct(
    storeId: string,
    input: CreateStoreProductDto,
  ): Promise<StoreProductDto> {
    const store = await this.findStoreOrThrow(storeId);
    const category = await this.ensureStoreProductCategory(
      storeId,
      input.categoryName,
      input.audience,
    );
    const productId = createSelfxId();
    const barcode = await this.nextNativeProductBarcode(storeId);
    const slug = normalizeProductSlug(input.slug ?? slugFromName(input.name));
    const productKind = resolveCreateProductKind(input, throwProductInvalid);
    const image = normalizeProductImage(storeId, input.image);
    assertJewelleryProductImageDimensions(
      productKind,
      image,
      throwProductInvalid,
    );
    const price = normalizePrice(
      input.priceAmountCents,
      store.catalogCurrency,
      await this.garmentPreviewSettings.platformDefaultCurrency(),
    );
    const generationFields =
      productKind.productVertical === "JEWELLERY"
        ? jewelleryLegacyGarmentFields(productKind.jewelleryType)
        : {
            garmentIntent: input.garmentIntent?.trim() || "TOP",
            garmentCategory: normalizeStoreProductGarmentCategory(
              input.garmentCategory,
            ),
            garmentPhotoType: input.garmentPhotoType?.trim() || "AUTO",
          };
    const active = input.active ?? input.vtoEnabled ?? true;
    try {
      const rows = await this.prisma.$queryRaw<StoreProductRow[]>`
        INSERT INTO products (
          id,
          catalog_key,
          scope,
          organization_id,
          category_id,
          name,
          slug,
          description,
          audience,
          active,
          vto_enabled,
          price_amount_cents,
          price_currency,
          product_url,
          product_vertical,
          jewellery_type,
          garment_intent,
          garment_category,
          garment_photo_type,
          barcode,
          image_url,
          image_storage_key,
          image_content_type,
          image_width,
          image_height
        )
        VALUES (
          ${productId}::uuid,
          ${storeProductCatalogKey(storeId, slug)},
          ${CatalogProductScope.STORE}::"CatalogProductScope",
          ${storeId}::uuid,
          ${category.id}::uuid,
          ${input.name.trim()},
          ${slug},
          ${nullableTrim(input.description ?? undefined)},
          ${input.audience?.trim() || "all"},
          ${active},
          ${active},
          ${price.amountCents},
          ${price.currency},
          ${nullableTrim(input.productUrl ?? undefined)},
          ${productVerticalSql(productKind.productVertical)},
          ${jewelleryTypeSql(productKind.jewelleryType)},
          ${generationFields.garmentIntent},
          ${generationFields.garmentCategory},
          ${generationFields.garmentPhotoType},
          ${barcode},
          ${image.url},
          ${image.storageKey},
          ${image.contentType},
          ${image.width},
          ${image.height}
        )
        RETURNING
          id,
          name,
          slug,
          description,
          audience,
          category_id,
          active,
          vto_enabled,
          price_amount_cents,
          price_currency,
          product_url,
          product_vertical,
          jewellery_type,
          garment_intent,
          garment_category,
          garment_photo_type,
          barcode,
          image_url,
          image_storage_key,
          image_content_type,
          image_width,
          image_height,
          created_at,
          updated_at,
          (SELECT name FROM product_categories WHERE id = category_id) AS category_name,
          (SELECT slug FROM product_categories WHERE id = category_id) AS category_slug
      `;
      const created = rows[0];
      if (!created) {
        throwProductInvalid("Product could not be created.");
      }
      return this.mapStoreProduct(created);
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          STORE_ERROR_CODES.productSlugConflict,
          "Product slug is already in use for this Store.",
        );
      }
      throw error;
    }
  }

  async setImportedProductsVtoEnabled(
    storeId: string,
    input: BulkImportedProductVtoDto,
  ): Promise<Omit<BulkImportedProductVtoResponseDto, "updatedDevices">> {
    const store = await this.findStoreOrThrow(storeId);
    assertStoreActive(store);
    const importedWhere: Prisma.ProductWhereInput = {
      scope: CatalogProductScope.STORE,
      organizationId: storeId,
      productVertical: input.productVertical,
      externalMappings: {
        some: {
          organizationId: storeId,
          externalVariantId: null,
          status: ExternalProductMappingStatus.ACTIVE,
        },
      },
    };
    const eligibleWhere: Prisma.ProductWhereInput = input.enabled
      ? {
          ...importedWhere,
          active: true,
          OR: [{ imageStorageKey: { not: null } }, { imageUrl: { not: null } }],
        }
      : importedWhere;
    const [matchedImportedProducts, eligibleProducts, updated] =
      await Promise.all([
        this.prisma.product.count({ where: importedWhere }),
        this.prisma.product.count({ where: eligibleWhere }),
        this.prisma.product.updateMany({
          where: {
            ...eligibleWhere,
            vtoEnabled: { not: input.enabled },
          },
          data: { vtoEnabled: input.enabled },
        }),
      ]);

    return {
      enabled: input.enabled,
      productVertical: input.productVertical,
      matchedImportedProducts,
      eligibleProducts,
      updatedProducts: updated.count,
    };
  }

  async updateStoreProduct(
    storeId: string,
    productId: string,
    input: UpdateStoreProductDto,
  ): Promise<StoreProductDto> {
    const store = await this.findStoreOrThrow(storeId);
    const existing = await this.requireStoreProductRow(storeId, productId);
    if (existing.catalog_source && existing.catalog_source !== "SELFX") {
      const allowed = new Set([
        "vtoEnabled",
        "productVertical",
        "jewelleryType",
        "categoryName",
        "garmentIntent",
        "garmentCategory",
        "garmentPhotoType",
      ]);
      if (
        Object.entries(input).some(
          ([key, value]) => value !== undefined && !allowed.has(key),
        )
      ) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          "PRODUCT_EXTERNALLY_MANAGED",
          "Edit product details, images, pricing and stock on the original commerce website.",
        );
      }
    }
    const productKind = resolveUpdateProductKind(
      existing,
      input,
      throwProductInvalid,
    );
    if (
      input.image === undefined &&
      productKind.productVertical === "JEWELLERY" &&
      (input.productVertical !== undefined ||
        input.jewelleryType !== undefined ||
        input.active === true ||
        input.vtoEnabled === true)
    ) {
      assertJewelleryProductImageDimensions(
        productKind,
        { width: existing.image_width, height: existing.image_height },
        throwProductInvalid,
      );
    }
    const assignments: Prisma.Sql[] = [];
    if (input.name !== undefined) {
      assignments.push(Prisma.sql`name = ${input.name.trim()}`);
    }
    if (input.slug !== undefined) {
      const slug = normalizeProductSlug(input.slug);
      assignments.push(Prisma.sql`slug = ${slug}`);
      assignments.push(
        Prisma.sql`catalog_key = ${storeProductCatalogKey(storeId, slug)}`,
      );
    }
    if (input.categoryName !== undefined) {
      const category = await this.ensureStoreProductCategory(
        storeId,
        input.categoryName,
        input.audience,
      );
      assignments.push(Prisma.sql`category_id = ${category.id}::uuid`);
    }
    if (input.description !== undefined) {
      assignments.push(
        Prisma.sql`description = ${nullableTrim(input.description ?? undefined)}`,
      );
    }
    if (input.audience !== undefined) {
      assignments.push(
        Prisma.sql`audience = ${input.audience.trim() || "all"}`,
      );
    }
    if (input.priceAmountCents !== undefined) {
      const price = normalizePrice(
        input.priceAmountCents,
        existing.price_currency ?? store.catalogCurrency,
        await this.garmentPreviewSettings.platformDefaultCurrency(),
      );
      assignments.push(Prisma.sql`price_amount_cents = ${price.amountCents}`);
      assignments.push(Prisma.sql`price_currency = ${price.currency}`);
    }
    if (input.productUrl !== undefined) {
      assignments.push(
        Prisma.sql`product_url = ${nullableTrim(input.productUrl ?? undefined)}`,
      );
    }
    if (
      input.productVertical !== undefined ||
      input.jewelleryType !== undefined
    ) {
      assignments.push(
        Prisma.sql`product_vertical = ${productVerticalSql(productKind.productVertical)}`,
      );
      assignments.push(
        Prisma.sql`jewellery_type = ${jewelleryTypeSql(productKind.jewelleryType)}`,
      );
      if (productKind.productVertical === "JEWELLERY") {
        const fields = jewelleryLegacyGarmentFields(productKind.jewelleryType);
        assignments.push(Prisma.sql`garment_intent = ${fields.garmentIntent}`);
        assignments.push(
          Prisma.sql`garment_category = ${fields.garmentCategory}`,
        );
        assignments.push(
          Prisma.sql`garment_photo_type = ${fields.garmentPhotoType}`,
        );
      } else if (existing.product_vertical === "JEWELLERY") {
        assignments.push(
          Prisma.sql`garment_intent = ${input.garmentIntent?.trim() || "TOP"}`,
        );
        assignments.push(
          Prisma.sql`garment_category = ${normalizeStoreProductGarmentCategory(input.garmentCategory)}`,
        );
        assignments.push(
          Prisma.sql`garment_photo_type = ${input.garmentPhotoType?.trim() || "AUTO"}`,
        );
      }
    } else {
      if (existing.product_vertical === "GARMENT") {
        if (input.garmentIntent !== undefined) {
          assignments.push(
            Prisma.sql`garment_intent = ${input.garmentIntent.trim() || "TOP"}`,
          );
        }
        if (input.garmentCategory !== undefined) {
          const garmentCategory = normalizeStoreProductGarmentCategory(
            input.garmentCategory,
          );
          assignments.push(Prisma.sql`garment_category = ${garmentCategory}`);
        }
        if (input.garmentPhotoType !== undefined) {
          assignments.push(
            Prisma.sql`garment_photo_type = ${input.garmentPhotoType.trim() || "AUTO"}`,
          );
        }
      }
    }
    if (existing.catalog_source && existing.catalog_source !== "SELFX") {
      if (input.vtoEnabled !== undefined) {
        assignments.push(Prisma.sql`vto_enabled = ${input.vtoEnabled}`);
      }
    } else {
      const active = input.active ?? input.vtoEnabled;
      if (active !== undefined) {
        assignments.push(Prisma.sql`active = ${active}`);
        assignments.push(Prisma.sql`vto_enabled = ${active}`);
      }
    }
    if (input.image !== undefined) {
      const image = normalizeProductImage(storeId, input.image);
      assertJewelleryProductImageDimensions(
        productKind,
        image,
        throwProductInvalid,
      );
      assignments.push(Prisma.sql`image_url = ${image.url}`);
      assignments.push(Prisma.sql`image_storage_key = ${image.storageKey}`);
      assignments.push(Prisma.sql`image_content_type = ${image.contentType}`);
      assignments.push(Prisma.sql`image_width = ${image.width}`);
      assignments.push(Prisma.sql`image_height = ${image.height}`);
    }
    if (assignments.length === 0) {
      return this.getStoreProduct(storeId, productId);
    }
    assignments.push(Prisma.sql`updated_at = CURRENT_TIMESTAMP`);
    try {
      const rows = await this.prisma.$queryRaw<StoreProductRow[]>`
        UPDATE products
        SET ${Prisma.join(assignments, ", ")}
        WHERE id = ${productId}::uuid
          AND scope::text = 'STORE'
          AND organization_id = ${storeId}::uuid
        RETURNING
          id,
          name,
          slug,
          description,
          audience,
          category_id,
          active,
          vto_enabled,
          price_amount_cents,
          price_currency,
          product_url,
          product_vertical,
          jewellery_type,
          garment_intent,
          garment_category,
          garment_photo_type,
          image_url,
          image_storage_key,
          image_content_type,
          image_width,
          image_height,
          created_at,
          updated_at,
          (SELECT name FROM product_categories WHERE id = category_id) AS category_name,
          (SELECT slug FROM product_categories WHERE id = category_id) AS category_slug
      `;
      if (!rows[0]) {
        throwStoreProductNotFound();
      }
      return this.mapStoreProduct(rows[0]);
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          STORE_ERROR_CODES.productSlugConflict,
          "Product slug is already in use for this Store.",
        );
      }
      throw error;
    }
  }

  async createStoreProductImageUploadIntent(
    storeId: string,
    input: CreateStoreProductImageUploadDto,
  ): Promise<StoreProductImageUploadIntentDto> {
    await this.findStoreOrThrow(storeId);
    const contentType = normalizeUploadedImageContentType(input.contentType);
    if (!contentType || input.sizeBytes > maxProductImageBytes) {
      throwProductInvalid("Product image upload is invalid.");
    }
    const storageKey = storeProductImageObjectKeyFor(storeId, contentType);
    const now = new Date();
    return {
      storageKey,
      uploadUrl: this.requireStorage().createUploadUrl({
        key: storageKey,
        contentType,
        expiresInSeconds: productUploadIntentTtlSeconds,
      }),
      method: "PUT",
      expiresAt: new Date(
        now.getTime() + productUploadIntentTtlSeconds * 1000,
      ).toISOString(),
      headers: { "Content-Type": contentType },
      maxImageBytes: maxProductImageBytes,
      supportedContentTypes: [...productUploadContentTypes],
    };
  }

  async deleteStoreProduct(
    storeId: string,
    productId: string,
  ): Promise<StoreProductDto> {
    const existing = await this.requireStoreProductRow(storeId, productId);
    if (existing.catalog_source && existing.catalog_source !== "SELFX")
      throw new ApiErrorException(
        HttpStatus.CONFLICT,
        "PRODUCT_EXTERNALLY_MANAGED",
        "Delete the product on its original website, or disable Try-On in SelfX.",
      );
    const deleted = this.mapStoreProduct(existing);
    try {
      await this.prisma.$executeRaw`
      DELETE FROM products
      WHERE id = ${productId}::uuid
        AND scope::text = 'STORE'
        AND organization_id = ${storeId}::uuid
    `;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2003" ||
          (error.code === "P2010" && error.meta?.code === "23503"))
      ) {
        throw new ApiErrorException(
          HttpStatus.CONFLICT,
          "PRODUCT_SHOPPING_HISTORY_EXISTS",
          "This product is referenced by a cart or order. Deactivate it instead to preserve shopping history.",
        );
      }
      throw error;
    }
    await this.deleteProductImageIfStored(existing.image_storage_key);
    return deleted;
  }

  async pairStoreKiosk(
    actorUserId: string,
    storeId: string,
    input: PairStoreKioskDto,
  ): Promise<StoreKioskPairResponseDto> {
    const store = await this.findStoreOrThrow(storeId);
    assertStoreActive(store);
    return {
      device: await this.kiosks.pairKiosk(
        actorUserId,
        pairStoreKioskToPairKioskDto(input, store.id),
      ),
    };
  }

  async assignKioskToStore(
    actorUserId: string,
    storeId: string,
    kioskDeviceId: string,
  ): Promise<StoreKioskDeviceResponseDto> {
    const store = await this.findStoreOrThrow(storeId);
    assertStoreActive(store);
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.kioskDevice.findUnique({
        where: { id: kioskDeviceId },
      });
      if (!existing || existing.status === KioskDeviceStatus.DELETED) {
        throw new ApiErrorException(
          HttpStatus.NOT_FOUND,
          STORE_ERROR_CODES.kioskNotFound,
          "Kiosk device was not found.",
        );
      }
      const device = await tx.kioskDevice.update({
        where: { id: kioskDeviceId },
        data: {
          assignmentScope: KioskAssignmentScope.ORGANIZATION,
          organizationId: store.id,
          storeId: null,
        },
        include: assignmentInclude(),
      });
      await tx.auditLog.create({
        data: {
          id: createSelfxId(),
          action: "KIOSK_ASSIGNED",
          actorUserId,
          organizationId: store.id,
          resourceType: "kiosk_device",
          resourceId: kioskDeviceId,
          metadata: {
            assignment_scope: KioskAssignmentScope.ORGANIZATION,
            product_store_id: store.id,
          },
        },
      });
      return device;
    });
    return mapDevice(updated);
  }

  async getStoreKiosk(
    storeId: string,
    kioskDeviceId: string,
  ): Promise<StoreKioskDeviceResponseDto> {
    return mapDevice(await this.requireKioskInStore(storeId, kioskDeviceId));
  }

  async requireKioskInStore(
    storeId: string,
    kioskDeviceId: string,
  ): Promise<DeviceWithAssignment> {
    await this.findStoreOrThrow(storeId);
    const device = await this.prisma.kioskDevice.findUnique({
      where: { id: kioskDeviceId },
      include: assignmentInclude(),
    });
    if (!device || device.status === KioskDeviceStatus.DELETED) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        STORE_ERROR_CODES.kioskNotFound,
        "Kiosk device was not found.",
      );
    }
    if (device.organizationId !== storeId) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        STORE_ERROR_CODES.kioskStoreMismatch,
        "Kiosk device was not found for this store.",
      );
    }
    return device;
  }

  async getStoreProduct(
    storeId: string,
    productId: string,
  ): Promise<StoreProductDto> {
    const rows = await this.prisma.$queryRaw<StoreProductRow[]>`
      ${storeProductSelect()}
      WHERE p.id = ${productId}::uuid
        AND p.scope::text = 'STORE'
        AND p.organization_id = ${storeId}::uuid
      LIMIT 1
    `;
    if (!rows[0]) {
      throwStoreProductNotFound();
    }
    return this.mapStoreProduct(rows[0]);
  }

  async getStoreProductByBarcode(
    storeId: string,
    barcode: string,
  ): Promise<StoreProductDto> {
    const normalizedBarcode = normalizeNativeProductBarcode(barcode);
    const rows = await this.prisma.$queryRaw<StoreProductRow[]>`
      ${storeProductSelect()}
      WHERE p.barcode = ${normalizedBarcode}
        AND p.scope::text = 'STORE'
        AND p.organization_id = ${storeId}::uuid
      LIMIT 1
    `;
    if (!rows[0]) {
      throwStoreProductNotFound();
    }
    return this.mapStoreProduct(rows[0]);
  }

  async getProductLabelSettings(
    storeId: string,
  ): Promise<StoreProductLabelSettingsDto> {
    const store = await this.findStoreOrThrow(storeId);
    return productLabelSettingsFromValue(store.settings, store.barcodePrefix);
  }

  async updateProductLabelSettings(
    storeId: string,
    input: UpdateStoreProductLabelSettingsDto,
  ): Promise<StoreProductLabelSettingsDto> {
    const store = await this.findStoreOrThrow(storeId);
    await this.prisma.organization.update({
      where: { id: storeId },
      data: {
        settings: productLabelSettingsToValue(store.settings, input),
      },
    });
    return this.getProductLabelSettings(storeId);
  }

  private async requireStoreProductRow(
    storeId: string,
    productId: string,
  ): Promise<StoreProductRow> {
    const rows = await this.prisma.$queryRaw<StoreProductRow[]>`
      ${storeProductSelect()}
      WHERE p.id = ${productId}::uuid
        AND p.scope::text = 'STORE'
        AND p.organization_id = ${storeId}::uuid
      LIMIT 1
    `;
    if (!rows[0]) {
      throwStoreProductNotFound();
    }
    return rows[0];
  }

  private async ensureStoreProductCategory(
    storeId: string,
    name: string,
    audience?: string,
  ): Promise<{ id: string; name: string; slug: string }> {
    const categoryName = name.trim();
    if (!categoryName) {
      throwProductInvalid("Product category is required.");
    }
    const slug = slugFromName(categoryName);
    const catalogKey = `store:${storeId}:category:${slug}`;
    const existing = await this.prisma.productCategory.findUnique({
      where: { catalogKey },
      select: { id: true, name: true, slug: true },
    });
    if (existing) {
      return existing;
    }
    const created = await this.prisma.productCategory.create({
      data: {
        id: createSelfxId(),
        catalogKey,
        scope: CatalogProductScope.STORE,
        organizationId: storeId,
        name: categoryName,
        slug,
        audience: audience?.trim() || null,
        active: true,
      },
      select: { id: true, name: true, slug: true },
    });
    return created;
  }

  private mapStoreProduct(row: StoreProductRow): StoreProductDto {
    return {
      catalogSource: row.catalog_source ?? "SELFX",
      barcode: row.barcode,
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      audience: row.audience,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categorySlug: row.category_slug,
      active: row.active,
      vtoEnabled: row.vto_enabled,
      priceAmountCents: row.price_amount_cents,
      priceCurrency: row.price_currency,
      productUrl: row.product_url,
      productVertical: row.product_vertical,
      jewelleryType: row.jewellery_type,
      garmentIntent: row.garment_intent,
      garmentCategory: row.garment_category,
      garmentPhotoType: row.garment_photo_type,
      image: {
        url: row.image_url ?? this.productReadUrl(row.image_storage_key),
        storageKey: row.image_storage_key,
        contentType: row.image_content_type,
        width: row.image_width,
        height: row.image_height,
      },
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }

  private productReadUrl(storageKey: string | null): string | null {
    if (!storageKey) {
      return null;
    }
    return this.requireStorage().createReadUrl({
      key: storageKey,
      expiresInSeconds: catalogReadUrlTtlSeconds,
    });
  }

  private async nextNativeProductBarcode(storeId: string): Promise<string> {
    try {
      return await allocateStoreProductBarcode(this.prisma, storeId);
    } catch {
      throwProductInvalid("A product barcode could not be allocated.");
    }
  }

  private async deleteProductImageIfStored(
    storageKey: string | null,
  ): Promise<void> {
    if (!storageKey) {
      return;
    }
    try {
      await this.requireStorage().deleteObject(storageKey);
    } catch {
      // Product deletion must not fail after the database row is gone.
    }
  }

  private requireStorage(): ObjectStorageService {
    if (!this.storage) {
      throw new ApiErrorException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "OBJECT_STORAGE_NOT_CONFIGURED",
        "Object storage is not configured for product images.",
      );
    }
    return this.storage;
  }

  private async findStoreOrThrow(storeId: string): Promise<Organization> {
    const store = await this.prisma.organization.findUnique({
      where: { id: storeId },
    });
    if (!store || store.status === OrganizationStatus.ARCHIVED) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        STORE_ERROR_CODES.storeNotFound,
        "Store was not found.",
      );
    }
    return store;
  }

  private async updatedStoreSettings(
    storeId: string,
    input: UpdateAdminStoreDto,
  ): Promise<Prisma.InputJsonValue | undefined> {
    const profileInput = storeProfileInput(input);
    if (Object.keys(profileInput).length === 0) {
      return undefined;
    }
    const existing = await this.prisma.organization.findUnique({
      where: { id: storeId },
      select: { settings: true },
    });
    return mergeStoreProfile(existing?.settings, profileInput);
  }

  private async kioskStatsForStores(
    storeIds: string[],
  ): Promise<Map<string, StoreStats>> {
    const stats = new Map<string, StoreStats>();
    for (const storeId of storeIds) {
      stats.set(storeId, {
        totalKiosks: 0,
        activeKiosks: 0,
        offlineKiosks: 0,
        lastActivityAt: null,
      });
    }
    if (storeIds.length === 0) {
      return stats;
    }
    const grouped = await this.prisma.kioskDevice.groupBy({
      by: ["organizationId", "status"],
      where: {
        organizationId: { in: storeIds },
        status: { not: KioskDeviceStatus.DELETED },
      },
      _count: { _all: true },
      _max: { lastSeenAt: true },
    });
    for (const row of grouped) {
      if (!row.organizationId) {
        continue;
      }
      const current = stats.get(row.organizationId);
      if (!current) {
        continue;
      }
      current.totalKiosks += row._count._all;
      if (row.status === KioskDeviceStatus.ACTIVE) {
        current.activeKiosks += row._count._all;
      }
      if (
        row._max.lastSeenAt &&
        (!current.lastActivityAt ||
          row._max.lastSeenAt > current.lastActivityAt)
      ) {
        current.lastActivityAt = row._max.lastSeenAt;
      }
    }
    return stats;
  }
}

function storeWhere(
  query: AdminStoreListQueryDto,
): Prisma.OrganizationWhereInput {
  const search = query.search?.trim();
  return {
    status: organizationStatusFilter(query.status),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { slug: { contains: search.toLowerCase(), mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

function storeProductWhere(
  storeId: string,
  query: StoreProductListQueryDto,
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p.scope::text = 'STORE'`,
    Prisma.sql`p.organization_id = ${storeId}::uuid`,
  ];
  const search = query.search?.trim();
  if (search) {
    conditions.push(
      Prisma.sql`(p.name ILIKE ${`%${search}%`} OR p.slug ILIKE ${`%${search.toLowerCase()}%`} OR c.name ILIKE ${`%${search}%`})`,
    );
  }
  if (query.status === "ACTIVE") {
    conditions.push(Prisma.sql`p.active = true`);
  } else if (query.status === "INACTIVE") {
    conditions.push(Prisma.sql`p.active = false`);
  } else if (query.status === "VTO_ENABLED") {
    conditions.push(Prisma.sql`p.active = true`);
    conditions.push(Prisma.sql`p.vto_enabled = true`);
  }
  if (query.productVertical) {
    conditions.push(
      Prisma.sql`p.product_vertical::text = ${query.productVertical}`,
    );
  }
  return Prisma.join(conditions, " AND ");
}

function storeProductSelect(): Prisma.Sql {
  return Prisma.sql`
    SELECT
      COALESCE((SELECT i.type::text FROM external_product_mappings m JOIN integrations i ON i.id = m.integration_id WHERE m.product_id = p.id AND m.organization_id = p.organization_id AND m.external_variant_id IS NULL ORDER BY m.created_at LIMIT 1), 'SELFX') AS catalog_source,
      p.id,
      p.barcode,
      p.name,
      p.slug,
      p.description,
      p.audience,
      p.category_id,
      c.name AS category_name,
      c.slug AS category_slug,
      p.active,
      p.vto_enabled,
      p.price_amount_cents,
      p.price_currency,
      p.product_url,
      p.product_vertical,
      p.jewellery_type,
      p.garment_intent,
      p.garment_category,
      p.garment_photo_type,
      p.image_url,
      p.image_storage_key,
      p.image_content_type,
      p.image_width,
      p.image_height,
      p.created_at,
      p.updated_at
    FROM products p
    INNER JOIN product_categories c ON c.id = p.category_id
  `;
}

function organizationStatusFilter(
  status: AdminStoreStatus | "ALL" | undefined,
): Prisma.EnumOrganizationStatusFilter | OrganizationStatus | undefined {
  if (status === "ALL") return undefined;
  if (status === AdminStoreStatus.ARCHIVED) return OrganizationStatus.ARCHIVED;
  if (status === AdminStoreStatus.ACTIVE) {
    return OrganizationStatus.ACTIVE;
  }
  if (status === AdminStoreStatus.INACTIVE) {
    return {
      notIn: [OrganizationStatus.ACTIVE, OrganizationStatus.ARCHIVED],
    };
  }
  return { not: OrganizationStatus.ARCHIVED };
}

function storeOrderBy(
  sort: AdminStoreListQueryDto["sort"],
): Prisma.OrganizationOrderByWithRelationInput[] {
  switch (sort) {
    case "createdAsc":
      return [{ createdAt: "asc" }, { id: "asc" }];
    case "nameAsc":
      return [{ name: "asc" }, { id: "asc" }];
    case "nameDesc":
      return [{ name: "desc" }, { id: "desc" }];
    case "createdDesc":
    default:
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

function mapStore(
  store: Organization,
  stats: StoreStats = {
    totalKiosks: 0,
    activeKiosks: 0,
    offlineKiosks: 0,
    lastActivityAt: null,
  },
  subscription?: StoreSubscriptionSummaryDto,
): AdminStoreResponseDto {
  const profile = storeProfileFromSettings(store.settings);
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    status: storeStatusFromOrganizationStatus(store.status),
    contactEmail: profile.contactEmail ?? null,
    contactPhone: profile.contactPhone ?? null,
    website: profile.website ?? null,
    address: profile.address ?? null,
    city: profile.city ?? null,
    stateRegion: profile.stateRegion ?? null,
    postalCode: profile.postalCode ?? null,
    country: profile.country ?? null,
    timezone: store.timezone,
    totalKiosks: stats.totalKiosks,
    activeKiosks: stats.activeKiosks,
    offlineKiosks: stats.offlineKiosks,
    lastActivityAt: stats.lastActivityAt?.toISOString() ?? null,
    createdAt: store.createdAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
    subscription,
    internalLegacyModel: "ORGANIZATION_AS_STORE",
  };
}

function storeStatusFromOrganizationStatus(
  status: OrganizationStatus,
): AdminStoreStatus {
  if (status === OrganizationStatus.ARCHIVED) return AdminStoreStatus.ARCHIVED;
  return status === OrganizationStatus.ACTIVE
    ? AdminStoreStatus.ACTIVE
    : AdminStoreStatus.INACTIVE;
}

function organizationStatusFromStoreStatus(
  status: AdminStoreStatus,
): OrganizationStatus {
  if (status === AdminStoreStatus.ARCHIVED)
    throw new ApiErrorException(
      HttpStatus.BAD_REQUEST,
      "STORE_ARCHIVE_ACTION_REQUIRED",
      "Use the explicit Archive Store action.",
    );
  return status === AdminStoreStatus.ACTIVE
    ? OrganizationStatus.ACTIVE
    : OrganizationStatus.SUSPENDED;
}

function storeSettingsFromInput(
  input: CreateAdminStoreDto,
): Prisma.InputJsonValue {
  return mergeStoreProfile(null, storeProfileInput(input));
}

function defaultProductLabelBlocks(): StoreProductLabelSettingsDto["blocks"] {
  return [
    { id: "STORE_NAME", visible: true, align: "LEFT", emphasis: "BOLD" },
    { id: "PRODUCT_NAME", visible: true, align: "LEFT", emphasis: "BOLD" },
    { id: "PRICE", visible: true, align: "LEFT", emphasis: "LARGE" },
    { id: "BARCODE", visible: true, align: "CENTER", emphasis: "NORMAL" },
    {
      id: "BARCODE_NUMBER",
      visible: true,
      align: "CENTER",
      emphasis: "NORMAL",
    },
    { id: "CUSTOM_TEXT", visible: false, align: "LEFT", emphasis: "NORMAL" },
  ];
}

function productLabelSettingsFromValue(
  settings: Prisma.JsonValue | null | undefined,
  barcodePrefix: string | null,
): StoreProductLabelSettingsDto {
  const configured =
    isRecord(settings) && isRecord(settings.productLabels)
      ? settings.productLabels
      : null;
  const blocks = configured
    ? productLabelBlocksFromValue(configured.blocks)
    : null;
  return {
    labelSize:
      configured?.labelSize === "40X30" || configured?.labelSize === "50X60"
        ? configured.labelSize
        : "50X60",
    showDivider: configured?.showDivider === true,
    customText: stringOrNull(configured?.customText),
    blocks: blocks ?? defaultProductLabelBlocks(),
    barcodePrefix,
  };
}

function productLabelBlocksFromValue(
  value: unknown,
): StoreProductLabelSettingsDto["blocks"] | null {
  if (
    !Array.isArray(value) ||
    value.length !== PRODUCT_LABEL_BLOCK_IDS.length
  ) {
    return null;
  }
  const ids = new Set<string>();
  const blocks: StoreProductLabelSettingsDto["blocks"] = [];
  for (const valueBlock of value) {
    if (!isRecord(valueBlock)) return null;
    const id = valueBlock.id;
    const align = valueBlock.align;
    const emphasis = valueBlock.emphasis;
    if (
      typeof id !== "string" ||
      !PRODUCT_LABEL_BLOCK_IDS.includes(
        id as (typeof PRODUCT_LABEL_BLOCK_IDS)[number],
      ) ||
      ids.has(id) ||
      typeof valueBlock.visible !== "boolean" ||
      (align !== "LEFT" && align !== "CENTER" && align !== "RIGHT") ||
      (emphasis !== "NORMAL" && emphasis !== "BOLD" && emphasis !== "LARGE")
    ) {
      return null;
    }
    ids.add(id);
    blocks.push({
      id: id as (typeof PRODUCT_LABEL_BLOCK_IDS)[number],
      visible: valueBlock.visible,
      align,
      emphasis,
    });
  }
  return ids.size === PRODUCT_LABEL_BLOCK_IDS.length ? blocks : null;
}

function productLabelSettingsToValue(
  settings: Prisma.JsonValue | null | undefined,
  input: UpdateStoreProductLabelSettingsDto,
): Prisma.InputJsonValue {
  const base = (isRecord(settings) ? settings : {}) as Prisma.InputJsonObject;
  const value: Prisma.InputJsonObject = {
    ...base,
    productLabels: {
      labelSize: input.labelSize,
      showDivider: input.showDivider,
      customText: nullableTrim(input.customText),
      blocks: input.blocks.map((block) => ({
        id: block.id,
        visible: block.visible,
        align: block.align,
        emphasis: block.emphasis,
      })),
    },
  };
  return value;
}

function storeProfileInput(
  input: CreateAdminStoreDto | UpdateAdminStoreDto,
): StoreProfile {
  return {
    ...(input.contactEmail !== undefined
      ? { contactEmail: nullableTrim(input.contactEmail) }
      : {}),
    ...(input.contactPhone !== undefined
      ? { contactPhone: nullableTrim(input.contactPhone) }
      : {}),
    ...(input.website !== undefined
      ? { website: nullableTrim(input.website) }
      : {}),
    ...(input.address !== undefined
      ? { address: nullableTrim(input.address) }
      : {}),
    ...(input.city !== undefined ? { city: nullableTrim(input.city) } : {}),
    ...(input.stateRegion !== undefined
      ? { stateRegion: nullableTrim(input.stateRegion) }
      : {}),
    ...(input.postalCode !== undefined
      ? { postalCode: nullableTrim(input.postalCode) }
      : {}),
    ...(input.country !== undefined
      ? { country: nullableTrim(input.country) }
      : {}),
  };
}

function mergeStoreProfile(
  settings: Prisma.JsonValue | null | undefined,
  profile: StoreProfile,
): Prisma.InputJsonValue {
  const base = isRecord(settings) ? settings : {};
  const currentProfile = isRecord(base.storeProfile) ? base.storeProfile : {};
  return {
    ...base,
    storeProfile: {
      ...currentProfile,
      ...profile,
    },
  } as Prisma.InputJsonValue;
}

function storeProfileFromSettings(
  settings: Prisma.JsonValue | null,
): StoreProfile {
  if (!isRecord(settings) || !isRecord(settings.storeProfile)) {
    return {};
  }
  const profile = settings.storeProfile;
  return {
    contactEmail: stringOrNull(profile.contactEmail),
    contactPhone: stringOrNull(profile.contactPhone),
    website: stringOrNull(profile.website),
    address: stringOrNull(profile.address),
    city: stringOrNull(profile.city),
    stateRegion: stringOrNull(profile.stateRegion),
    postalCode: stringOrNull(profile.postalCode),
    country: stringOrNull(profile.country),
  };
}

function assertStoreActive(store: Organization): void {
  if (store.status !== OrganizationStatus.ACTIVE) {
    throw new ApiErrorException(
      HttpStatus.CONFLICT,
      STORE_ERROR_CODES.storeInactive,
      "Inactive stores cannot receive new kiosk assignments.",
    );
  }
}

function boundedPositiveInt(
  value: number | undefined,
  fallback: number,
): number {
  return Number.isInteger(value) && value && value > 0 ? value : fallback;
}

function normalizeSlug(value: string): string {
  const slug = value.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new ApiErrorException(
      HttpStatus.BAD_REQUEST,
      STORE_ERROR_CODES.storeSlugConflict,
      "Store slug must be URL-safe.",
    );
  }
  return slug;
}

function slugFromName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return slug || `store-${createSelfxId()}`;
}

function normalizeProductSlug(value: string): string {
  const slug = slugFromName(value);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throwProductInvalid("Product slug must be URL-safe.");
  }
  return slug.slice(0, 160);
}

function normalizeNativeProductBarcode(value: string): string {
  if (isValidEan13(value)) {
    return value;
  }
  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    STORE_ERROR_CODES.productBarcodeInvalid,
    "Barcode must be a valid 13-digit SelfX EAN-13 code.",
  );
}

function storeProductCatalogKey(storeId: string, slug: string): string {
  return `store:${storeId}:product:${slug}`;
}

function normalizeProductImage(
  storeId: string,
  image:
    | {
        url?: string | null;
        storageKey?: string | null;
        contentType?: string | null;
        width?: number | null;
        height?: number | null;
      }
    | null
    | undefined,
): {
  url: string | null;
  storageKey: string | null;
  contentType: string | null;
  width: number | null;
  height: number | null;
} {
  const url = nullableTrim(image?.url ?? undefined);
  const storageKey = nullableTrim(image?.storageKey ?? undefined);
  if (!url && !storageKey) {
    throwProductInvalid("Product image is required.");
  }
  if (storageKey && !storageKey.startsWith(`catalog/stores/${storeId}/`)) {
    throwProductInvalid("Product image upload does not belong to this Store.");
  }
  return {
    url,
    storageKey,
    contentType: nullableTrim(image?.contentType ?? undefined),
    width: positiveIntOrNull(image?.width),
    height: positiveIntOrNull(image?.height),
  };
}

function normalizeStoreProductGarmentCategory(
  value: string | null | undefined,
): string {
  const category = normalizeSelfxGarmentCategory(value);
  if (!category) {
    throwProductInvalid("Product garment category is invalid.");
  }
  return category;
}

function productVerticalSql(value: ProductVertical): Prisma.Sql {
  return Prisma.sql`${value}::"ProductVertical"`;
}

function jewelleryTypeSql(value: JewelleryType | null): Prisma.Sql {
  return value ? Prisma.sql`${value}::"JewelleryType"` : Prisma.sql`NULL`;
}

function normalizePrice(
  amountCents: number | null | undefined,
  currency: string | null | undefined,
  defaultCurrency: string,
): { amountCents: number | null; currency: string | null } {
  if (amountCents == null) {
    return { amountCents: null, currency: null };
  }
  return {
    amountCents,
    currency:
      nullableTrim(currency ?? undefined)?.toUpperCase() ?? defaultCurrency,
  };
}

function normalizeUploadedImageContentType(value: string): string | null {
  const contentType = value.split(";")[0]?.trim().toLowerCase();
  return contentType && productUploadContentTypeSet.has(contentType)
    ? contentType
    : null;
}

function storeProductImageObjectKeyFor(
  storeId: string,
  contentType: string,
): string {
  const extension =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : "jpg";
  return `catalog/stores/${storeId}/${createSelfxId()}.${extension}`;
}

function positiveIntOrNull(value: number | null | undefined): number | null {
  return Number.isInteger(value) && value && value > 0 ? value : null;
}

function nullableTrim(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function isUniqueConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" ||
      (error.code === "P2010" &&
        isRecord(error.meta) &&
        error.meta.code === "23505"))
  );
}

function throwProductInvalid(message: string): never {
  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    STORE_ERROR_CODES.productInvalid,
    message,
  );
}

function throwStoreProductNotFound(): never {
  throw new ApiErrorException(
    HttpStatus.NOT_FOUND,
    STORE_ERROR_CODES.productNotFound,
    "Product was not found for this Store.",
  );
}

function assignmentInclude() {
  return {
    organization: { select: { id: true, name: true } },
    store: { select: { id: true, name: true } },
    configuration: { select: { version: true } },
  } as const;
}
