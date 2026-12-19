import {
  IsBoolean,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from "class-validator";

export class UpdateGarmentPreviewSettingsDto {
  @IsOptional()
  @IsBoolean()
  garmentPreviewEnabled?: boolean;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  defaultCurrency?: string;

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(120)
  liveTryOnSessionDurationSeconds?: number;
}

export class GarmentPreviewPlatformSettingsResponseDto {
  garmentPreviewEnabled!: boolean;
  defaultCurrency!: string;
  liveTryOnSessionDurationSeconds!: number;
}

export class StoreGarmentPreviewSettingsResponseDto {
  platformGarmentPreviewEnabled!: boolean;
  storeHasGarmentPreviewPermission!: boolean;
  storeGarmentPreviewEnabled!: boolean;
  effectiveGarmentPreviewEnabled!: boolean;
}
