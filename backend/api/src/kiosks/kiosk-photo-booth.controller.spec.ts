import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { KioskPhotoBoothController } from "./kiosk-photo-booth.controller.js";

async function photoRequest(category = "FUNNY", option = "SPACE") {
  const buffer = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#ffffff" } }).png().toBuffer();
  return {
    headers: { authorization: "Bearer device" },
    isMultipart: () => true,
    parts: async function* () {
      yield { type: "field", fieldname: "category", value: category };
      yield { type: "field", fieldname: "option", value: option };
      yield { type: "field", fieldname: "consentAcceptedAt", value: new Date().toISOString() };
      yield { type: "file", fieldname: "personImage", mimetype: "image/png", toBuffer: async () => buffer };
    },
  };
}

function setup(featureKeys = ["KIOSK_MANAGEMENT", "FUNNY_IMAGES"], selectedModules = ["GARMENTS", "FUNNY_IMAGES"]) {
  const kiosks = { requireDevice: vi.fn().mockResolvedValue({ id: "device-1", organizationId: "store-1" }) };
  const prisma = { organization: { findUnique: vi.fn().mockResolvedValue({ settings: { kioskModules: { selectedModules } } }) } };
  const entitlements = { getStoreFeatureKeys: vi.fn().mockResolvedValue(featureKeys) };
  const generator = { generatePhotoBoothPreset: vi.fn().mockResolvedValue({ imageDataUri: "data:image/png;base64,dGVzdA==" }) };
  const presets = { requirePublished: vi.fn().mockResolvedValue({ category: "FUNNY", code: "SPACE", instructions: "", frameConfig: null }) };
  const controller = new KioskPhotoBoothController(kiosks as never, prisma as never, entitlements as never, generator as never, presets as never);
  return { controller, kiosks, generator };
}

describe("kiosk Photo Booth", () => {
  it("rejects a Store without the Funny Images plan feature", async () => {
    const { controller, generator } = setup(["KIOSK_MANAGEMENT"]);
    await expect(controller.generate(await photoRequest() as never)).rejects.toBeDefined();
    expect(generator.generatePhotoBoothPreset).not.toHaveBeenCalled();
  });

  it("rejects a Store that has not selected Photo Booth", async () => {
    const { controller, generator } = setup(undefined, ["GARMENTS", "JEWELLERY"]);
    await expect(controller.generate(await photoRequest() as never)).rejects.toBeDefined();
    expect(generator.generatePhotoBoothPreset).not.toHaveBeenCalled();
  });

  it("passes a selected look and validated photo to the generator", async () => {
    const { controller, kiosks, generator } = setup();
    await expect(controller.generate(await photoRequest() as never)).resolves.toHaveProperty("imageDataUri");
    expect(kiosks.requireDevice).toHaveBeenCalledWith("Bearer device");
    expect(generator.generatePhotoBoothPreset).toHaveBeenCalledWith(expect.objectContaining({
      mimeType: "image/png", category: "FUNNY", code: "SPACE", instructions: "", frameConfig: null,
    }));
  });

  it("rejects unsupported looks before generation", async () => {
    const { controller, generator } = setup();
    await expect(controller.generate(await photoRequest("FUNNY", "UNKNOWN") as never)).rejects.toBeDefined();
    expect(generator.generatePhotoBoothPreset).not.toHaveBeenCalled();
  });
});
