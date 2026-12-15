import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";

export class StorefrontAboutCardDto {
  @IsString() @MaxLength(80) title!: string;
  @IsString() @MaxLength(400) body!: string;
}
export class StorefrontAboutButtonDto {
  @IsString() @Matches(/\S/) @MaxLength(40) label!: string;
  @IsIn(["collections", "collection", "contact"]) type!:
    "collections" | "collection" | "contact";
  @IsString() @MaxLength(80) target!: string;
}
export class StorefrontAboutSectionDto {
  @IsIn(["story", "craftsmanship", "values", "founder", "cta"]) id!:
    "story" | "craftsmanship" | "values" | "founder" | "cta";
  @IsBoolean() visible!: boolean;
  @IsString() @MaxLength(100) heading!: string;
  @IsString() @MaxLength(4000) body!: string;
  @IsString() @MaxLength(2048) imageUrl!: string;
  @IsString() @MaxLength(512) imageStorageKey!: string;
  @IsString() @MaxLength(80) personName!: string;
  @IsString() @MaxLength(100) personRole!: string;
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => StorefrontAboutCardDto)
  cards!: StorefrontAboutCardDto[];
  @IsArray()
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => StorefrontAboutButtonDto)
  buttons!: StorefrontAboutButtonDto[];
}
export class StorefrontAboutPageDto {
  @IsBoolean() visible!: boolean;
  @IsString() @Matches(/\S/) @MaxLength(100) title!: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(80) slug!: string;
  @IsString() @MaxLength(600) introduction!: string;
  @IsString() @MaxLength(2048) imageUrl!: string;
  @IsString() @MaxLength(512) imageStorageKey!: string;
  @IsString() @MaxLength(80) seoTitle!: string;
  @IsString() @MaxLength(200) seoDescription!: string;
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique((section: StorefrontAboutSectionDto) => section.id)
  @ValidateNested({ each: true })
  @Type(() => StorefrontAboutSectionDto)
  sections!: StorefrontAboutSectionDto[];
}

export function defaultStorefrontAboutPage(): StorefrontAboutPageDto {
  const sections: StorefrontAboutSectionDto[] = [
    {
      id: "story",
      heading: "Our story",
      body: "Our edit begins with a simple idea: pieces should feel as considered as the moments they become part of. We bring together fabric, form and detail in a collection made to be explored and enjoyed.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
    },
    {
      id: "craftsmanship",
      heading: "Made with care",
      body: "From the first choice of fabric to the finishing touch, each detail deserves attention. Explore textures, colours and silhouettes chosen to make the collection feel personal.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
    },
    {
      id: "values",
      heading: "What matters to us",
      body: "The ideas that shape the collection and the experience around it.",
      imageUrl: "",
      imageStorageKey: "",
      personName: "",
      personRole: "",
      buttons: [],
      visible: true,
      cards: [
        {
          title: "Thoughtful quality",
          body: "Materials and finishing details chosen with care.",
        },
        {
          title: "Everyday ease",
          body: "Styles that move naturally through different moments.",
        },
        {
          title: "Personal service",
          body: "A welcoming experience from discovery to delivery.",
        },
      ],
    },
    {
      id: "founder",
      heading: "The people behind the Store",
      body: "Every collection has a point of view. This is the place to introduce the people who select the pieces, care for the details and help customers discover what feels right.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "Sample Store Team",
      personRole: "Design and customer care",
      buttons: [],
      visible: true,
    },
    {
      id: "cta",
      heading: "Explore the collection",
      body: "Find pieces selected for every occasion and discover what is new in the Store.",
      imageUrl: "",
      imageStorageKey: "",
      cards: [],
      personName: "",
      personRole: "",
      visible: true,
      buttons: [{ label: "Shop collections", type: "collections", target: "" }],
    },
  ];
  return {
    visible: true,
    title: "About us",
    slug: "about-us",
    introduction:
      "A considered edit of fabric, form and everyday stories. Meet the people and ideas behind the collection.",
    imageUrl: "",
    imageStorageKey: "",
    seoTitle: "About this Store",
    seoDescription:
      "Meet the people and discover the story behind this Store's collection.",
    sections,
  };
}
