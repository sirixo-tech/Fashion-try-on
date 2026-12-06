import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { createSelfxId } from "@selfx/database";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { StoresController } from "./stores.controller.js";
import { TenantAuthorizationService } from "./tenant-authorization.service.js";
import { TenantManagementService } from "./tenant-management.service.js";

const url = process.env.USERS_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
)
  throw new Error("Disposable localhost test database required.");

describe.skipIf(!url)(
  "Child-location routes use shared Store permissions",
  () => {
    const db = new PrismaClient({
      datasourceUrl: url ?? "postgresql://unused@localhost/unused_test",
    });
    const rbac = new StoreRbacService(db as never);
    const request = { headers: { authorization: "Bearer test" } } as never;
    const denied = { response: { error: { code: "STORE_PERMISSION_DENIED" } } };
    const scopeDenied = {
      response: { error: { code: "STORE_ACCESS_DENIED" } },
    };
    const limitReached = {
      response: { error: { code: "STORE_LOCATION_LIMIT_REACHED" } },
    };
    let orgId: string,
      otherOrgId: string,
      locationId: string,
      excludedId: string,
      foreignId: string;
    let userId: string, memberId: string, sessionId: string;
    let limit: number | null;
    let controller: StoresController;
    let baseline: Awaited<ReturnType<typeof db.globalStoreRole.findMany>>;
    let edges: Awaited<
      ReturnType<typeof db.globalStoreRolePermission.findMany>
    >;

    beforeAll(async () => {
      await db.$connect();
      baseline = await db.globalStoreRole.findMany();
      edges = await db.globalStoreRolePermission.findMany();
    });
    beforeEach(async () => {
      limit = 10;
      orgId = createSelfxId();
      otherOrgId = createSelfxId();
      userId = createSelfxId();
      memberId = createSelfxId();
      sessionId = createSelfxId();
      for (const id of [orgId, otherOrgId]) {
        await db.organization.create({
          data: { id, name: "Location RBAC test", slug: id, status: "ACTIVE" },
        });
        await rbac.ensureStoreRbac(id);
      }
      await db.user.create({
        data: {
          id: userId,
          email: `${userId}@location-rbac.test`,
          passwordHash: "test-only",
        },
      });
      const role = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId, systemCode: "store-admin" } },
      });
      await db.organizationMembership.create({
        data: {
          id: memberId,
          userId,
          orgId,
          role: "ORGANIZATION_OWNER",
          status: "ACTIVE",
          storeScopeMode: "ALL_STORES",
          roleAssignments: { create: { id: createSelfxId(), roleId: role.id } },
        },
      });
      await db.userSession.create({
        data: {
          id: sessionId,
          userId,
          refreshTokenHash: createSelfxId(),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      locationId = await location(orgId);
      excludedId = await location(orgId);
      foreignId = await location(otherOrgId);
      await permissions("store-admin", ["stores.view", "stores.update"]);
      await permissions("staff", ["stores.view"]);
      const tenants = new TenantManagementService(
        db as never,
        new TenantAuthorizationService(db as never),
        rbac,
        {
          getStoreCreditSummary: async () => ({
            subscription: { pricingPlan: { storeLocationLimit: limit } },
          }),
        } as never,
      );
      controller = new StoresController(
        {
          requireAccessUser: async () => ({
            id: userId,
            authSessionId: sessionId,
          }),
        } as never,
        tenants,
      );
    });
    afterEach(async () => {
      const orgIds = [orgId, otherOrgId];
      await db.auditLog.deleteMany({
        where: { organizationId: { in: orgIds } },
      });
      await db.impersonationSession.deleteMany({
        where: { actorUserId: userId },
      });
      await db.membershipStoreScope.deleteMany({
        where: { orgId: { in: orgIds } },
      });
      await db.organizationMembership.deleteMany({
        where: { orgId: { in: orgIds } },
      });
      await db.storeRole.deleteMany({ where: { orgId: { in: orgIds } } });
      await db.store.deleteMany({ where: { orgId: { in: orgIds } } });
      await db.organization.deleteMany({ where: { id: { in: orgIds } } });
      await db.platformRoleAssignment.deleteMany({ where: { userId } });
      await db.user.delete({ where: { id: userId } });
    });
    afterAll(async () => {
      await db.globalStoreRolePermission.deleteMany();
      await db.globalStoreRole.deleteMany({
        where: { id: { notIn: baseline.map((r) => r.id) } },
      });
      if (edges.length)
        await db.globalStoreRolePermission.createMany({ data: edges });
      await db.$disconnect();
    });
    async function location(parentId: string) {
      const id = createSelfxId();
      await db.store.create({
        data: { id, orgId: parentId, name: "Original location" },
      });
      return id;
    }
    async function permissions(systemCode: string, codes: string[]) {
      const role = await db.globalStoreRole.upsert({
        where: { systemCode },
        create: { id: createSelfxId(), name: systemCode, systemCode },
        update: {},
      });
      await db.globalStoreRolePermission.deleteMany({
        where: { roleId: role.id },
      });
      const rows = await db.permission.findMany({
        where: { code: { in: codes } },
      });
      if (rows.length)
        await db.globalStoreRolePermission.createMany({
          data: rows.map((p) => ({
            id: createSelfxId(),
            roleId: role.id,
            permissionId: p.id,
          })),
        });
    }
    async function staff(selected = false, ids = [locationId]) {
      const role = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId, systemCode: "staff" } },
      });
      await db.organizationMembership.update({
        where: { id: memberId },
        data: {
          role: "ORGANIZATION_STAFF",
          storeScopeMode: selected ? "SELECTED_STORES" : "ALL_STORES",
        },
      });
      await db.storeMembershipRole.updateMany({
        where: { membershipId: memberId },
        data: { roleId: role.id },
      });
      if (selected && ids.length)
        await db.membershipStoreScope.createMany({
          data: ids.map((storeId) => ({
            id: createSelfxId(),
            orgId,
            membershipId: memberId,
            storeId,
          })),
        });
    }
    const operations = ["list", "create", "view", "update", "close"] as const;
    type Operation = (typeof operations)[number];
    function invoke(
      operation: Operation,
      parentId = orgId,
      childId = locationId,
    ) {
      switch (operation) {
        case "list":
          return controller.list(request, parentId, {});
        case "create":
          return controller.create(request, parentId, { name: "New location" });
        case "view":
          return controller.get(request, parentId, childId);
        case "update":
          return controller.update(request, parentId, childId, {
            name: "Changed location",
          });
        case "close":
          return controller.update(request, parentId, childId, {
            status: "CLOSED",
          });
      }
    }
    it.each(operations)(
      "revokes %s access on the next request",
      async (operation) => {
        await invoke(operation);
        await permissions("store-admin", []);
        await expect(invoke(operation)).rejects.toMatchObject(denied);
      },
    );
    it.each(operations)(
      "honors a saved Staff grant for %s",
      async (operation) => {
        await staff();
        await permissions("staff", ["stores.view", "stores.update"]);
        await expect(invoke(operation)).resolves.toBeDefined();
      },
    );
    it.each(["create", "update", "close"] as const)(
      "requires update permission for %s",
      async (operation) => {
        await permissions("store-admin", ["stores.view"]);
        await expect(invoke(operation)).rejects.toMatchObject(denied);
        expect(
          (await db.store.findUniqueOrThrow({ where: { id: locationId } }))
            .name,
        ).toBe("Original location");
      },
    );
    it.each(operations)(
      "rejects another parent Store for %s",
      async (operation) => {
        await expect(
          invoke(operation, otherOrgId, foreignId),
        ).rejects.toMatchObject(denied);
      },
    );
    it.each(["view", "update", "close"] as const)(
      "rejects a foreign location id for %s",
      async (operation) => {
        await expect(invoke(operation, orgId, foreignId)).rejects.toMatchObject(
          { response: { error: { code: "STORE_NOT_FOUND" } } },
        );
      },
    );
    it.each(operations)(
      "requires a location-enabled plan for %s",
      async (operation) => {
        limit = 0;
        await expect(invoke(operation)).rejects.toMatchObject({
          response: { error: { code: "STORE_TEAM_LOCATIONS_PLAN_REQUIRED" } },
        });
      },
    );
    it("lists only selected locations and preserves pagination", async () => {
      await staff(true);
      const page = await controller.list(request, orgId, { pageSize: 1 });
      expect(page.data.map((s) => s.id)).toEqual([locationId]);
      expect(page.pagination.hasMore).toBe(false);
    });
    it("treats an empty selected scope as no location access", async () => {
      await staff(true, []);
      expect((await controller.list(request, orgId, {})).data).toEqual([]);
      await expect(invoke("view")).rejects.toMatchObject(scopeDenied);
    });
    it.each(["view", "update", "close"] as const)(
      "limits %s to assigned locations",
      async (operation) => {
        await staff(true);
        await permissions("staff", ["stores.view", "stores.update"]);
        await expect(invoke(operation)).resolves.toBeDefined();
        await expect(
          invoke(operation, orgId, excludedId),
        ).rejects.toMatchObject(scopeDenied);
      },
    );
    it("does not give a selected-location actor authority to create other locations", async () => {
      await staff(true);
      await permissions("staff", ["stores.update"]);
      await expect(invoke("create")).rejects.toMatchObject(scopeDenied);
    });
    it.each(operations)(
      "uses the selected impersonation role for %s",
      async (operation) => {
        await db.impersonationSession.create({
          data: {
            id: createSelfxId(),
            actorUserId: userId,
            actorUserSessionId: sessionId,
            targetStoreId: orgId,
            effectiveRoleCode: "staff",
            status: "ACTIVE",
            expiresAt: new Date(Date.now() + 3600000),
          },
        });
        await permissions("staff", []);
        await expect(invoke(operation)).rejects.toMatchObject(denied);
        await permissions("staff", ["stores.view", "stores.update"]);
        await expect(invoke(operation)).resolves.toBeDefined();
        await expect(
          invoke(operation, otherOrgId, foreignId),
        ).rejects.toMatchObject({
          response: { error: { code: "IMPERSONATION_STORE_MISMATCH" } },
        });
      },
    );
    it("does not grant location access from Platform authority alone", async () => {
      await db.organizationMembership.delete({ where: { id: memberId } });
      await db.platformRoleAssignment.create({
        data: { id: createSelfxId(), userId, role: "SELFX_SUPER_ADMIN" },
      });
      await expect(invoke("view")).rejects.toMatchObject(denied);
    });
    it("enforces the active-location allowance without blocking ordinary edits", async () => {
      limit = 2;
      await expect(invoke("create")).rejects.toMatchObject(limitReached);
      await expect(invoke("update")).resolves.toBeDefined();
      await invoke("close");
      await expect(invoke("create")).resolves.toBeDefined();
    });
    it("counts only active locations when admitting a creation", async () => {
      limit = 2;
      await db.store.update({
        where: { id: excludedId },
        data: { status: "SUSPENDED" },
      });
      await expect(invoke("create")).resolves.toBeDefined();
    });
    it("checks the allowance when reopening a location", async () => {
      limit = 1;
      await invoke("close");
      await expect(
        controller.update(request, orgId, locationId, { status: "ACTIVE" }),
      ).rejects.toMatchObject(limitReached);
      expect(
        (await db.store.findUniqueOrThrow({ where: { id: locationId } }))
          .status,
      ).toBe("CLOSED");
      await controller.update(request, orgId, excludedId, { status: "CLOSED" });
      await expect(
        controller.update(request, orgId, locationId, { status: "ACTIVE" }),
      ).resolves.toMatchObject({ status: "ACTIVE" });
    });
    it("serializes competing creations at the location limit", async () => {
      limit = 3;
      const results = await Promise.allSettled([
        invoke("create"),
        invoke("create"),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
      expect(await db.store.count({ where: { orgId, status: "ACTIVE" } })).toBe(
        3,
      );
    });
    it("shares the capacity lock between creation and reopening", async () => {
      limit = 2;
      await invoke("close");
      const results = await Promise.allSettled([
        invoke("create"),
        controller.update(request, orgId, locationId, { status: "ACTIVE" }),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
      expect(await db.store.count({ where: { orgId, status: "ACTIVE" } })).toBe(
        2,
      );
    });
    it("accepts an unlimited location allowance", async () => {
      limit = null;
      await expect(invoke("create")).resolves.toBeDefined();
    });
  },
);
