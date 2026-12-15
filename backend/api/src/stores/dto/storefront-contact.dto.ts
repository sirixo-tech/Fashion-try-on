import { IsBoolean, IsString, Matches, MaxLength } from "class-validator";

export class StorefrontContactPageDto {
  @IsBoolean() visible!: boolean;
  @IsString() @Matches(/\S/) @MaxLength(100) title!: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(80) slug!: string;
  @IsString() @MaxLength(600) introduction!: string;
  @IsString() @MaxLength(500) openingHours!: string;
  @IsString() @MaxLength(2048) directionsUrl!: string;
  @IsString() @Matches(/^$|^\+?[1-9]\d{6,14}$/) whatsappNumber!: string;
  @IsString() @MaxLength(80) seoTitle!: string;
  @IsString() @MaxLength(200) seoDescription!: string;
}

export function defaultStorefrontContactPage(): StorefrontContactPageDto {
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
