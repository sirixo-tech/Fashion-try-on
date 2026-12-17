import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { type FastifyRequest } from "fastify";

import { AuthService } from "../auth/auth.service.js";
import { ApiErrorResponseDto } from "../auth/dto/auth-response.dto.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import {
  CreateKioskConfigurationAssetUploadDto,
  KioskConfigurationAssetUploadIntentDto,
  KioskConfigurationDto,
  KioskCatalogSyncResponseDto,
  KioskDeviceListResponseDto,
  UpdateKioskConfigurationDto,
} from "../kiosks/dto/kiosk.dto.js";
import { KioskConfigurationService } from "../kiosks/kiosk-configuration.service.js";
import {
  PLATFORM_PERMISSIONS,
  type PlatformPermission,
} from "../platform/platform-permissions.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import {
  STORE_PERMISSION_CODES,
  type StorePermissionCode,
} from "../rbac/store-permissions.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { AdminStoresService } from "./admin-stores.service.js";
import { StoreImpersonationService } from "./store-impersonation.service.js";
import {
  AdminStoreStatus,
  AdminStoreDetailResponseDto,
  AdminStoreListQueryDto,
  AdminStoreListResponseDto,
  AdminStoreResponseDto,
  AssignStorePricingPlanDto,
  BulkImportedProductVtoDto,
  BulkImportedProductVtoResponseDto,
  CreateAdminStoreDto,
  OnboardAdminStoreDto,
  CreateStoreProductDto,
  CreateStoreProductImageUploadDto,
  ManualStoreCreditAdjustmentDto,
  PairStoreKioskDto,
  RequestStoreCatalogSyncDto,
  StoreCreditDiagnosticsDto,
  StoreKioskDeviceResponseDto,
  StoreKioskPairResponseDto,
  StoreKioskModulesResponseDto,
  StoreProductDto,
  StoreProductImageUploadIntentDto,
  StoreProductLabelSettingsDto,
  StoreProductListQueryDto,
  StoreProductListResponseDto,
  StoreRegionalSettingsDto,
  StoreSubscriptionSummaryDto,
  StoreVirtualTryOnSettingsResponseDto,
  UpdateStoreProductDto,
  UpdateStoreProductLabelSettingsDto,
  UpdateStoreVirtualTryOnSettingsDto,
  UpdateStoreKioskModulesDto,
  UpdateAdminStoreDto,
} from "./dto/admin-store.dto.js";

