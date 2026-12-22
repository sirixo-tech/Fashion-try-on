import { describe, expect, it, vi } from "vitest";

import { ApiErrorException } from "../common/api-error.exception.js";
import { AdminStoresService } from "./admin-stores.service.js";
import {
  eligibleStoreKioskModules,
  selectedStoreKioskModules,
} from "./store-kiosk-modules.js";

const store = {
  id: "store-1",
  status: "ACTIVE",
  settings: { storeProfile: { city: "Mysuru" } },
};

function serviceFor(featureKeys: string[]) {
  const prisma = {
    organization: { findUnique: vi.fn().mockResolvedValue(store) },
    $executeRaw: vi.fn().mockResolvedValue(1),
  };
  const entitlements = {
    getStoreFeatureKeys: vi.fn().mockResolvedValue(featureKeys),
  };
  const service = new AdminStoresService(
    prisma as never, {} as never, {} as never, {} as never,
    undefined, entitlements as never,
  );
  return { service, prisma, entitlements };
}

describe("Store kiosk module foundation", () => {
  it("makes Funny Images and Live Try-On eligible through their plan features", () => {
    expect(eligibleStoreKioskModules(["KIOSK_MANAGEMENT"])).toEqual([]);
    expect(eligibleStoreKioskModules(["GARMENT_TRY_ON"])).toEqual(["GARMENTS"]);
    expect(eligibleStoreKioskModules(["JEWELLERY_TRY_ON"])).toEqual(["JEWELLERY"]);
    expect(eligibleStoreKioskModules(["GARMENT_TRY_ON", "JEWELLERY_TRY_ON", "FUNNY_IMAGES"])).toEqual([
      "GARMENTS", "JEWELLERY", "FUNNY_IMAGES",
    ]);
    expect(eligibleStoreKioskModules(["FUNNY_IMAGES", "LIVE_TRY_ON"])).toEqual(["FUNNY_IMAGES", "LIVE_TRY_ON"]);
  });

  it("defaults legacy Stores to garment and jewellery and filters expired plan features", () => {
    expect(selectedStoreKioskModules(store.settings, ["GARMENTS", "JEWELLERY"])).toEqual(["GARMENTS", "JEWELLERY"]);
    expect(selectedStoreKioskModules({ kioskModules: { selectedModules: ["FUNNY_IMAGES", "GARMENTS"] } }, ["GARMENTS"])).toEqual(["GARMENTS"]);
  });

  it("requires one or two unique modules included in the active Store plan", async () => {
    const { service, prisma } = serviceFor(["GARMENT_TRY_ON", "JEWELLERY_TRY_ON"]);
    await expect(service.updateKioskModules("store-1", [])).rejects.toBeInstanceOf(ApiErrorException);
    await expect(service.updateKioskModules("store-1", ["GARMENTS", "JEWELLERY", "FUNNY_IMAGES"])).rejects.toBeDefined();
    await expect(service.updateKioskModules("store-1", ["GARMENTS", "GARMENTS"])).rejects.toBeDefined();
    await expect(service.updateKioskModules("store-1", ["FUNNY_IMAGES"])).rejects.toBeDefined();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it("saves one-module and two-module preferences in the requested Store's settings", async () => {
    const { service, prisma, entitlements } = serviceFor(["GARMENT_TRY_ON", "JEWELLERY_TRY_ON", "FUNNY_IMAGES"]);
    prisma.organization.findUnique
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({ ...store, settings: { ...store.settings, kioskModules: { selectedModules: ["FUNNY_IMAGES"] } } });
    await expect(service.updateKioskModules("store-1", ["FUNNY_IMAGES"])).resolves.toMatchObject({
      selectedModules: ["FUNNY_IMAGES"],
      maximumSelectable: 2,
    });
    expect(prisma.$executeRaw.mock.calls[0]).toContain('{"selectedModules":["FUNNY_IMAGES"]}');

    prisma.organization.findUnique
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({ ...store, settings: { ...store.settings, kioskModules: { selectedModules: ["GARMENTS", "FUNNY_IMAGES"] } } });
    await expect(service.updateKioskModules("store-1", ["GARMENTS", "FUNNY_IMAGES"])).resolves.toMatchObject({
      selectedModules: ["GARMENTS", "FUNNY_IMAGES"],
      maximumSelectable: 2,
    });
    expect(entitlements.getStoreFeatureKeys).toHaveBeenCalledWith("store-1");
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRaw.mock.calls[0]).toContain("store-1");
    expect(prisma.$executeRaw.mock.calls[1]).toContain('{"selectedModules":["GARMENTS","FUNNY_IMAGES"]}');
  });
});
