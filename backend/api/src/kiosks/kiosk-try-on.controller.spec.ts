import { KioskAssignmentScope } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { KioskTryOnController } from "./kiosk-try-on.controller.js";
import { parseKioskTryOnRunMultipartRequest } from "./kiosk-try-on.multipart.js";

vi.mock("./kiosk-try-on.multipart.js", () => ({
  parseKioskTryOnRunMultipartRequest: vi.fn(),
  parseKioskPersonMultipartRequest: vi.fn(),
}));

describe("Kiosk Try-On module gate", () => {
  it("requires both plan entitlement and Store selection for a device run", async () => {
    const device = { assignmentScope: KioskAssignmentScope.ORGANIZATION, organizationId: "store-1" };
    const kiosks = { requireDevice: vi.fn().mockResolvedValue(device) };
    const tryOn = { createRun: vi.fn().mockResolvedValue({ id: "run-1" }) };
    const mediaUploadSettings = { resolveTryOnCaptureImageUploadLimits: vi.fn().mockResolvedValue({ maxImageBytes: 1, personImageMaxBytes: 1, garmentImageMaxBytes: 1, jewelleryImageMaxBytes: 1 }) };
    const prisma = { organization: { findUnique: vi.fn().mockResolvedValue({ settings: { kioskModules: { selectedModules: ["GARMENTS"] } } }) } };
    const entitlements = { getStoreFeatureKeys: vi.fn().mockResolvedValue(["GARMENT_TRY_ON"]) };
    const controller = new KioskTryOnController(kiosks as never, tryOn as never, mediaUploadSettings as never, prisma as never, entitlements as never);
    vi.mocked(parseKioskTryOnRunMultipartRequest).mockResolvedValue({ tryOnVertical: "JEWELLERY" } as never);

    await expect(controller.create({ headers: { authorization: "device-token" } } as never)).rejects.toMatchObject({ response: { error: { code: "KIOSK_MODULE_UNAVAILABLE" } } });
    entitlements.getStoreFeatureKeys.mockResolvedValue(["GARMENT_TRY_ON", "JEWELLERY_TRY_ON"]);
    await expect(controller.create({ headers: { authorization: "device-token" } } as never)).rejects.toMatchObject({ response: { error: { code: "KIOSK_MODULE_UNAVAILABLE" } } });
    prisma.organization.findUnique.mockResolvedValue({ settings: { kioskModules: { selectedModules: ["GARMENTS", "JEWELLERY"] } } });
    await expect(controller.create({ headers: { authorization: "device-token" } } as never)).resolves.toMatchObject({ id: "run-1" });
    expect(tryOn.createRun).toHaveBeenCalledTimes(1);
  });
});
