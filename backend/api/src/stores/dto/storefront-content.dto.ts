import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ValidateIf,
} from "class-validator";
import { StorefrontAboutPageDto } from "./storefront-about.dto.js";
import { StorefrontContactPageDto } from "./storefront-contact.dto.js";

export class StorefrontCollectionDto {
  @IsUUID() id!: string;
  @IsString() @Matches(/\S/) @MaxLength(80) title!: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(80) slug!: string;
  @IsString() @MaxLength(1200) description!: string;
  @IsString() @MaxLength(2048) imageUrl!: string;
  @IsString() @MaxLength(512) imageStorageKey!: string;
  @IsBoolean() visible!: boolean;
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  productIds!: string[];
}
export class StorefrontMenuItemDto {
  @IsUUID() id!: string;
  @Matches(/^$|^[0-9a-f-]{36}$/i) parentId!: string;
  @IsString() @Matches(/\S/) @MaxLength(60) label!: string;
  @IsIn(["home", "collections", "collection", "product", "external", "page"])
  type!:
    "home" | "collections" | "collection" | "product" | "external" | "page";
  @IsString() @MaxLength(2048) target!: string;
}
export class StorefrontMenuDto {
  @IsUUID() id!: string;
  @IsString() @Matches(/\S/) @MaxLength(60) title!: string;
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => StorefrontMenuItemDto)
  items!: StorefrontMenuItemDto[];
}
export class StorefrontSocialLinkDto {
  @IsString() @Matches(/\S/) @MaxLength(40) label!: string;
  @IsString() @MaxLength(2048) url!: string;
}
export class StorefrontFooterDto {
  @IsBoolean() enabled!: boolean;
  @IsString() @MaxLength(600) about!: string;
  @IsString() @MaxLength(160) copyright!: string;
  @IsBoolean() showEmail!: boolean;
  @IsBoolean() showPhone!: boolean;
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => StorefrontSocialLinkDto)
  socialLinks!: StorefrontSocialLinkDto[];
}
export class UpdateStorefrontContentDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => StorefrontContactPageDto)
  contactPage?: StorefrontContactPageDto;
  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => StorefrontAboutPageDto)
  aboutPage?: StorefrontAboutPageDto;
  @IsInt() @Min(0) @Max(2147483646) version!: number;
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => StorefrontCollectionDto)
  collections!: StorefrontCollectionDto[];
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => StorefrontMenuDto)
  menus!: StorefrontMenuDto[];
  @Matches(/^$|^[0-9a-f-]{36}$/i) headerMenuId!: string;
  @Matches(/^$|^[0-9a-f-]{36}$/i) footerMenuId!: string;
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => StorefrontFooterDto)
  footer!: StorefrontFooterDto;
}
