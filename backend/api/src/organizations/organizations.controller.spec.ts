import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";

import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { OrganizationsController } from "./organizations.controller.js";
import { TenantAuthorizationService } from "./tenant-authorization.service.js";
import { TenantManagementService } from "./tenant-management.service.js";

function harness() {
  const state = {
    permissions: ["stores.view", "stores.update"],
    membershipActive: true,
    userActive: true,
    storeActive: true,
    roleActive: true,
    legacyRole: "ORGANIZATION_OWNER",
    impersonating: false,
  };
  const store = {
    id: "store-a",
    name: "Original Store",
    slug: "store-a",
    timezone: "UTC",
    settings: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    get status() {
      return state.storeActive ? "ACTIVE" : "SUSPENDED";
    },
    get memberships() {
      return [
        {
          id: "membership-a",
          role: state.legacyRole,
          status: state.membershipActive ? "ACTIVE" : "SUSPENDED",
          storeScopeMode: "ALL_STORES",
        },
      ];
    },
  };
  const prisma = {
    user: {
      findUnique: vi.fn(async () => ({
        status: state.userActive ? "ACTIVE" : "SUSPENDED",
        deletedAt: null,
      })),
    },
    organization: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: { memberships?: { where: { userId: string } } };
        }) => {
          if (where.id === "store-b")
            return { ...store, id: "store-b", memberships: [] };
          if (where.id !== store.id) return null;
          return select?.memberships &&
            select.memberships.where.userId !== "merchant"
            ? { ...store, memberships: [] }
            : store;
        },
      ),
      update: vi.fn(async ({ data }: { data: { name?: string } }) => {
        Object.assign(store, data);
        return store;
      }),
    },
    organizationMembership: {
      findFirst: vi.fn(
        async ({ where }: { where: { orgId: string; userId: string } }) =>
          where.orgId === store.id &&
          where.userId === "merchant" &&
          state.membershipActive
            ? {
                id: "membership-a",
                role: state.legacyRole,
                roleAssignments: state.roleActive
                  ? [{ role: { systemCode: "staff", isActive: true } }]
                  : [],
              }
            : null,
      ),
    },
    globalStoreRole: {
      findMany: vi.fn(async () => [
        {
          systemCode: "staff",
          permissions: state.permissions.map((code) => ({
            permission: { code },
          })),
        },
      ]),
    },
    impersonationSession: {
      findFirst: vi.fn(
        async ({ where }: { where: { actorUserSessionId: string } }) =>
          state.impersonating && where.actorUserSessionId === "login-session"
            ? { targetStoreId: store.id, effectiveRoleCode: "staff" }
            : null,
      ),
    },
    platformRoleAssignment: {
      findFirst: vi.fn(async () => ({ role: "SELFX_SUPER_ADMIN" })),
    },
    auditLog: { create: vi.fn(async () => ({})) },
  };
  const rbac = new StoreRbacService(prisma as never);
  // Initialization is database plumbing; keep runtime permission checks real.
  vi.spyOn(rbac, "ensureStoreRbac").mockResolvedValue();
  const tenants = new TenantManagementService(
    prisma as never,
    new TenantAuthorizationService(prisma as never),
    rbac,
    {} as never,
  );
  let userId = "merchant";
  const controller = new OrganizationsController(
    {
      requireAccessUser: async () => ({
        id: userId,
        authSessionId: "login-session",
      }),
    } as never,
    tenants,
    rbac,
    {} as never,
  );
  return {
    state,
    store,
    prisma,
    actAsPlatformUser() {
      userId = "platform-user";
    },
    invoke(operation: "view" | "update", storeId = store.id) {
      const request = {
        headers: { authorization: "Bearer identity" },
      } as never;
      return operation === "view"
        ? controller.get(request, storeId)
        : controller.update(request, storeId, { name: "Changed Store" });
    },
  };
}

const denied = { response: { error: { code: "STORE_PERMISSION_DENIED" } } };

describe.each(["view", "update"] as const)(
  "Organization detail %s",
  (operation) => {
    it("applies saved permission revocation on the next request", async () => {
      const h = harness();
      await expect(h.invoke(operation)).resolves.toMatchObject({
        id: "store-a",
      });
      h.state.permissions = [];
      await expect(h.invoke(operation)).rejects.toMatchObject(denied);
      expect(h.prisma.organization.update).toHaveBeenCalledTimes(
        operation === "update" ? 1 : 0,
      );
    });

    it("honors a saved grant for a legacy Staff membership", async () => {
      const h = harness();
      h.state.legacyRole = "ORGANIZATION_STAFF";
      await expect(h.invoke(operation)).resolves.toMatchObject({
        id: "store-a",
      });
    });

    it("does not substitute view permission for update permission", async () => {
      const h = harness();
      h.state.permissions = ["stores.view"];
      if (operation === "view") {
        await expect(h.invoke(operation)).resolves.toMatchObject({
          id: "store-a",
        });
      } else {
        await expect(h.invoke(operation)).rejects.toMatchObject(denied);
        expect(h.store.name).toBe("Original Store");
        expect(h.prisma.auditLog.create).not.toHaveBeenCalled();
      }
    });

    it("denies another Store without changing its data", async () => {
      const h = harness();
      await expect(h.invoke(operation, "store-b")).rejects.toMatchObject(
        denied,
      );
      expect(h.prisma.organization.update).not.toHaveBeenCalled();
    });

    it("does not grant merchant access from Platform authority alone", async () => {
      const h = harness();
      h.actAsPlatformUser();
      await expect(h.invoke(operation)).rejects.toMatchObject(denied);
    });

    it.each([
      "membershipActive",
      "userActive",
      "storeActive",
      "roleActive",
    ] as const)("denies access when %s is false", async (key) => {
      const h = harness();
      h.state[key] = false;
      await expect(h.invoke(operation)).rejects.toMatchObject(denied);
      expect(h.prisma.organization.update).not.toHaveBeenCalled();
    });

    it("uses the login session's selected impersonation role", async () => {
      const h = harness();
      h.actAsPlatformUser();
      h.state.impersonating = true;
      await expect(h.invoke(operation)).resolves.toMatchObject({
        id: "store-a",
      });
      if (operation === "update") {
        expect(h.prisma.auditLog.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            actorUserId: "platform-user",
            organizationId: "store-a",
          }),
        });
      }
      h.state.permissions = [];
      await expect(h.invoke(operation)).rejects.toMatchObject(denied);
      await expect(h.invoke(operation, "store-b")).rejects.toMatchObject({
        response: { error: { code: "IMPERSONATION_STORE_MISMATCH" } },
      });
    });
  },
);
