import {
  backgroundPrompts,
  frameBorders,
  FUNNY_IMAGE_OPTIONS,
  funnyPrompts,
  parseFrameSettings,
} from "../try-on-lab/funny-image-lab.service.js";

export type PhotoBoothPresetCategory = "FUNNY" | "BACKGROUND" | "FRAME";

export interface DefaultPhotoBoothPreset {
  category: PhotoBoothPresetCategory;
  code: string;
  name: string;
  instructions: string | null;
  frameConfig: Record<string, number | string> | null;
  localThumbnailPath: string;
}

const labels: Record<string, string> = {
  SURPRISE: "Surprise Me",
  MINIATURE: "Tiny Explorer",
  UNDERWATER: "Underwater Adventure",
  DINOSAUR: "Dinosaur Photobomb",
  GIANT_FOOD: "Giant Food World",
  PENGUIN_SKI: "Penguin Ski Trip",
  Y2K_POP_STAR: "Y2K Pop Star",
  ALIEN_SELFIE: "Alien Selfie",
  ARCADE_CHAMPION: "Arcade Champion",
  MAIN_CHARACTER: "Main Character",
  FESTIVAL_CHAOS: "Festival Photobomb",
  BEACH: "Sunny Beach",
  CITY_NIGHT: "City Lights",
  FOREST: "Sunlit Forest",
  SNOW: "Snow",
  SUNSET: "Seaside Sunset",
  LIBRARY: "Cozy Library",
  CAFE: "Outdoor Cafe",
  STUDIO: "Photo Studio",
  STREET_ART: "Street Art",
  POLAROID: "Polaroid",
  HOT_PINK: "Hot Pink",
  ELECTRIC_BLUE: "Electric Blue",
  LIME_POP: "Lime Pop",
  MINT: "Mint",
};

const thumbnailNames: Record<string, string> = {
  MINIATURE: "tiny-explorer",
  Y2K_POP_STAR: "y2k-pop-star",
};

function displayName(code: string): string {
  return labels[code] ?? code
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function thumbnailName(code: string): string {
  return thumbnailNames[code] ?? code.toLowerCase().replaceAll("_", "-");
}

export function defaultPhotoBoothPresets(): DefaultPhotoBoothPreset[] {
  const presets: DefaultPhotoBoothPreset[] = [];
  for (const code of FUNNY_IMAGE_OPTIONS.FUNNY) {
    if (code === "NONE") continue;
    presets.push({
      category: "FUNNY",
      code,
      name: displayName(code),
      instructions: code === "SURPRISE" ? null : funnyPrompts[code],
      frameConfig: null,
      localThumbnailPath: `kiosk/assets/photo_booth/funny/${thumbnailName(code)}.jpg`,
    });
  }
  for (const code of FUNNY_IMAGE_OPTIONS.BACKGROUND) {
    if (code === "NONE") continue;
    presets.push({
      category: "BACKGROUND",
      code,
      name: displayName(code),
      instructions: backgroundPrompts[code],
      frameConfig: null,
      localThumbnailPath: `kiosk/assets/photo_booth/background/${thumbnailName(code)}.jpg`,
    });
  }
  for (const code of FUNNY_IMAGE_OPTIONS.FRAME) {
    if (code === "NONE") continue;
    const frame = code === "POLAROID"
      ? { innerWidth: 24, innerColor: "#fffdf7", outerWidth: 0, outerColor: "#fffdf7", bottomExtra: 72 }
      : frameBorders[code];
    const frameConfig = parseFrameSettings(frame);
    if (!frameConfig) throw new Error(`Invalid default Photo Booth frame: ${code}`);
    presets.push({
      category: "FRAME",
      code,
      name: displayName(code),
      instructions: null,
      frameConfig,
      localThumbnailPath: `kiosk/assets/photo_booth/frames/${thumbnailName(code)}.jpg`,
    });
  }
  return presets;
}
