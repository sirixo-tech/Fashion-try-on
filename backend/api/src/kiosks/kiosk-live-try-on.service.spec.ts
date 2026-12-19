import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiErrorException } from "../common/api-error.exception.js";
import { KioskLiveTryOnService } from "./kiosk-live-try-on.service.js";

vi.mock("../ai/live-try-on/live-try-on-provider.js", () => ({
  createLiveTryOnProviderSession: vi.fn().mockResolvedValue({ status: 201, payload: { id: "provider-session" } }),
}));

const device = { id: "device-1", organizationId: "store-1", assignmentScope: "ORGANIZATION" } as const;
const productId = "product-1";

function fixture() {
  const prisma = {
    organization: { findUnique: vi.fn().mockResolvedValue({ status: "ACTIVE", settings: { kioskModules: { selectedModules: ["LIVE_TRY_ON", "GARMENTS"] } } }) },
    product: { findFirst: vi.fn().mockResolvedValue({ id: productId, imageUrl: "https://example.com/garment.jpg", imageStorageKey: null }) },
    kioskLiveTryOnSession: {
      upsert: vi.fn().mockResolvedValue({ id: "session-1", kioskDeviceId: device.id, productId, durationSeconds: 30 }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const entitlements = { getStoreFeatureKeys: vi.fn().mockResolvedValue(["LIVE_TRY_ON"]) };
  const settings = { liveTryOnSessionDurationSeconds: vi.fn().mockResolvedValue(30) };
  const service = new KioskLiveTryOnService(prisma as never, entitlements as never, settings as never, {} as never, {} as never);
  return { service, prisma, entitlements };
}

describe("Kiosk Live Try-On admission", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires the assigned Store's feature and selected kiosk module", async () => {
    const { service, prisma, entitlements } = fixture();
    await expect(service.getSettings(device)).resolves.toEqual({ sessionDurationSeconds: 30 });
    entitlements.getStoreFeatureKeys.mockResolvedValue([]);
    await expect(service.getSettings(device)).rejects.toBeInstanceOf(ApiErrorException);
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });

  it("limits the garment lookup to the device's Store and platform catalog", async () => {
    const { service, prisma } = fixture();
    await service.createSession({ device, productId, requestId: "request-1", queue: true });
    expect(prisma.product.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: productId, active: true, vtoEnabled: true, productVertical: "GARMENT",
        OR: [{ scope: "PLATFORM_DEFAULT" }, { scope: "STORE", organizationId: "store-1" }],
      }),
    }));
    expect(prisma.kioskLiveTryOnSession.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ organizationId: "store-1", kioskDeviceId: "device-1", consentVersion: "live-try-on-v1" }),
    }));
  });

  it("rejects a garment outside the authorized catalog before creating a session", async () => {
    const { service, prisma } = fixture();
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.createSession({ device, productId, requestId: "request-1", queue: true }))
      .rejects.toBeInstanceOf(ApiErrorException);
    expect(prisma.kioskLiveTryOnSession.upsert).not.toHaveBeenCalled();
  });
});
