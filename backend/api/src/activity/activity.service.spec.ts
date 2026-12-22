import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActivityService } from "./activity.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import type { StoreRbacService } from "../rbac/store-rbac.service.js";
import type { TenantManagementService } from "../organizations/tenant-management.service.js";

const user = { id: "viewer", authSessionId: "session" };
const row = {
  id: "01a12345-1234-7123-8123-123456789abc",
  organizationId: "store-1",
  storeId: null,
  actorUserId: "viewer",
  actorSnapshot: null,
  action: "USER_UPDATED",
  resourceType: "user",
  resourceId: null,
  requestId: null,
  metadata: {},
  createdAt: new Date("2026-11-29T10:00:00Z"),
  actorUser: null,
  organization: { id: "store-1", name: "Store One" },
};
function createDependencies() {
  const db = {
    auditLog: {
      findMany: vi.fn().mockResolvedValue([row]),
      count: vi.fn().mockResolvedValue(31),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    organization: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi
        .fn()
        .mockResolvedValue({ id: "store-1", name: "Store One" }),
    },
  };
  const platform = { hasPermission: vi.fn().mockResolvedValue(false) };
  const rbac = {
    effectivePermissions: vi
      .fn()
      .mockResolvedValue({ permissions: ["audit.view"], platformBypass: true }),
  };
  const tenants = {
    getCurrentStore: vi.fn().mockResolvedValue({
      store: { id: "store-1", name: "Store One" },
      impersonation: null,
    }),
  };
  return { db, platform, rbac, tenants };
}
let dependencies: ReturnType<typeof createDependencies>;
let db: typeof dependencies.db, platform: typeof dependencies.platform;
let rbac: typeof dependencies.rbac, tenants: typeof dependencies.tenants;
let service: ActivityService;
beforeEach(() => {
  dependencies = createDependencies();
  ({ db, platform, rbac, tenants } = dependencies);
  service = new ActivityService(
    db as unknown as PrismaService,
    platform as unknown as PlatformAuthorizationService,
    rbac as unknown as StoreRbacService,
    tenants as unknown as TenantManagementService,
    { jwtAccessSecret: "test-only" },
  );
});
describe("Activity authorization and queries", () => {
  it("pins Store queries to the authorized tenant and explicitly disables platform bypass", async () => {
    await service.list(user, { pageSize: 25, sort: "newest" });
    expect(rbac.effectivePermissions).toHaveBeenCalledWith(
      "viewer",
      "store-1",
      false,
      "session",
    );
    const query = db.auditLog.findMany.mock.calls[0]![0];
    expect(JSON.stringify(query.where)).toContain('"organizationId":"store-1"');
    expect(query.take).toBe(26);
  });
  it("counts and offsets numbered pages within the authorized Store", async () => {
    const result = await service.list(user, { page: 2, pageSize: 25 });
    expect(db.auditLog.count).toHaveBeenCalledOnce();
    expect(db.auditLog.count.mock.calls[0]![0].where).toEqual(
      db.auditLog.findMany.mock.calls[0]![0].where,
    );
    expect(JSON.stringify(db.auditLog.count.mock.calls[0]![0].where)).toContain(
      '"organizationId":"store-1"',
    );
    expect(db.auditLog.findMany.mock.calls[0]![0].skip).toBe(25);
    expect(result.pagination).toMatchObject({ page: 2, total: 31, totalPages: 2 });
  });
  it("denies view when only an unrelated permission or bypass is present", async () => {
    rbac.effectivePermissions.mockResolvedValue({
      permissions: ["users.view"],
      platformBypass: true,
    });
    await expect(service.list(user, {})).rejects.toThrow();
    expect(db.auditLog.findMany).not.toHaveBeenCalled();
  });
  it("does not let impersonation escape to another Store or global audit scope", async () => {
    platform.hasPermission.mockResolvedValue(true);
    tenants.getCurrentStore.mockResolvedValue({
      store: { id: "store-1", name: "Store One" },
      impersonation: { id: "imp" },
    });
    await expect(service.list(user, { storeId: "store-2" })).rejects.toThrow();
    expect(db.auditLog.findMany).not.toHaveBeenCalled();
    await service.list(user, {});
    expect(
      JSON.stringify(db.auditLog.findMany.mock.calls[0]![0].where),
    ).toContain('"organizationId":"store-1"');
  });
  it("returns the same not-found response for an absent/out-of-scope event", async () => {
    await expect(service.detail(user, row.id, {})).rejects.toMatchObject({
      response: {
        error: {
          code: "ACTIVITY_NOT_FOUND",
          message: "Activity event was not found.",
        },
      },
    });
    expect(
      JSON.stringify(db.auditLog.findFirst.mock.calls[0]![0].where),
    ).toContain('"organizationId":"store-1"');
  });
  it("requires export authority in addition to view and never falls back to client-side export", async () => {
    await expect(service.export(user, {})).rejects.toThrow();
    expect(db.auditLog.findMany).not.toHaveBeenCalled();
  });
  it("refuses to release CSV if its export audit cannot be persisted", async () => {
    rbac.effectivePermissions.mockResolvedValue({
      permissions: ["audit.view", "audit.export"],
    });
    db.auditLog.create.mockRejectedValue(new Error("audit unavailable"));
    await expect(service.export(user, {})).rejects.toThrow("audit unavailable");
  });
  it("rejects reversed dates and unsupported page sizes before querying records", async () => {
    await expect(
      service.list(user, {
        from: "2026-11-30T00:00:00Z",
        to: "2026-11-01T00:00:00Z",
      }),
    ).rejects.toThrow();
    await expect(service.list(user, { pageSize: 10000 })).rejects.toThrow();
    expect(db.auditLog.findMany).not.toHaveBeenCalled();
  });
  it("rejects oversized exports without recording a successful export or silently truncating", async () => {
    rbac.effectivePermissions.mockResolvedValue({
      permissions: ["audit.view", "audit.export"],
    });
    db.auditLog.findMany.mockResolvedValue(
      Array.from({ length: 500 }, () => row),
    );
    await expect(service.export(user, {})).rejects.toMatchObject({
      response: { error: { code: "ACTIVITY_EXPORT_TOO_LARGE" } },
    });
    expect(db.auditLog.findMany).toHaveBeenCalledTimes(21);
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});
