import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { KioskAssignmentScope } from "@prisma/client";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsEmail,
  IsEnum,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  ValidateIf,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

import {
  KioskConfigurationDto,
  KioskDeviceListResponseDto,
  KioskDeviceResponseDto,
  KioskProvisioningPairResponseDto,
  PairKioskDto,
} from "../../kiosks/dto/kiosk.dto.js";
import {
  JEWELLERY_TYPES,
  PRODUCT_VERTICALS,
  type JewelleryType,
  type ProductVertical,
} from "../../catalog/product-kind.js";
import {
  STORE_TRY_ON_CAPABILITIES,
  type StoreTryOnCapability,
} from "../../try-on/store-try-on-capabilities.js";
import {
  STORE_KIOSK_MODULES,
  type StoreKioskModule,
} from "../store-kiosk-modules.js";

export enum AdminStoreStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  ARCHIVED = "ARCHIVED",
}

export class RequestStoreCatalogSyncDto {
  @IsIn(PRODUCT_VERTICALS)
  productVertical!: ProductVertical;
}

export class BulkImportedProductVtoDto {
  @IsBoolean()
  enabled!: boolean;

  @IsIn(PRODUCT_VERTICALS)
  productVertical!: ProductVertical;
}

export class AdminStoreListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(["ALL", ...Object.values(AdminStoreStatus)])
  status?: AdminStoreStatus | "ALL";

  @IsOptional()
  @IsIn(["createdDesc", "createdAsc", "nameAsc", "nameDesc"])
  sort?: "createdDesc" | "createdAsc" | "nameAsc" | "nameDesc";
}

export class CreateAdminStoreDto {
  @IsString()
  @Length(1, 200)
  @Matches(/\S/)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(3, 120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  contactEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(2048)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  stateRegion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

export class OnboardAdminStoreDto extends CreateAdminStoreDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  pricingPlanId!: string;

  @ApiProperty({ minLength: 1, maxLength: 120 })
  @IsString()
  @Length(1, 120)
  @Matches(/\S/)
  ownerName!: string;

  @ApiProperty({ format: "email", maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  ownerEmail!: string;

  @ApiProperty({ minLength: 12, maxLength: 256, writeOnly: true })
  @IsString()
  @Length(12, 256)
  ownerPassword!: string;
}

export class UpdateAdminStoreDto {
  @IsOptional()
  @IsString()
  @Length(1, 200)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(3, 120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  contactEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(2048)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  stateRegion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @IsEnum(AdminStoreStatus)
  status?: AdminStoreStatus;
}

export class AssignStorePricingPlanDto {
  @IsString()
  pricingPlanId!: string;
}

export class ManualStoreCreditAdjustmentDto {
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  reason?: string;
}

export class PairStoreKioskDto {
  @IsString()
  @Matches(/^\d{6}$/)
  pairingCode!: string;

  @IsString()
  @Length(1, 160)
  displayName!: string;
}

export class StoreProductListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(["ALL", "ACTIVE", "INACTIVE", "VTO_ENABLED"])
  status?: "ALL" | "ACTIVE" | "INACTIVE" | "VTO_ENABLED";

  @IsOptional()
  @IsIn(PRODUCT_VERTICALS)
  productVertical?: ProductVertical;
}

export class StoreProductImageInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  storageKey?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https", "http"] })
  @MaxLength(2048)
  url?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  contentType?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20000)
  width?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20000)
  height?: number | null;
}

export class CreateStoreProductDto {
  @IsString()
  @Length(1, 180)
  name!: string;

  @IsString()
  @Length(1, 120)
  categoryName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  audience?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceAmountCents?: number | null;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  priceCurrency?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https", "http"] })
  @MaxLength(2048)
  productUrl?: string | null;

  @IsOptional()
  @IsIn(PRODUCT_VERTICALS)
  productVertical?: ProductVertical;

  @IsOptional()
  @IsIn(JEWELLERY_TYPES)
  jewelleryType?: JewelleryType | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentIntent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentCategory?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentPhotoType?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsBoolean()
  vtoEnabled?: boolean;

  @IsOptional()
  @Type(() => StoreProductImageInputDto)
  image?: StoreProductImageInputDto | null;
}

