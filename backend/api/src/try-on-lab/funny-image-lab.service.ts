import { randomInt } from "node:crypto";

import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import sharp from "sharp";

import { ApiErrorException } from "../common/api-error.exception.js";

export const FUNNY_IMAGE_OPTIONS = {
  FUNNY: [
    "NONE", "SURPRISE", "CARTOON", "SPACE", "MINIATURE", "UNDERWATER", "DINOSAUR",
    "PIRATE", "SUPERHERO", "GIANT_FOOD", "CIRCUS", "ROBOT", "FAIRY_TALE", "PENGUIN_SKI",
    "Y2K_POP_STAR", "MEME_REACTION", "ALIEN_SELFIE", "BUBBLE_TEA", "ARCADE_CHAMPION",
    "DANCE_BATTLE", "MAIN_CHARACTER", "FESTIVAL_CHAOS", "RETRO_REWIND",
    "NOIR_POWER_COUPLE", "PREHISTORIC_ADVENTURE", "WIZARD_ACADEMY",
    "HAUNTED_MANOR", "VAMPIRE_MASQUERADE",
  ],
  BACKGROUND: [
    "NONE", "BEACH", "CITY_NIGHT", "GARDEN", "MOUNTAINS", "FOREST", "SNOW",
    "DESERT", "SUNSET", "LIBRARY", "CASTLE", "CAFE", "STUDIO",
    "NEON_ARCADE", "ROOFTOP", "STREET_ART", "MUSIC_FESTIVAL", "Y2K_BEDROOM",
    "CYBER_CITY", "PASTEL_CLOUDS", "SKATE_PARK",
  ],
  FRAME: [
    "NONE", "POLAROID", "GALLERY", "GOLD", "SILVER", "BLACK", "WHITE",
    "WOOD", "ROSE", "NEON", "PASTEL", "TEAL", "VINTAGE",
    "HOT_PINK", "ELECTRIC_BLUE", "LIME_POP", "LAVENDER", "CORAL", "SUNSHINE",
    "MIDNIGHT", "MINT",
  ],
} as const;
export type FunnyImageMode = keyof typeof FUNNY_IMAGE_OPTIONS;
export type FunnyChoice = (typeof FUNNY_IMAGE_OPTIONS.FUNNY)[number];
export type BackgroundChoice = (typeof FUNNY_IMAGE_OPTIONS.BACKGROUND)[number];
export type FrameChoice = (typeof FUNNY_IMAGE_OPTIONS.FRAME)[number];

export function isFunnyImageOption<M extends FunnyImageMode>(
  mode: M,
  value: string,
): value is (typeof FUNNY_IMAGE_OPTIONS)[M][number] {
  return (FUNNY_IMAGE_OPTIONS[mode] as readonly string[]).includes(value);
}