@ApiTags("Platform Stores")
@ApiBearerAuth()
@Controller("api/v1/admin/stores")
export class AdminStoresController {
  constructor(
    private readonly auth: AuthService,
    private readonly platformAuthorization: PlatformAuthorizationService,
    private readonly stores: AdminStoresService,
    private readonly configurations: KioskConfigurationService,
    private readonly rbac: StoreRbacService,
    private readonly impersonation: StoreImpersonationService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List merchant Stores" })
  @ApiOkResponse({ type: AdminStoreListResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  async list(
    @Req() request: FastifyRequest,
    @Query() query: AdminStoreListQueryDto,
  ): Promise<AdminStoreListResponseDto> {
    await this.requirePermission(request, PLATFORM_PERMISSIONS.storesView);
    return this.stores.listStores(query, false);
  }

  @Post()
  @ApiOperation({ summary: "Create a merchant Store" })
  @ApiCreatedResponse({ type: AdminStoreResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
  async create(
    @Req() request: FastifyRequest,
    @Body() dto: CreateAdminStoreDto,
  ): Promise<AdminStoreResponseDto> {
    await this.requirePermission(request, PLATFORM_PERMISSIONS.storesCreate);
    return this.stores.createStore(dto);
  }

  @Post("onboard")
  @ApiOperation({
    summary: "Create an active Store, owner login and assigned plan atomically",
  })
  @ApiCreatedResponse({ type: AdminStoreResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
  async onboard(
    @Req() request: FastifyRequest,
    @Body() dto: OnboardAdminStoreDto,
  ): Promise<AdminStoreResponseDto> {
    const user = await this.requirePermission(
      request,
      PLATFORM_PERMISSIONS.storesCreate,
    );
    await this.requirePermission(request, PLATFORM_PERMISSIONS.pricingManage);
    return this.stores.onboardStore(dto, user.id);
  }

  @Get(":storeId/regional-settings")
  async regionalSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ) {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.stores.getRegionalSettings(storeId);
  }

  @Put(":storeId/regional-settings")
  async updateRegionalSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() settings: StoreRegionalSettingsDto,
  ) {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.stores.updateRegionalSettings(storeId, settings);
  }

  @Get(":storeId/product-label-settings")
  @ApiOperation({ summary: "Read Store product label settings" })
  @ApiOkResponse({ type: StoreProductLabelSettingsDto })
  async getProductLabelSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<StoreProductLabelSettingsDto> {
    await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesView,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getProductLabelSettings(storeId);
  }

  @Put(":storeId/product-label-settings")
  @ApiOperation({ summary: "Update Store product label settings" })
  @ApiOkResponse({ type: StoreProductLabelSettingsDto })
  async updateProductLabelSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: UpdateStoreProductLabelSettingsDto,
  ): Promise<StoreProductLabelSettingsDto> {
    await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesUpdate,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.stores.updateProductLabelSettings(storeId, dto);
  }

  @Get(":storeId")
  @ApiOperation({ summary: "Get one Store dashboard" })
  @ApiOkResponse({ type: AdminStoreDetailResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  async get(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<AdminStoreDetailResponseDto> {
    const user = await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesView,
      STORE_PERMISSION_CODES.storesView,
    );
    const access = await this.rbac.effectivePermissions(
      user.id,
      storeId,
      false,
      user.authSessionId,
    );
    return this.stores.getStore(
      storeId,
      access.permissions.includes("kiosks.view"),
    );
  }

  @Patch(":storeId")
  @ApiOperation({ summary: "Update Store details" })
  @ApiOkResponse({ type: AdminStoreResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
  async update(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: UpdateAdminStoreDto,
  ): Promise<AdminStoreResponseDto> {
    const user =
      dto.status === AdminStoreStatus.ARCHIVED
        ? await this.requirePlatformPermissionForStore(
            request,
            PLATFORM_PERMISSIONS.storesDeactivate,
            storeId,
          )
        : await this.requirePlatformOrStorePermission(
            request,
            storeId,
            PLATFORM_PERMISSIONS.storesUpdate,
            STORE_PERMISSION_CODES.storesUpdate,
          );
    return this.stores.updateStore(storeId, dto, user.id);
  }

  @Put(":storeId/subscription")
  @ApiOperation({ summary: "Assign an active pricing plan to a Store" })
  @ApiOkResponse({ type: StoreSubscriptionSummaryDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  async assignPricingPlan(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: AssignStorePricingPlanDto,
  ): Promise<StoreSubscriptionSummaryDto> {
    const user = await this.requirePlatformPermissionForStore(
      request,
      PLATFORM_PERMISSIONS.pricingManage,
      storeId,
    );
    return this.stores.assignPricingPlan(storeId, dto, user.id);
  }

  @Get(":storeId/credits/diagnostics")
  @ApiOperation({ summary: "Read Store credit diagnostics" })
  @ApiOkResponse({ type: StoreCreditDiagnosticsDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  async getCreditDiagnostics(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<StoreCreditDiagnosticsDto> {
    await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesView,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getCreditDiagnostics(storeId);
  }

  @Post(":storeId/credits/manual-adjustments")
  @ApiOperation({ summary: "Manually add Store Try-On credits" })
  @ApiOkResponse({ type: StoreSubscriptionSummaryDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  async topUpCredits(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: ManualStoreCreditAdjustmentDto,
  ): Promise<StoreSubscriptionSummaryDto> {
    const user = await this.requirePlatformPermissionForStore(
      request,
      PLATFORM_PERMISSIONS.pricingManage,
      storeId,
    );
    return this.stores.topUpCredits(storeId, dto, user.id);
  }

  @Get(":storeId/virtual-try-on-settings")
  @ApiOperation({ summary: "Read Store Virtual Try-On settings" })
  @ApiOkResponse({ type: StoreVirtualTryOnSettingsResponseDto })
  async getVirtualTryOnSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<StoreVirtualTryOnSettingsResponseDto> {
    await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesView,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getVirtualTryOnSettings(storeId);
  }

  @Put(":storeId/virtual-try-on-settings")
  @ApiOperation({ summary: "Update Store Virtual Try-On settings" })
  @ApiOkResponse({ type: StoreVirtualTryOnSettingsResponseDto })
  async updateVirtualTryOnSettings(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: UpdateStoreVirtualTryOnSettingsDto,
  ): Promise<StoreVirtualTryOnSettingsResponseDto> {
    await this.requirePlatformOrStorePermission(
      request,
      storeId,
      PLATFORM_PERMISSIONS.storesUpdate,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.stores.updateVirtualTryOnSettings(storeId, dto);
  }

  @Get(":storeId/kiosk-modules")
  @ApiOperation({ summary: "Read Store kiosk module selection" })
  @ApiOkResponse({ type: StoreKioskModulesResponseDto })
  async getKioskModules(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<StoreKioskModulesResponseDto> {
    await this.requirePlatformOrStorePermission(
      request, storeId, PLATFORM_PERMISSIONS.storesView, STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getKioskModules(storeId);
  }

  @Put(":storeId/kiosk-modules")
  @ApiOperation({ summary: "Update Store kiosk module selection" })
  @ApiOkResponse({ type: StoreKioskModulesResponseDto })
  async updateKioskModules(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: UpdateStoreKioskModulesDto,
  ): Promise<StoreKioskModulesResponseDto> {
    const user = await this.requirePlatformOrStorePermission(
      request, storeId, PLATFORM_PERMISSIONS.storesUpdate, STORE_PERMISSION_CODES.storesUpdate,
    );
    const updated = await this.stores.updateKioskModules(storeId, dto.selectedModules);
    await this.configurations.notifyStoreModulesChanged(storeId, user.id);
    return updated;
  }

  @Post(":storeId/deactivate")
  @ApiOperation({ summary: "Deactivate a Store" })
  @ApiOkResponse({ type: AdminStoreResponseDto })
  async deactivate(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<AdminStoreResponseDto> {
    await this.requirePlatformPermissionForStore(
      request,
      PLATFORM_PERMISSIONS.storesDeactivate,
      storeId,
    );
    return this.stores.deactivateStore(storeId);
  }

  @Post(":storeId/activate")
  @ApiOperation({ summary: "Reactivate a Store" })
  @ApiOkResponse({ type: AdminStoreResponseDto })
  async activate(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<AdminStoreResponseDto> {
    await this.requirePlatformPermissionForStore(
      request,
      PLATFORM_PERMISSIONS.storesUpdate,
      storeId,
    );
    return this.stores.activateStore(storeId);
  }

  @Delete(":storeId")
  @ApiOperation({ summary: "Archive a Store while retaining audit history" })
  @ApiOkResponse({ type: AdminStoreResponseDto })
  async archive(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<AdminStoreResponseDto> {
    const user = await this.requirePlatformPermissionForStore(
      request,
      PLATFORM_PERMISSIONS.storesDeactivate,
      storeId,
    );
    return this.stores.archiveStore(storeId, user.id);
  }

  @Get(":storeId/products")
  @ApiOperation({ summary: "List Store catalog products" })
  @ApiOkResponse({ type: StoreProductListResponseDto })
  async listProducts(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Query() query: StoreProductListQueryDto,
  ): Promise<StoreProductListResponseDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.listStoreProducts(storeId, query);
  }

  @Get(":storeId/products/by-barcode/:barcode")
  @ApiOperation({ summary: "Resolve a Store product by SelfX barcode" })
  @ApiOkResponse({ type: StoreProductDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  async getProductByBarcode(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("barcode") barcode: string,
  ): Promise<StoreProductDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getStoreProductByBarcode(storeId, barcode);
  }

  @Get(":storeId/products/:productId")
  @ApiOkResponse({ type: StoreProductDto })
  async getProduct(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("productId", SelfxUuidParamPipe) productId: string,
  ) {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.stores.getStoreProduct(storeId, productId);
  }

  @Post(":storeId/products")
  @ApiOperation({ summary: "Create a Store catalog product" })
  @ApiCreatedResponse({ type: StoreProductDto })
  async createProduct(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: CreateStoreProductDto,
  ): Promise<StoreProductDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    return this.stores.createStoreProduct(storeId, dto);
  }

  @Post(":storeId/products/sync")
  @ApiOperation({
    summary: "Request this Store's kiosks to refresh a product catalog",
  })
  @ApiOkResponse({ type: KioskCatalogSyncResponseDto })
  async requestProductCatalogSync(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: RequestStoreCatalogSyncDto,
  ): Promise<KioskCatalogSyncResponseDto> {
    const user = await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    return this.configurations.requestStoreCatalogSync(
      user.id,
      storeId,
      dto.productVertical,
    );
  }

  @Patch(":storeId/products/imported/vto")
  @ApiOperation({
    summary: "Bulk enable or disable imported products for Try-On",
    description:
      "Changes only SelfX VTO eligibility for products imported into this Store. Enabling includes active imported products with an image and does not modify the commerce platform.",
  })
  @ApiOkResponse({ type: BulkImportedProductVtoResponseDto })
  async setImportedProductVto(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: BulkImportedProductVtoDto,
  ): Promise<BulkImportedProductVtoResponseDto> {
    const user = await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    const result = await this.stores.setImportedProductsVtoEnabled(
      storeId,
      dto,
    );
    const refresh =
      result.updatedProducts > 0
        ? await this.configurations.requestStoreCatalogSync(
            user.id,
            storeId,
            dto.productVertical,
          )
        : { updatedDevices: 0 };
    return { ...result, updatedDevices: refresh.updatedDevices };
  }

  @Patch(":storeId/products/:productId")
  @ApiOperation({ summary: "Update a Store catalog product" })
  @ApiOkResponse({ type: StoreProductDto })
  async updateProduct(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("productId", SelfxUuidParamPipe) productId: string,
    @Body() dto: UpdateStoreProductDto,
  ): Promise<StoreProductDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    return this.stores.updateStoreProduct(storeId, productId, dto);
  }

  @Delete(":storeId/products/:productId")
  @ApiOperation({ summary: "Delete a Store catalog product" })
  @ApiOkResponse({ type: StoreProductDto })
  async deleteProduct(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("productId", SelfxUuidParamPipe) productId: string,
  ): Promise<StoreProductDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    return this.stores.deleteStoreProduct(storeId, productId);
  }

  @Post(":storeId/products/images/upload-intent")
  @ApiOperation({ summary: "Create a Store product image upload URL" })
  @ApiOkResponse({ type: StoreProductImageUploadIntentDto })
  async createProductImageUploadIntent(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: CreateStoreProductImageUploadDto,
  ): Promise<StoreProductImageUploadIntentDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.productsManage,
    );
    return this.stores.createStoreProductImageUploadIntent(storeId, dto);
  }

  @Get(":storeId/kiosks")
  @ApiOperation({ summary: "List kiosks assigned to one Store" })
  @ApiOkResponse({ type: KioskDeviceListResponseDto })
  async listKiosks(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ): Promise<KioskDeviceListResponseDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksView,
    );
    return this.stores.listStoreKiosks(storeId);
  }

  @Post(":storeId/kiosks/pair")
  @ApiOperation({ summary: "Pair a physical kiosk directly to this Store" })
  @ApiCreatedResponse({ type: StoreKioskPairResponseDto })
  async pairKiosk(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() dto: PairStoreKioskDto,
  ): Promise<StoreKioskPairResponseDto> {
    const user = await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksPair,
    );
    return this.stores.pairStoreKiosk(user.id, storeId, dto);
  }

  @Get(":storeId/kiosks/:deviceId")
  @ApiOperation({ summary: "Get one Store-owned kiosk" })
  @ApiOkResponse({ type: StoreKioskDeviceResponseDto })
  async getKiosk(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("deviceId", SelfxUuidParamPipe) deviceId: string,
  ): Promise<StoreKioskDeviceResponseDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksView,
    );
    return this.stores.getStoreKiosk(storeId, deviceId);
  }

  @Get(":storeId/kiosks/:deviceId/configuration")
  @ApiOperation({
    summary: "Return Store-owned kiosk runtime configuration",
  })
  @ApiOkResponse({ type: KioskConfigurationDto })
  async getKioskConfiguration(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("deviceId", SelfxUuidParamPipe) deviceId: string,
  ): Promise<KioskConfigurationDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksConfigure,
    );
    await this.stores.requireKioskInStore(storeId, deviceId);
    return this.configurations.getAdminConfiguration(deviceId);
  }

  @Put(":storeId/kiosks/:deviceId/configuration")
  @ApiOperation({
    summary: "Update Store-owned kiosk runtime configuration",
  })
  @ApiOkResponse({ type: KioskConfigurationDto })
  async updateKioskConfiguration(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("deviceId", SelfxUuidParamPipe) deviceId: string,
    @Body() dto: UpdateKioskConfigurationDto,
  ): Promise<KioskConfigurationDto> {
    const user = await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksConfigure,
    );
    await this.stores.requireKioskInStore(storeId, deviceId);
    return this.configurations.updateAdminConfiguration(user.id, deviceId, dto);
  }

  @Post(":storeId/kiosks/:deviceId/configuration/assets/upload-intent")
  @ApiOperation({
    summary: "Create a Store-owned kiosk presentation asset upload URL",
  })
  @ApiOkResponse({ type: KioskConfigurationAssetUploadIntentDto })
  async createKioskConfigurationAssetUploadIntent(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("deviceId", SelfxUuidParamPipe) deviceId: string,
    @Body() dto: CreateKioskConfigurationAssetUploadDto,
  ): Promise<KioskConfigurationAssetUploadIntentDto> {
    await this.requireStoreResourcePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.kiosksConfigure,
    );
    await this.stores.requireKioskInStore(storeId, deviceId);
    return this.configurations.createAdminAssetUploadIntent(deviceId, dto);
  }

  private async requireStoreResourcePermission(
    request: FastifyRequest,
    storeId: string,
    permission: StorePermissionCode,
  ) {
    const user = await this.auth.requireAccessUser(
      request.headers.authorization,
    );
    await this.impersonation.resolveStoreContext(
      user.id,
      storeId,
      user.authSessionId,
    );
    await this.rbac.requireStoreResourcePermission(
      user.id,
      storeId,
      permission,
      user.authSessionId,
    );
    return user;
  }

  private async requirePermission(
    request: FastifyRequest,
    permission: PlatformPermission,
  ) {
    const user = await this.auth.requireAccessUser(
      request.headers.authorization,
    );
    await this.platformAuthorization.requirePermission(
      user.id,
      permission,
      user.authSessionId,
    );
    return user;
  }

  private async requirePlatformPermissionForStore(
    request: FastifyRequest,
    permission: PlatformPermission,
    storeId: string,
  ) {
    const user = await this.requirePermission(request, permission);
    await this.impersonation.resolveStoreContext(
      user.id,
      storeId,
      user.authSessionId,
    );
    return user;
  }

  private async requirePlatformOrStorePermission(
    request: FastifyRequest,
    storeId: string,
    platformPermission: PlatformPermission,
    storePermission: StorePermissionCode,
  ) {
    const user = await this.auth.requireAccessUser(
      request.headers.authorization,
    );
    await this.impersonation.resolveStoreContext(
      user.id,
      storeId,
      user.authSessionId,
    );
    if (
      await this.platformAuthorization.hasPermission(
        user.id,
        platformPermission,
        user.authSessionId,
      )
    ) {
      return user;
    }
    await this.rbac.requireStorePermission(
      user.id,
      storeId,
      storePermission,
      user.authSessionId,
    );
    return user;
  }
}