export class UpdateStoreProductDto {
  @IsOptional()
  @IsString()
  @Length(1, 180)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(1, 120)
  categoryName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  audience?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceAmountCents?: number | null;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  priceCurrency?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https", "http"] })
  @MaxLength(2048)
  productUrl?: string | null;

  @IsOptional()
  @IsIn(PRODUCT_VERTICALS)
  productVertical?: ProductVertical;

  @IsOptional()
  @IsIn(JEWELLERY_TYPES)
  jewelleryType?: JewelleryType | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentIntent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentCategory?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  garmentPhotoType?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsBoolean()
  vtoEnabled?: boolean;

  @IsOptional()
  @Type(() => StoreProductImageInputDto)
  image?: StoreProductImageInputDto | null;
}

export class StoreRegionalSettingsDto {
  @ValidateIf((_object, value) => value !== null)
  @IsIn(["INR", "USD", "AED", "EUR", "GBP"])
  catalogCurrency!: string | null;

  @IsTimeZone()
  @MaxLength(64)
  timezone!: string;

  @IsIn(["AUTO", "DMY", "MDY", "YMD"])
  dateFormat!: string;

  @IsIn(["AUTO", "H12", "H24"])
  timeFormat!: string;
}

export const PRODUCT_LABEL_BLOCK_IDS = [
  "STORE_NAME",
  "PRODUCT_NAME",
  "PRICE",
  "BARCODE",
  "BARCODE_NUMBER",
  "CUSTOM_TEXT",
] as const;

export class StoreProductLabelBlockDto {
  @IsIn(PRODUCT_LABEL_BLOCK_IDS)
  id!: (typeof PRODUCT_LABEL_BLOCK_IDS)[number];

  @IsBoolean()
  visible!: boolean;

  @IsIn(["LEFT", "CENTER", "RIGHT"])
  align!: "LEFT" | "CENTER" | "RIGHT";

  @IsIn(["NORMAL", "BOLD", "LARGE"])
  emphasis!: "NORMAL" | "BOLD" | "LARGE";
}

export class StoreProductLabelSettingsDto {
  @IsIn(["40X30", "50X60"])
  labelSize!: "40X30" | "50X60";

  @IsBoolean()
  showDivider!: boolean;

  @ApiPropertyOptional({ nullable: true })
  customText!: string | null;

  @IsArray()
  @ArrayMinSize(PRODUCT_LABEL_BLOCK_IDS.length)
  @ArrayMaxSize(PRODUCT_LABEL_BLOCK_IDS.length)
  @ArrayUnique((block: StoreProductLabelBlockDto) => block.id)
  @ValidateNested({ each: true })
  @Type(() => StoreProductLabelBlockDto)
  blocks!: StoreProductLabelBlockDto[];

  @ApiPropertyOptional({ nullable: true })
  barcodePrefix!: string | null;
}

export class UpdateStoreProductLabelSettingsDto {
  @IsIn(["40X30", "50X60"])
  labelSize!: "40X30" | "50X60";

  @IsBoolean()
  showDivider!: boolean;

  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(160)
  customText!: string | null;

  @IsArray()
  @ArrayMinSize(PRODUCT_LABEL_BLOCK_IDS.length)
  @ArrayMaxSize(PRODUCT_LABEL_BLOCK_IDS.length)
  @ArrayUnique((block: StoreProductLabelBlockDto) => block.id)
  @ValidateNested({ each: true })
  @Type(() => StoreProductLabelBlockDto)
  blocks!: StoreProductLabelBlockDto[];
}

export class CreateStoreProductImageUploadDto {
  @IsString()
  @MaxLength(80)
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(12 * 1024 * 1024)
  sizeBytes!: number;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  fileName?: string;
}

export class StorePricingPlanSummaryDto {
  @ApiPropertyOptional()
  billingMode?: "CREDIT_LIMITED" | "POSTPAID_PAYG";

  @ApiPropertyOptional({ nullable: true })
  creditUnitPriceCents?: number | null;
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  monthlyPriceCents!: number;

  @ApiProperty()
  includedCredits!: number;

  @ApiPropertyOptional()
  storeLocationLimit!: number | null;

  @ApiPropertyOptional()
  extraCreditPriceCents!: number | null;