export const funnyPrompts = {
  CARTOON: "Turn this person into a playful, polished cartoon portrait with an amusing expression and bright colors.",
  SPACE: "Place this person in a whimsical space-tourist portrait, riding a giant yellow rubber duck across the moon.",
  MINIATURE: "Make this person a tiny explorer in a giant, colorful garden with oversized flowers and friendly insects.",
  UNDERWATER: "Place this person in a playful underwater scene, posing with curious fish and a comically oversized diving helmet.",
  DINOSAUR: "Place this person in a funny prehistoric adventure with a friendly, small dinosaur photobombing the portrait.",
  PIRATE: "Show this person as a cheerful pirate captain on a whimsical ship, with a curious parrot stealing the spotlight.",
  SUPERHERO: "Show this person as an original comic-book superhero in a playful, colorful city scene, striking an amusing heroic pose.",
  GIANT_FOOD: "Place this person in a miniature world of giant pastries and fruit, exploring it with a delighted expression.",
  CIRCUS: "Show this person as a joyful circus performer balancing on a giant striped ball with playful confetti in the air.",
  ROBOT: "Place this person beside a friendly, quirky robot companion in a bright retro-futuristic workshop.",
  FAIRY_TALE: "Place this person in a lighthearted fairy-tale kingdom with tiny friendly dragons and oversized mushrooms.",
  PENGUIN_SKI: "Show this person on a comical ski trip alongside a group of cheerful penguins wearing colorful scarves.",
  Y2K_POP_STAR: "Show this person as a playful early-2000s pop star in a colorful original music-video set with shiny accessories and a fun pose.",
  MEME_REACTION: "Create a funny, expressive reaction portrait of this person with exaggerated but recognizable facial expression and a playful visual surprise. Do not add captions or text.",
  ALIEN_SELFIE: "Show this person taking a cheerful selfie with friendly, quirky aliens aboard a colorful spaceship.",
  BUBBLE_TEA: "Place this person in a whimsical world of giant bubble tea cups and oversized tapioca pearls, having a playful adventure.",
  ARCADE_CHAMPION: "Show this person as an enthusiastic arcade champion surrounded by colorful original game machines and confetti.",
  DANCE_BATTLE: "Show this person in a lighthearted dance battle with a friendly robot under colorful stage lights.",
  MAIN_CHARACTER: "Give this person a playful main-character moment walking through a lively city scene with confetti and a dramatic breeze.",
  FESTIVAL_CHAOS: "Show this person at a cheerful music festival where a friendly inflatable dinosaur has wandered into the photo.",
  RETRO_REWIND: "Create a joyful 1970s-inspired studio portrait with warm film grain, bold vintage colors, period styling, and playful retro props. Use an original design with no logos, famous people, or readable text.",
  NOIR_POWER_COUPLE: "Transform the person into one half of a stylish fictional 1940s-inspired crime-drama power couple, with an elegant companion, tailored vintage formalwear, dramatic black-and-white lighting, and a playful cinematic pose. Keep it glamorous and nonviolent: no weapons, smoking, gang signs, logos, famous characters, or readable text.",
  PREHISTORIC_ADVENTURE: "Place the person in an exciting but lighthearted prehistoric expedition with lush jungle foliage and a friendly original dinosaur companion. Use a cinematic adventure mood without copying any existing film, character, logo, or text; no peril or violence.",
  WIZARD_ACADEMY: "Show the person as a student at an original whimsical school of magic, wearing distinctive academic robes in a candlelit old library with floating books and gentle magical sparkles. Avoid famous characters, franchise symbols, logos, and readable text.",
  HAUNTED_MANOR: "Create a playful spooky portrait of the person exploring an original haunted manor with moonlit windows, theatrical shadows, cobwebs, and a harmless ghostly surprise. Keep it suitable for a public family audience, with no gore, graphic violence, famous characters, logos, or text.",
  VAMPIRE_MASQUERADE: "Create an elegant, playful gothic masquerade portrait with the person in refined evening attire, a decorative mask, candlelit ballroom, and subtle fantasy vampire atmosphere. Keep it non-graphic and family-friendly; no blood, violence, famous characters, logos, or readable text.",
} as const;

const surpriseGenres = [
  "comedy",
  "light spooky horror",
  "fantasy",
  "science fiction",
  "adventure",
  "mystery",
  "retro pop culture",
  "surreal dreamscape",
] as const;

function surprisePrompt(): string {
  const genre = surpriseGenres[randomInt(surpriseGenres.length)];
  return `Invent a fresh, original photobooth scene in the ${genre} genre. Create a visually clear, imaginative scenario with an unexpected twist; do not reuse a named preset or add written text. The person's outfit or costume may change to fit the scene. Preserve the person's recognizable face and identity. Keep the result suitable for a public audience; spooky horror must stay playful and non-graphic, with no gore, graphic violence, or sexual content.`;
}

