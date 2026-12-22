import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { FunnyImageLabController } from "./funny-image-lab.controller.js";

function setup() {
  const auth = { requireAccessUser: vi.fn().mockResolvedValue({ id: "staff" }) };
  const lab = {
    assertEnabled: vi.fn(),
    generateFromPresets: vi.fn().mockResolvedValue({ imageDataUri: "data:image/png;base64,aW1hZ2U=" }),
  };
  const presets = {
    listPublishedOptions: vi.fn().mockResolvedValue({ data: [
      { category: "FUNNY", code: "HARRY_POTTER", name: "Harry Potter" },
    ] }),
    requirePublished: vi.fn().mockResolvedValue({
      category: "FUNNY", code: "HARRY_POTTER",
      instructions: "A magical school portrait.", frameConfig: null,
    }),
  };
  return {
    controller: new FunnyImageLabController(auth as never, lab as never, presets as never),
    auth, lab, presets,
  };
}

async function request(funny = "HARRY_POTTER") {
  const buffer = await sharp({ create: {
    width: 100, height: 100, channels: 3, background: "#ffffff",
  } }).png().toBuffer();
  return {
    id: "request-1",
    headers: { authorization: "Bearer staff" },
    isMultipart: () => true,
    parts: async function* () {
      yield { type: "field", fieldname: "funny", value: funny };
      yield { type: "field", fieldname: "background", value: "NONE" };
      yield { type: "field", fieldname: "frame", value: "NONE" };
      yield { type: "file", fieldname: "personImage", mimetype: "image/png", toBuffer: async () => buffer };
    },
  };
}

describe("Funny Image Lab published presets", () => {
  it("lists published options without instructions for an authenticated Lab user", async () => {
    const { controller, auth } = setup();
    const options = await controller.listPresets({ headers: { authorization: "Bearer staff" } } as never);
    expect(auth.requireAccessUser).toHaveBeenCalledWith("Bearer staff");
    expect(options.data).toEqual([{ category: "FUNNY", code: "HARRY_POTTER", name: "Harry Potter" }]);
  });

  it("resolves a custom preset server-side before generation", async () => {
    const { controller, lab, presets } = setup();
    await controller.create(await request() as never);
    expect(presets.requirePublished).toHaveBeenCalledWith("FUNNY", "HARRY_POTTER");
    expect(lab.generateFromPresets).toHaveBeenCalledWith(expect.objectContaining({
      funny: expect.objectContaining({ instructions: "A magical school portrait." }),
      background: null, frame: null,
    }));
  });

  it("does not generate with an unavailable preset", async () => {
    const { controller, lab, presets } = setup();
    presets.requirePublished.mockRejectedValue(new Error("Preset not published"));
    await expect(controller.create(await request() as never)).rejects.toThrow("Preset not published");
    expect(lab.generateFromPresets).not.toHaveBeenCalled();
  });
});