  @ApiPropertyOptional()
  kioskMonthlyRentCents!: number | null;

  @ApiPropertyOptional()
  kioskDeviceLimit!: number | null;

  @ApiProperty({ type: [String] })
  channels!: string[];

  @ApiProperty({ type: [String] })
  featureKeys!: string[];
}

export class StoreSubscriptionSummaryDto {
  @ApiPropertyOptional({ nullable: true })
  postpaid?: {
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
  @ApiProperty()
  availableCredits!: number;

  @ApiPropertyOptional()
  subscription!: {
    id: string;
    status: string;
    channels: string[];
    includedCredits: number;
    trialCredits: number;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    trialStartedAt: string | null;
    trialEndsAt: string | null;
    featureKeys: string[];
    pricingPlan: StorePricingPlanSummaryDto | null;
  } | null;
}

export class AdminStoreResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty({ enum: AdminStoreStatus })
  status!: AdminStoreStatus;

  @ApiPropertyOptional({ nullable: true })
  contactEmail!: string | null;

  @ApiPropertyOptional({ nullable: true })
  contactPhone!: string | null;

  @ApiPropertyOptional({ nullable: true })
  website!: string | null;

  @ApiPropertyOptional({ nullable: true })
  address!: string | null;

  @ApiPropertyOptional({ nullable: true })
  city!: string | null;

  @ApiPropertyOptional({ nullable: true })
  stateRegion!: string | null;

  @ApiPropertyOptional({ nullable: true })
  postalCode!: string | null;

  @ApiPropertyOptional({ nullable: true })
  country!: string | null;

  @ApiProperty()
  timezone!: string;

  @ApiProperty()
  totalKiosks!: number;

  @ApiProperty()
  activeKiosks!: number;

  @ApiProperty()
  offlineKiosks!: number;

  @ApiPropertyOptional({ nullable: true })
  lastActivityAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ type: () => StoreSubscriptionSummaryDto })
  subscription?: StoreSubscriptionSummaryDto;

  @ApiProperty()
  internalLegacyModel!: "ORGANIZATION_AS_STORE";
}

export class StoreProductImageDto {
  @ApiPropertyOptional({ nullable: true })
  url!: string | null;

  @ApiPropertyOptional({ nullable: true })
  storageKey!: string | null;

  @ApiPropertyOptional({ nullable: true })
  contentType!: string | null;

  @ApiPropertyOptional({ nullable: true })
  width!: number | null;

  @ApiPropertyOptional({ nullable: true })
  height!: number | null;
}

export class StoreProductDto {
  @ApiProperty({ enum: ["SELFX", "SHOPIFY", "WOOCOMMERCE"] })
  catalogSource!: string;

  @ApiPropertyOptional({ nullable: true })
  barcode!: string | null;

  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty()
  audience!: string;

  @ApiProperty()
  categoryId!: string;

  @ApiProperty()
  categoryName!: string;

  @ApiProperty()
  categorySlug!: string;

  @ApiProperty()
  active!: boolean;

  @ApiProperty()
  vtoEnabled!: boolean;

  @ApiPropertyOptional({ nullable: true })
  priceAmountCents!: number | null;

  @ApiPropertyOptional({ nullable: true })
  priceCurrency!: string | null;

  @ApiPropertyOptional({ nullable: true })
  productUrl!: string | null;

  @ApiProperty({ enum: PRODUCT_VERTICALS })
  productVertical!: ProductVertical;

  @ApiPropertyOptional({ enum: JEWELLERY_TYPES, nullable: true })
  jewelleryType!: JewelleryType | null;

  @ApiProperty()
  garmentIntent!: string;

  @ApiProperty()
  garmentCategory!: string;

  @ApiProperty()
  garmentPhotoType!: string;