export const backgroundPrompts = {
  BEACH: "Replace the background with a sunny beach and gentle ocean waves.",
  CITY_NIGHT: "Replace the background with a lively city skyline at night and colorful lights.",
  GARDEN: "Replace the background with a lush garden in warm afternoon light.",
  MOUNTAINS: "Replace the background with scenic mountains beneath a clear blue sky.",
  FOREST: "Replace the background with a sunlit forest and a winding path.",
  SNOW: "Replace the background with a peaceful snow-covered landscape.",
  DESERT: "Replace the background with warm sand dunes and a soft desert sky.",
  SUNSET: "Replace the background with a glowing seaside sunset.",
  LIBRARY: "Replace the background with a cozy library lined with bookshelves.",
  CASTLE: "Replace the background with the courtyard of a picturesque stone castle.",
  CAFE: "Replace the background with a charming outdoor cafe.",
  STUDIO: "Replace the background with a clean photography studio backdrop in a warm neutral tone.",
  NEON_ARCADE: "Replace the background with a colorful neon arcade full of original game machines.",
  ROOFTOP: "Replace the background with a stylish city rooftop at golden hour.",
  STREET_ART: "Replace the background with a vibrant street-art wall featuring abstract, original murals without text.",
  MUSIC_FESTIVAL: "Replace the background with a lively outdoor music festival and soft colorful lights.",
  Y2K_BEDROOM: "Replace the background with a playful early-2000s inspired bedroom with colorful decor and no logos or text.",
  CYBER_CITY: "Replace the background with a vibrant futuristic city at night with glowing lights and no readable signs.",
  PASTEL_CLOUDS: "Replace the background with a dreamy sky filled with soft pastel clouds.",
  SKATE_PARK: "Replace the background with a sunlit skate park decorated with colorful abstract art.",
} as const;
type FrameStyle = Exclude<FrameChoice, "NONE">;
export const frameBorders: Record<Exclude<FrameStyle, "POLAROID">, {
  innerWidth: number; innerColor: string; outerWidth: number; outerColor: string;
}> = {
  GALLERY: { innerWidth: 48, innerColor: "#f8f6f0", outerWidth: 20, outerColor: "#302c29" },
  GOLD: { innerWidth: 24, innerColor: "#c99b45", outerWidth: 8, outerColor: "#4f3520" },
  SILVER: { innerWidth: 28, innerColor: "#d6dbe0", outerWidth: 8, outerColor: "#68717b" },
  BLACK: { innerWidth: 32, innerColor: "#111827", outerWidth: 8, outerColor: "#4b5563" },
  WHITE: { innerWidth: 40, innerColor: "#ffffff", outerWidth: 3, outerColor: "#d1d5db" },
  WOOD: { innerWidth: 30, innerColor: "#9a6540", outerWidth: 10, outerColor: "#5d3826" },
  ROSE: { innerWidth: 32, innerColor: "#e9b6b6", outerWidth: 8, outerColor: "#8c4b56" },
  NEON: { innerWidth: 20, innerColor: "#22d3ee", outerWidth: 20, outerColor: "#111827" },
  PASTEL: { innerWidth: 40, innerColor: "#f4d8ef", outerWidth: 8, outerColor: "#b9a1d2" },
  TEAL: { innerWidth: 28, innerColor: "#0f766e", outerWidth: 8, outerColor: "#064e3b" },
  VINTAGE: { innerWidth: 48, innerColor: "#e8d8b7", outerWidth: 12, outerColor: "#6b4f37" },
  HOT_PINK: { innerWidth: 28, innerColor: "#ec4899", outerWidth: 10, outerColor: "#831843" },
  ELECTRIC_BLUE: { innerWidth: 24, innerColor: "#3b82f6", outerWidth: 14, outerColor: "#1e3a8a" },
  LIME_POP: { innerWidth: 28, innerColor: "#a3e635", outerWidth: 8, outerColor: "#365314" },
  LAVENDER: { innerWidth: 36, innerColor: "#c4b5fd", outerWidth: 8, outerColor: "#6d28d9" },
  CORAL: { innerWidth: 30, innerColor: "#fb7185", outerWidth: 8, outerColor: "#9f1239" },
  SUNSHINE: { innerWidth: 32, innerColor: "#fde047", outerWidth: 10, outerColor: "#a16207" },
  MIDNIGHT: { innerWidth: 42, innerColor: "#1e293b", outerWidth: 6, outerColor: "#94a3b8" },
  MINT: { innerWidth: 38, innerColor: "#99f6e4", outerWidth: 8, outerColor: "#0f766e" },
};

