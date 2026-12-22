import { describe, expect, it, vi } from "vitest";
import { AppReleasesService } from "./app-releases.service.js";

function setup() {
  const prisma = {
    appRelease: {
      count: vi.fn().mockResolvedValue(31),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const service = Object.create(AppReleasesService.prototype) as AppReleasesService;
  Object.assign(service, { prisma });
  return { prisma, service };
}

describe("app release numbered pagination", () => {
  it("counts and offsets platform release pages with the same filter", async () => {
    const { prisma, service } = setup();
    const result = await service.list(false, undefined, 15, "KIOSK", 2);

    expect(prisma.appRelease.count).toHaveBeenCalledOnce();
    expect(prisma.appRelease.count.mock.calls[0]![0].where).toEqual(
      prisma.appRelease.findMany.mock.calls[0]![0].where,
    );
    expect(prisma.appRelease.findMany.mock.calls[0]![0].skip).toBe(15);
    expect(result).toMatchObject({ page: 2, pageSize: 15, total: 31, totalPages: 3 });
  });

  it("counts only published downloads on numbered pages", async () => {
    const { prisma, service } = setup();
    const result = await service.listPublishedDownloads(undefined, 15, "KIOSK", 3);

    expect(prisma.appRelease.count.mock.calls[0]![0].where.status).toBe("PUBLISHED");
    expect(prisma.appRelease.findMany.mock.calls[0]![0].skip).toBe(30);
    expect(result).toMatchObject({ page: 3, total: 31, totalPages: 3 });
  });

  it("keeps cursor pagination available to existing clients", async () => {
    const { prisma, service } = setup();
    await service.list(true, "previous-id", 25);

    expect(prisma.appRelease.count).not.toHaveBeenCalled();
    expect(prisma.appRelease.findMany.mock.calls[0]![0].where.id).toEqual({
      lt: "previous-id",
    });
  });
});
