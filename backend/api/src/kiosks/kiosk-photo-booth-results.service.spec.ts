import { describe, expect, it, vi } from "vitest";

import { KioskPhotoBoothResultsService } from "./kiosk-photo-booth-results.service.js";

function setup() {
  const prisma = {
    kioskPhotoBoothResult: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const storage = {
    putObject: vi.fn().mockResolvedValue(undefined),
    createReadUrl: vi.fn().mockReturnValue("https://storage.example/read"),
    deleteObject: vi.fn().mockResolvedValue(undefined),
  };
  const service = new KioskPhotoBoothResultsService(
    prisma as never,
    storage as never,
    { publicWebBaseUrl: "https://selfx.example" } as never,
  );
  return { service, prisma, storage };
}

describe("Photo Booth result handoff", () => {
  it("stores a 24-hour result with a hashed download capability and consent record", async () => {
    const { service, prisma, storage } = setup();
    const acceptedAt = new Date("2026-12-17T10:00:00.000Z");
    const created = await service.create({
      organizationId: "store-1",
      kioskDeviceId: "device-1",
      imageDataUri: "data:image/png;base64,dGVzdA==",
      consentAcceptedAt: acceptedAt,
    });
    expect(created.shareUrl).toMatch(/^https:\/\/selfx\.example\/photo-booth\/[A-Za-z0-9_-]{43}$/);
    expect(storage.putObject).toHaveBeenCalledTimes(1);
    expect(prisma.kioskPhotoBoothResult.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "store-1",
        kioskDeviceId: "device-1",
        consentAcceptedAt: acceptedAt,
        consentVersion: "photo-booth-v1",
        capabilityDigest: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    });
    expect(JSON.stringify(prisma.kioskPhotoBoothResult.create.mock.calls)).not.toContain(created.shareUrl.split("/").pop());
  });

  it("does not return an expired image and clears expired object keys after deletion", async () => {
    const { service, prisma, storage } = setup();
    prisma.kioskPhotoBoothResult.findUnique.mockResolvedValue({
      objectKey: "key", contentType: "image/png", expiresAt: new Date(Date.now() - 1000),
    });
    await expect(service.read("a".repeat(43))).rejects.toBeDefined();
    prisma.kioskPhotoBoothResult.findMany.mockResolvedValue([{ id: "result-1", objectKey: "key" }]);
    await service.cleanupExpired();
    expect(storage.deleteObject).toHaveBeenCalledWith("key");
    expect(prisma.kioskPhotoBoothResult.update).toHaveBeenCalledWith({
      where: { id: "result-1" },
      data: expect.objectContaining({ objectKey: null, capabilityDigest: null }),
    });
  });
});