const model = "gemini-3.1-flash-lite-image";
const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

@Injectable()
export class FunnyImageLabService {
  private readonly logger = new Logger(FunnyImageLabService.name);

  assertEnabled(): void {
    if (process.env.TRYON_LAB_ENABLED !== "true") {
      throw new ApiErrorException(
        HttpStatus.FORBIDDEN,
        "FUNNY_IMAGE_LAB_DISABLED",
        "Funny Image Lab is disabled for this environment.",
      );
    }
  }

  async generate(input: {
    image: Buffer;
    mimeType: string;
    funny: FunnyChoice;
    background: BackgroundChoice;
    frame: FrameChoice;
  }) {
    this.assertEnabled();
    return this.generateForKiosk(input);
  }

  async generateForKiosk(input: {
    image: Buffer;
    mimeType: string;
    funny: FunnyChoice;
    background: BackgroundChoice;
    frame: FrameChoice;
    requestId?: string;
  }): Promise<{
    imageDataUri: string;
    model: string;
    funny: FunnyChoice;
    background: BackgroundChoice;
    frame: FrameChoice;
  }> {
    const funny = input.funny;
    let image = input.image;
    let mimeType = input.mimeType;
    if (funny !== "NONE") {
      const generated = await this.generateWithGemini(
        image,
        mimeType,
        funny === "SURPRISE"
          ? surprisePrompt()
          : `${funnyPrompts[funny]} Keep the person's face recognizable and identity intact. Clothing may change to fit the scene. Keep the result suitable for a public audience and do not add text.`,
        input.requestId,
      );
      image = generated.image;
      mimeType = generated.mimeType;
    }
    if (input.background !== "NONE") {
      const generated = await this.generateWithGemini(
        image,
        mimeType,
        `${backgroundPrompts[input.background]} Preserve the person exactly, including their recognizable face, expression, hair, clothing, accessories, and pose. Edit only the background; do not alter any part of the person. Do not add text.`,
        input.requestId,
      );
      image = generated.image;
      mimeType = generated.mimeType;
    }
    if (input.frame !== "NONE") {
      // Frames are added locally as borders and never sent as an image edit.
      image = await this.applyFrame(image, input.frame);
      mimeType = "image/png";
    }
    return {
      imageDataUri: `data:${mimeType};base64,${image.toString("base64")}`,
      model: funny !== "NONE" || input.background !== "NONE"
        ? input.frame !== "NONE" ? `${model} + SelfX frame` : model
        : "SelfX frame",
      funny,
      background: input.background,
      frame: input.frame,
    };
  }

  async generatePhotoBoothPreset(input: {
    image: Buffer;
    mimeType: string;
    category: "FUNNY" | "BACKGROUND" | "FRAME";
    code: string;
    instructions: string | null;
    frameConfig: unknown;
    requestId?: string;
  }): Promise<{ imageDataUri: string; model: string }> {
    let image = input.image;
    let mimeType = input.mimeType;
    let modelLabel = "SelfX frame";

    if (input.category === "FUNNY") {
      const prompt = input.code === "SURPRISE" && !input.instructions
        ? surprisePrompt()
        : input.instructions;
      if (!prompt) throw invalidPreset();
      const generated = await this.generateWithGemini(
        image,
        mimeType,
        `${prompt} Keep the person's face recognizable and identity intact. Clothing may change to fit the scene. Keep the result suitable for a public audience and do not add text.`,
        input.requestId,
      );
      image = generated.image;
      mimeType = generated.mimeType;
      modelLabel = model;
    } else if (input.category === "BACKGROUND") {
      if (!input.instructions) throw invalidPreset();
      const generated = await this.generateWithGemini(
        image,
        mimeType,
        `${input.instructions} Preserve the person exactly, including their recognizable face, expression, hair, clothing, accessories, and pose. Edit only the background; do not alter any part of the person. Do not add text.`,
        input.requestId,
      );
      image = generated.image;
      mimeType = generated.mimeType;
      modelLabel = model;
    } else {
      image = await this.applyFrameSettings(image, input.frameConfig);
      mimeType = "image/png";
    }

    return {
      imageDataUri: `data:${mimeType};base64,${image.toString("base64")}`,
      model: modelLabel,
    };
  }

