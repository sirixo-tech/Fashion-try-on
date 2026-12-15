import {
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsIn,
  IsObject,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  Max,
  Min,
  ValidateNested,
  ValidateIf,
} from "class-validator";
import { Type } from "class-transformer";

export class StorefrontHeroSlideDto {
  @IsString() @MaxLength(60) eyebrow!: string;
  @IsString() @Matches(/\S/) @MaxLength(100) headline!: string;
  @IsString() @MaxLength(240) description!: string;
  @IsString() @Matches(/^$|^https?:\/\/[^\s]+$/i) @MaxLength(2048) imageUrl!: string;
  @IsString() @MaxLength(512) imageStorageKey!: string;
  @IsString() @Matches(/^$|^https?:\/\/[^\s]+$/i) @MaxLength(2048) mobileImageUrl!: string;
  @IsString() @MaxLength(512) mobileImageStorageKey!: string;
  @IsString() @Matches(/\S/) @MaxLength(40) primaryLabel!: string;
  @IsIn(["products", "categories", "fabrics", "story"]) primaryTarget!: "products" | "categories" | "fabrics" | "story";
  @IsString() @MaxLength(40) secondaryLabel!: string;
  @IsIn(["products", "categories", "fabrics", "story"]) secondaryTarget!: "products" | "categories" | "fabrics" | "story";
}

export class FrontkitHeroSettingsDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  atelierBackgroundColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  atelierAccentColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  atelierSoftColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraaBackgroundColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraaAccentColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraaSoftColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @Matches(/^$|^https?:\/\/[^\s]+$/i, { each: true })
  @MaxLength(2048, { each: true })
  vastraaImageUrls?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  vastraaImageStorageKeys?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(["LATO_COURIER", "MANROPE_INTER"])
  atelierFontPair?: "LATO_COURIER" | "MANROPE_INTER";

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @Matches(/^$|^https?:\/\/[^\s]+$/i, { each: true })
  @MaxLength(2048, { each: true })
  atelierImageUrls?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  atelierImageStorageKeys?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  juiceBackgroundColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  juiceAccentColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  juiceSoftColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(["INSTRUMENT_ROBOTO", "INTER_MANROPE", "FIGTREE_MANROPE", "MANROPE_INTER"])
  juiceFontPair?: "INSTRUMENT_ROBOTO" | "INTER_MANROPE" | "FIGTREE_MANROPE" | "MANROPE_INTER";

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(["frontkit", "vastra", "vastra-teal", "atelier", "vastraa"])
  themeId?: "frontkit" | "vastra" | "vastra-teal" | "atelier" | "vastraa";

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => StorefrontHeroSlideDto)
  tealSlides?: StorefrontHeroSlideDto[];

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  tealBackgroundColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  tealAccentColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  tealSoftColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraBackgroundColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraAccentColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(/^#[0-9a-fA-F]{6}$/)
  vastraSoftColor?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(8)
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @Matches(/^$|^https?:\/\/[^\s]+$/i, { each: true })
  @MaxLength(2048, { each: true })
  vastraImageUrls?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(8)
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  vastraImageStorageKeys?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ValidateIf(
    (object: FrontkitHeroSettingsDto, value) =>
      value !== null && !object.logoStorageKey,
  )
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(2048)
  logoUrl!: string | null;

  @IsString()
  @MaxLength(512)
  logoStorageKey!: string;

  @Matches(/^#[0-9a-fA-F]{6}$/)
  backgroundColor!: string;

  @Matches(/^#[0-9a-fA-F]{6}$/)
  accentColor!: string;

  @Matches(/^#[0-9a-fA-F]{6}$/)
  softColor!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(["INTER_MANROPE", "FIGTREE_MANROPE", "MANROPE_INTER"])
  fontPair?: "INTER_MANROPE" | "FIGTREE_MANROPE" | "MANROPE_INTER";

  @IsString()
  @MaxLength(60)
  badgeText!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  headlineFirst!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  headlineSecond!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(40)
  ctaText!: string;

  @IsArray()
  @ArrayMinSize(10)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(/^$|^https?:\/\/[^\s]+$/i, { each: true })
  @MaxLength(2048, { each: true })
  carouselImageUrls!: string[];

  @IsArray()
  @ArrayMinSize(10)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  carouselImageStorageKeys!: string[];
}

export class CreateStorefrontHomepageAssetUploadDto {
  @IsIn(["image/jpeg", "image/png", "image/webp"])
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(12 * 1024 * 1024)
  sizeBytes!: number;
}

export class UpdateStorefrontHomepageDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsObject()
  @ValidateNested()
  @Type(() => FrontkitHeroSettingsDto)
  heroSettings!: FrontkitHeroSettingsDto;

  @IsString()
  @MaxLength(60)
  heroEyebrow!: string;

  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  heroTitle!: string;

  @IsString()
  @MaxLength(240)
  heroDescription!: string;

  @ValidateIf((_object, value) => value !== null)
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(2048)
  heroImageUrl!: string | null;

  @IsString()
  @MaxLength(100)
  bannerTitle!: string;

  @IsString()
  @MaxLength(240)
  bannerDescription!: string;

  @ValidateIf(
    (object: UpdateStorefrontHomepageDto, value) =>
      value !== null && !object.bannerImageStorageKey,
  )
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(2048)
  bannerImageUrl!: string | null;

  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(512)
  bannerImageStorageKey!: string | null;

  @IsArray()
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  featuredProductIds!: string[];
}
