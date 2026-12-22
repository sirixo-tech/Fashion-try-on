import { afterEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@nestjs/common";
import sharp from "sharp";

import { FUNNY_IMAGE_OPTIONS, FunnyImageLabService } from "./funny-image-lab.service.js";

const originalFetch = global.fetch;
const originalEnabled = process.env.TRYON_LAB_ENABLED;
const originalKey = process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY;

afterEach(() => {
  vi.restoreAllMocks();
  global.fetch = originalFetch;
  if (originalEnabled === undefined) delete process.env.TRYON_LAB_ENABLED;
  else process.env.TRYON_LAB_ENABLED = originalEnabled;
  if (originalKey === undefined) delete process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY;
  else process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = originalKey;
});

describe("FunnyImageLabService", () => {
  it("blocks generation when the internal lab is disabled", async () => {
    process.env.TRYON_LAB_ENABLED = "false";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const fetch = vi.fn();
    global.fetch = fetch;

    await expect(new FunnyImageLabService().generate(input())).rejects.toMatchObject({
      response: { error: { code: "FUNNY_IMAGE_LAB_DISABLED" } },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the photo and selected funny scene to Nano Banana 2 Lite", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [
          { text: "Done" },
          { inlineData: { mimeType: "image/png", data: "aW1hZ2U=" } },
        ] } }],
      }),
    });
    global.fetch = fetch;

    const result = await new FunnyImageLabService().generate(input());
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0]!;
    expect(url).toContain("gemini-3.1-flash-lite-image:generateContent");
    expect(options.headers["x-goog-api-key"]).toBe("test-key");
    const request = JSON.parse(options.body);
    expect(request.contents[0].parts[0].inlineData).toEqual({ mimeType: "image/png", data: "cGhvdG8=" });
    expect(request.contents[0].parts[1].text).toContain("cartoon portrait");
    expect(request.generationConfig.responseModalities).toEqual(["TEXT", "IMAGE"]);
    expect(result.imageDataUri).toBe("data:image/png;base64,aW1hZ2U=");
    expect(result).toMatchObject({ funny: "CARTOON", background: "NONE", frame: "NONE" });
  });

  it("uses a published custom preset's instructions in the Lab", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: "aW1hZ2U=" } },
      ] } }] }),
    });
    global.fetch = fetch;

    const result = await new FunnyImageLabService().generateFromPresets({
      image: Buffer.from("photo"), mimeType: "image/png",
      funny: { code: "HARRY_POTTER", instructions: "A magical school portrait.", frameConfig: null },
      background: null, frame: null,
    });
    const request = JSON.parse(fetch.mock.calls[0]![1].body);
    expect(request.contents[0].parts[1].text).toContain("A magical school portrait.");
    expect(result).toMatchObject({ funny: "HARRY_POTTER", background: "NONE", frame: "NONE" });
  });

  it("creates a fresh Surprise Me scene from a randomized genre", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: "aW1hZ2U=" } },
      ] } }] }),
    });
    global.fetch = fetch;

    const result = await new FunnyImageLabService().generate({
      ...input(), funny: "SURPRISE",
    });
    const request = JSON.parse(fetch.mock.calls[0]![1].body);
    expect(request.contents[0].parts[1].text).toMatch(
      /comedy|light spooky horror|fantasy|science fiction|adventure|mystery|retro pop culture|surreal dreamscape/,
    );
    expect(request.contents[0].parts[1].text).toContain("recognizable face");
    expect(request.contents[0].parts[1].text).toContain("outfit or costume may change");
    expect(result.funny).toBe("SURPRISE");
  });

  it("requests a background-only edit for background mode", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: "aW1hZ2U=" } },
      ] } }] }),
    });
    global.fetch = fetch;

    const result = await new FunnyImageLabService().generate({
      ...input(), funny: "NONE", background: "BEACH",
    });
    const request = JSON.parse(fetch.mock.calls[0]![1].body);
    expect(request.contents[0].parts[1].text).toContain("Edit only the background");
    expect(result).toMatchObject({ funny: "NONE", background: "BEACH", frame: "NONE" });
  });

  it("adds a decorative frame without calling Gemini", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    delete process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY;
    const fetch = vi.fn();
    global.fetch = fetch;
    const source = await sharp({ create: {
      width: 20, height: 30, channels: 3, background: "#ffffff",
    } }).png().toBuffer();

    const result = await new FunnyImageLabService().generate({
      image: source, mimeType: "image/png", funny: "NONE", background: "NONE", frame: "POLAROID",
    });
    const output = Buffer.from(result.imageDataUri.split(",")[1]!, "base64");
    expect(await sharp(output).metadata()).toMatchObject({ width: 68, height: 150 });
    expect(result.model).toBe("SelfX frame");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("renders every frame as a distinct image without Gemini", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    delete process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY;
    const fetch = vi.fn();
    global.fetch = fetch;
    const source = await sharp({ create: {
      width: 20, height: 30, channels: 3, background: "#ffffff",
    } }).png().toBuffer();
    const outputs = new Set<string>();

    for (const frame of FUNNY_IMAGE_OPTIONS.FRAME) {
      if (frame === "NONE") continue;
      const result = await new FunnyImageLabService().generate({
        image: source, mimeType: "image/png", funny: "NONE", background: "NONE", frame,
      });
      outputs.add(result.imageDataUri);
    }

    expect(outputs.size).toBe(FUNNY_IMAGE_OPTIONS.FRAME.length - 1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("applies funny, background, and frame selections in order", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const source = await sharp({ create: {
      width: 20, height: 30, channels: 3, background: "#ffffff",
    } }).png().toBuffer();
    const generatedData = source.toString("base64");
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: generatedData } },
      ] } }] }),
    });
    global.fetch = fetch;

    const result = await new FunnyImageLabService().generate({
      image: source, mimeType: "image/png", funny: "SPACE", background: "BEACH", frame: "POLAROID",
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    const funnyRequest = JSON.parse(fetch.mock.calls[0]![1].body);
    const backgroundRequest = JSON.parse(fetch.mock.calls[1]![1].body);
    expect(funnyRequest.contents[0].parts[1].text).toContain("space-tourist");
    expect(backgroundRequest.contents[0].parts[1].text).toContain("Replace the background");
    expect(backgroundRequest.contents[0].parts[0].inlineData.data).toBe(generatedData);
    const output = Buffer.from(result.imageDataUri.split(",")[1]!, "base64");
    expect(await sharp(output).metadata()).toMatchObject({ width: 68, height: 150 });
    expect(result).toMatchObject({ funny: "SPACE", background: "BEACH", frame: "POLAROID" });
  });

  it("does not expose provider errors to the browser", async () => {
    process.env.TRYON_LAB_ENABLED = "true";
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        error: {
          status: "PERMISSION_DENIED",
          message: "Sensitive provider message with test-key and customer photo details",
          details: [{ reason: "API_KEY_INVALID" }],
        },
      }),
    });

    await expect(new FunnyImageLabService().generateForKiosk({ ...input(), requestId: "request-123" })).rejects.toMatchObject({
      response: { error: { code: "FUNNY_IMAGE_PROVIDER_FAILED" } },
    });
    expect(warn).toHaveBeenCalledWith({
      event: "funny_image_provider_rejected",
      requestId: "request-123",
      httpStatus: 403,
      providerStatus: "PERMISSION_DENIED",
      providerReason: "API_KEY_INVALID",
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("test-key");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("customer photo");
  });

  it("keeps the original 502 when the provider error body is unreadable", async () => {
    process.env.SELFX_FUNNY_IMAGE_GEMINI_API_KEY = "test-key";
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => { throw new Error("unreadable response"); },
    });

    await expect(new FunnyImageLabService().generateForKiosk(input())).rejects.toMatchObject({
      response: { error: { code: "FUNNY_IMAGE_PROVIDER_FAILED" } },
    });
    expect(warn).toHaveBeenCalledWith({
      event: "funny_image_provider_rejected",
      requestId: null,
      httpStatus: 500,
      providerStatus: null,
      providerReason: null,
    });
  });
});

function input() {
  return { image: Buffer.from("photo"), mimeType: "image/png", funny: "CARTOON" as const,
    background: "NONE" as const, frame: "NONE" as const };
}