  async generateFromPresets(input: {
    image: Buffer;
    mimeType: string;
    funny: { code: string; instructions: string | null; frameConfig: unknown } | null;
    background: { code: string; instructions: string | null; frameConfig: unknown } | null;
    frame: { code: string; instructions: string | null; frameConfig: unknown } | null;
    requestId?: string;
  }) {
    this.assertEnabled();
    let image = input.image;
    let mimeType = input.mimeType;
    let modelLabel = "SelfX frame";
    for (const [category, preset] of [
      ["FUNNY", input.funny],
      ["BACKGROUND", input.background],
      ["FRAME", input.frame],
    ] as const) {
      if (!preset) continue;
      const result = await this.generatePhotoBoothPreset({
        image, mimeType, category, code: preset.code,
        instructions: preset.instructions, frameConfig: preset.frameConfig,
        requestId: input.requestId,
      });
      const [header, data] = result.imageDataUri.split(",", 2);
      mimeType = header!.slice(5, -7);
      image = Buffer.from(data!, "base64");
      if (category !== "FRAME") modelLabel = result.model;
    }
    return {
      imageDataUri: `data:${mimeType};base64,${image.toString("base64")}`,
      model: input.frame && modelLabel !== "SelfX frame"
        ? `${modelLabel} + SelfX frame` : modelLabel,
      funny: input.funny?.code ?? "NONE",
      background: input.background?.code ?? "NONE",
      frame: input.frame?.code ?? "NONE",
    };
  }

