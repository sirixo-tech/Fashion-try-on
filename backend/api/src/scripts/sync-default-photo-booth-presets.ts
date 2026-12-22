import { resolve } from "node:path";

import { loadSelfxEnv } from "../config/load-env.js";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { PhotoBoothPresetsService } from "../kiosks/photo-booth-presets.service.js";
import { defaultPhotoBoothPresets } from "../kiosks/photo-booth-presets.defaults.js";

loadSelfxEnv();

async function main() {
  const db = new PrismaService();
  try {
    await db.$connect();
    const service = new PhotoBoothPresetsService(db, new ObjectStorageService());
    await service.syncDefaults(defaultPhotoBoothPresets(), resolve(__dirname, "../../../.."));
    console.log("Default Photo Booth presets are synchronized.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
