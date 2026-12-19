import { Prisma } from "@prisma/client";

export const STORE_KIOSK_MODULES = [
  "GARMENTS",
  "JEWELLERY",
  "FUNNY_IMAGES",
  "LIVE_TRY_ON",
] as const;

export type StoreKioskModule = (typeof STORE_KIOSK_MODULES)[number];

export function eligibleStoreKioskModules(featureKeys: string[]): StoreKioskModule[] {
  const eligible: StoreKioskModule[] = [];
  if (featureKeys.includes("GARMENT_TRY_ON")) eligible.push("GARMENTS");
  if (featureKeys.includes("JEWELLERY_TRY_ON")) eligible.push("JEWELLERY");
  if (featureKeys.includes("FUNNY_IMAGES")) {
    eligible.push("FUNNY_IMAGES");
  }
  if (featureKeys.includes("LIVE_TRY_ON")) {
    eligible.push("LIVE_TRY_ON");
  }
  return eligible;
}

export function selectedStoreKioskModules(
  settings: Prisma.JsonValue | null,
  eligible: StoreKioskModule[],
): StoreKioskModule[] {
  const value = settings && typeof settings === "object" && !Array.isArray(settings)
    ? settings.kioskModules
    : null;
  const saved = value && typeof value === "object" && !Array.isArray(value)
    ? value.selectedModules
    : null;
  const source = Array.isArray(saved) ? saved : ["GARMENTS", "JEWELLERY"];
  return [...new Set(source.filter((item): item is StoreKioskModule => eligible.includes(item as StoreKioskModule)))].slice(0, 2);
}