  private async generateWithGemini(image: Buffer, mimeType: string, prompt: string, requestId?: string): Promise<{ image: Buffer; mimeType: string }> {
    const apiKey = process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new ApiErrorException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "FUNNY_IMAGE_LAB_NOT_CONFIGURED",
        "Funny Image Lab is not configured.",
      );
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { inlineData: { mimeType, data: image.toString("base64") } },
              { text: prompt },
            ],
          }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        }),
        signal: AbortSignal.timeout(90_000),
      });
    } catch {
      throw new ApiErrorException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "FUNNY_IMAGE_PROVIDER_UNAVAILABLE",
        "Image generation could not be reached. Try again shortly.",
      );
    }

    if (!response.ok) {
      let providerStatus: string | null = null;
      let providerReason: string | null = null;
      try {
        const body: unknown = await response.json();
        if (body && typeof body === "object" && "error" in body) {
          const error = body.error;
          if (error && typeof error === "object") {
            providerStatus = diagnosticCode("status" in error ? error.status : null);
            const details = "details" in error ? error.details : null;
            if (Array.isArray(details)) {
              for (const detail of details) {
                if (detail && typeof detail === "object" && "reason" in detail) {
                  providerReason = diagnosticCode(detail.reason);
                  if (providerReason) break;
                }
              }
            }
          }
        }
      } catch {
        // An unreadable provider error remains a safe generic 502.
      }
      this.logger.warn({
        event: "funny_image_provider_rejected",
        requestId: requestId ?? null,
        httpStatus: response.status,
        providerStatus,
        providerReason,
      });
      throw new ApiErrorException(
        HttpStatus.BAD_GATEWAY,
        "FUNNY_IMAGE_PROVIDER_FAILED",
        "Image generation could not be completed. Check the Google API key and model access if this persists.",
      );
    }

    let body: {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string }; thought?: boolean }> };
      }>;
    };
    try {
      body = await response.json();
    } catch {
      throw new ApiErrorException(
        HttpStatus.BAD_GATEWAY,
        "FUNNY_IMAGE_PROVIDER_FAILED",
        "Image generation returned an invalid response. Try again shortly.",
      );
    }
    let resultImage: { mimeType?: string; data?: string } | undefined;
    for (const part of body?.candidates?.[0]?.content?.parts ?? []) {
      if (!part.thought && part.inlineData?.data &&
        ["image/png", "image/jpeg", "image/webp"].includes(part.inlineData.mimeType ?? "")) {
        resultImage = part.inlineData;
      }
    }
    if (!resultImage?.data || !resultImage.mimeType) {
      throw new ApiErrorException(
        HttpStatus.BAD_GATEWAY,
        "FUNNY_IMAGE_NO_RESULT",
        "No image was returned. Try another photo or option.",
      );
    }

    return { image: Buffer.from(resultImage.data, "base64"), mimeType: resultImage.mimeType };
  }

  private async applyFrame(image: Buffer, style: FrameStyle): Promise<Buffer> {
    try {
      const photo = await sharp(image)
        .rotate()
        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
      let framed: Buffer;
      if (style === "POLAROID") {
        framed = await sharp(photo).extend({
          top: 24, right: 24, bottom: 96, left: 24, background: "#fffdf7",
        }).png().toBuffer();
      } else {
        const border = frameBorders[style];
        const inner = await sharp(photo).extend({
          top: border.innerWidth, right: border.innerWidth,
          bottom: border.innerWidth, left: border.innerWidth,
          background: border.innerColor,
        }).png().toBuffer();
        framed = await sharp(inner).extend({
          top: border.outerWidth, right: border.outerWidth,
          bottom: border.outerWidth, left: border.outerWidth,
          background: border.outerColor,
        }).png().toBuffer();
      }
      return framed;
    } catch {
      throw new ApiErrorException(
        HttpStatus.BAD_REQUEST,
        "FUNNY_IMAGE_INPUT_INVALID",
        "The uploaded photo could not be processed.",
      );
    }
  }

  private async applyFrameSettings(image: Buffer, value: unknown): Promise<Buffer> {
    const config = parseFrameSettings(value);
    if (!config) throw invalidPreset();
    try {
      const photo = await sharp(image)
        .rotate()
        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
      const inner = await sharp(photo).extend({
        top: config.innerWidth,
        right: config.innerWidth,
        bottom: config.innerWidth + config.bottomExtra,
        left: config.innerWidth,
        background: config.innerColor,
      }).png().toBuffer();
      const framed = config.outerWidth > 0
        ? await sharp(inner).extend({
            top: config.outerWidth,
            right: config.outerWidth,
            bottom: config.outerWidth,
            left: config.outerWidth,
            background: config.outerColor,
          }).png().toBuffer()
        : inner;
      return framed;
    } catch {
      throw invalidPreset();
    }
  }
}

export function parseFrameSettings(value: unknown): {
  innerWidth: number;
  innerColor: string;
  outerWidth: number;
  outerColor: string;
  bottomExtra: number;
} | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  const width = (key: string, fallback: number) =>
    Number.isInteger(candidate[key]) && (candidate[key] as number) >= 0 &&
      (candidate[key] as number) <= 80
      ? candidate[key] as number
      : fallback;
  const color = (key: string, fallback: string) =>
    typeof candidate[key] === "string" && /^#[0-9a-fA-F]{6}$/.test(candidate[key] as string)
      ? candidate[key] as string
      : fallback;
  if (!["innerWidth", "outerWidth", "bottomExtra"].every((key) =>
    candidate[key] === undefined || (Number.isInteger(candidate[key]) && (candidate[key] as number) >= 0 && (candidate[key] as number) <= 80))) return null;
  if (["innerColor", "outerColor"].some((key) =>
    candidate[key] !== undefined && (typeof candidate[key] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(candidate[key] as string)))) return null;
  return {
    innerWidth: width("innerWidth", 24),
    innerColor: color("innerColor", "#ffffff"),
    outerWidth: width("outerWidth", 0),
    outerColor: color("outerColor", "#111827"),
    bottomExtra: width("bottomExtra", 0),
  };
}

function invalidPreset(): ApiErrorException {
  return new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    "PHOTO_BOOTH_PRESET_INVALID",
    "This Photo Booth preset is not configured correctly.",
  );
}

function diagnosticCode(value: unknown): string | null {
  return typeof value === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(value) ? value : null;
}