  @ApiProperty()
  image!: StoreProductImageDto;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class StoreProductListResponseDto {
  @ApiProperty()
  defaultCurrency!: string;
  @ApiProperty({ type: [StoreProductDto] })
  data!: StoreProductDto[];

  @ApiProperty()
  pagination!: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export class BulkImportedProductVtoResponseDto {
  @ApiProperty()
  enabled!: boolean;

  @ApiProperty({ enum: PRODUCT_VERTICALS })
  productVertical!: ProductVertical;

  @ApiProperty()
  matchedImportedProducts!: number;

  @ApiProperty()
  eligibleProducts!: number;

  @ApiProperty()
  updatedProducts!: number;

  @ApiProperty()
  updatedDevices!: number;
}

export class StoreProductImageUploadIntentDto {
  storageKey!: string;
  uploadUrl!: string;
  method!: "PUT";
  expiresAt!: string;
  headers!: Record<string, string>;
  maxImageBytes!: number;
  supportedContentTypes!: string[];
}

export class AdminStoreListResponseDto {
  @ApiProperty({ type: [AdminStoreResponseDto] })
  data!: AdminStoreResponseDto[];

  @ApiProperty()
  pagination!: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export class StoreCreditChannelUsageDto {
  @ApiProperty()
  channel!: string;

  @ApiProperty()
  consumedCredits!: number;

  @ApiProperty()
  runs!: number;
}

export class StoreCreditProductUsageDto {
  @ApiProperty()
  productId!: string;

  @ApiProperty()
  productName!: string;

  @ApiProperty()
  productSlug!: string;

  @ApiProperty()
  consumedCredits!: number;

  @ApiProperty()
  runs!: number;
}

export class StoreCreditLedgerEntryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  entryType!: string;

  @ApiPropertyOptional()
  channel!: string | null;

  @ApiProperty()
  quantity!: number;

  @ApiPropertyOptional()
  balanceAfter!: number | null;

  @ApiPropertyOptional()
  reason!: string | null;

  @ApiPropertyOptional()
  productId!: string | null;

  @ApiProperty()
  occurredAt!: string;
}

export class StoreCreditDiagnosticsDto {
  @ApiProperty()
  availableCredits!: number;

  @ApiProperty()
  totals!: {
    grantedCredits: number;
    consumedCredits: number;
    manualAdjustments: number;
    netCredits: number;
  };

  @ApiProperty({ type: [StoreCreditChannelUsageDto] })
  byChannel!: StoreCreditChannelUsageDto[];

  @ApiProperty({ type: [StoreCreditProductUsageDto] })
  topProducts!: StoreCreditProductUsageDto[];

  @ApiProperty({ type: [StoreCreditLedgerEntryDto] })
  recentLedgerEntries!: StoreCreditLedgerEntryDto[];
}

export class AdminStoreDetailResponseDto extends AdminStoreResponseDto {
  @ApiProperty({ type: KioskDeviceListResponseDto })
  kiosks!: KioskDeviceListResponseDto;
}

export class StoreKioskPairResponseDto extends KioskProvisioningPairResponseDto {}

export class StoreKioskDeviceResponseDto extends KioskDeviceResponseDto {}

export class StoreKioskConfigurationResponseDto extends KioskConfigurationDto {}

export class UpdateStoreVirtualTryOnSettingsDto {
  @IsOptional()
  @IsBoolean()
  garmentPreviewEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(STORE_TRY_ON_CAPABILITIES, { each: true })
  enabledTryOnCapabilities?: StoreTryOnCapability[];
}

export class StoreVirtualTryOnSettingsResponseDto {
  platformGarmentPreviewEnabled!: boolean;
  storeHasGarmentPreviewPermission!: boolean;
  storeGarmentPreviewEnabled!: boolean;
  effectiveGarmentPreviewEnabled!: boolean;
  enabledTryOnCapabilities!: StoreTryOnCapability[];
  garmentTryOnEnabled!: boolean;
  jewelleryTryOnEnabled!: boolean;
}

export class UpdateStoreKioskModulesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsIn(STORE_KIOSK_MODULES, { each: true })
  selectedModules!: StoreKioskModule[];
}

export class StoreKioskModulesResponseDto {
  selectedModules!: StoreKioskModule[];
  eligibleModules!: StoreKioskModule[];
  maximumSelectable!: number;
}

export function pairStoreKioskToPairKioskDto(
  input: PairStoreKioskDto,
  organizationId: string,
): PairKioskDto {
  return Object.assign(new PairKioskDto(), {
    pairingCode: input.pairingCode,
    displayName: input.displayName,
    assignmentScope: KioskAssignmentScope.ORGANIZATION,
    organizationId,
  });
}
