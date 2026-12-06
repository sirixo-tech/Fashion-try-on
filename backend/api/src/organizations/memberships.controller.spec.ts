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
  vi,
} from "vitest";
import { createSelfxId } from "@selfx/database";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { STORE_PERMISSION_CODES } from "../rbac/store-permissions.js";
import { MembershipsController } from "./memberships.controller.js";
import { TenantAuthorizationService } from "./tenant-authorization.service.js";
import { TenantManagementService } from "./tenant-management.service.js";
import { PrismaAuthRepository } from "../auth/auth.repository.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { AdminStoresService } from "../stores/admin-stores.service.js";
import { OrganizationApplicationsService } from "./organization-applications.service.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import { PLATFORM_PERMISSIONS } from "../platform/platform-permissions.js";
import { StoreRbacController } from "../rbac/store-rbac.controller.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { UsersService } from "../platform/users.service.js";
import { UserDeletionService } from "../platform/user-deletion.service.js";

const url = process.env.USERS_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
) {
  throw new Error("Disposable localhost test database required.");
}

describe.skipIf(!url)("Membership routes use shared Store permissions", () => {
  const db = new PrismaClient({
    datasourceUrl: url ?? "postgresql://unused@localhost/unused_test",
  });
  const rbac = new StoreRbacService(db as never);
  const request = { headers: { authorization: "Bearer test" } } as never;
  const denied = { response: { error: { code: "STORE_PERMISSION_DENIED" } } };
  let storeId: string,
    otherStoreId: string,
    actorId: string,
    targetId: string,
    targetUserId: string;
  let actorMembershipId: string, loginSessionId: string;
  let planLimit: number | null = 1;
  let beforeSave: (() => Promise<void>) | undefined;
  let users: string[], stores: string[];
  let controller: MembershipsController;
  let tenants: TenantManagementService;
  let baseline: Awaited<ReturnType<typeof db.globalStoreRole.findMany>>;
  let baselineEdges: Awaited<
    ReturnType<typeof db.globalStoreRolePermission.findMany>
  >;
  let platformBaseline: Awaited<
    ReturnType<typeof db.platformAccessRole.findUnique>
  >;
  let platformBaselineEdges: Awaited<
    ReturnType<typeof db.platformAccessRolePermission.findMany>
  >;
  let customPlatformRoles: string[];

  beforeAll(async () => {
    await db.$connect();
    baseline = await db.globalStoreRole.findMany();
    baselineEdges = await db.globalStoreRolePermission.findMany();
    platformBaseline = await db.platformAccessRole.findUnique({
      where: { systemCode: "platform-admin" },
    });
    platformBaselineEdges = platformBaseline
      ? await db.platformAccessRolePermission.findMany({
          where: { roleId: platformBaseline.id },
        })
      : [];
  });
  beforeEach(async () => {
    users = [];
    stores = [];
    customPlatformRoles = [];
    planLimit = 1;
    beforeSave = undefined;
    actorId = await user();
    targetUserId = await user();
    storeId = await store();
    otherStoreId = await store();
    actorMembershipId = await member(
      actorId,
      storeId,
      "ORGANIZATION_OWNER",
      "store-admin",
    );
    targetId = await member(
      targetUserId,
      storeId,
      "ORGANIZATION_STAFF",
      "staff",
    );
    loginSessionId = createSelfxId();
    await db.userSession.create({
      data: {
        id: loginSessionId,
        userId: actorId,
        refreshTokenHash: createSelfxId(),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    await permissions("store-admin", Object.values(STORE_PERMISSION_CODES));
    await permissions("staff", ["stores.view"]);
    tenants = new TenantManagementService(
      db as never,
      new TenantAuthorizationService(db as never),
      rbac,
      {
        getStoreCreditSummary: teamCreditSummary,
      } as never,
    );
    controller = new MembershipsController(
      {
        requireAccessUser: async () => ({
          id: actorId,
          authSessionId: loginSessionId,
        }),
      } as never,
      tenants,
    );
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await db.auditLog.deleteMany({ where: { organizationId: { in: stores } } });
    await db.impersonationSession.deleteMany({
      where: { actorUserId: { in: users } },
    });
    await db.membershipStoreScope.deleteMany({
      where: { orgId: { in: stores } },
    });
    await db.organizationApplication.deleteMany({
      where: { organizationId: { in: stores } },
    });
    await db.organizationMembership.deleteMany({
      where: { orgId: { in: stores } },
    });
    await db.storeRole.deleteMany({ where: { orgId: { in: stores } } });
    await db.store.deleteMany({ where: { orgId: { in: stores } } });
    await db.organization.deleteMany({ where: { id: { in: stores } } });
    await db.platformRoleAssignment.deleteMany({
      where: { userId: { in: users } },
    });
    await db.platformUserAccessRole.deleteMany({
      where: { userId: { in: users } },
    });
    await db.platformAccessRole.deleteMany({
      where: { id: { in: customPlatformRoles } },
    });
    await db.userSession.deleteMany({ where: { userId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
  });
  afterAll(async () => {
    const adminRole = await db.platformAccessRole.findUnique({
      where: { systemCode: "platform-admin" },
    });
    if (adminRole)
      await db.platformAccessRolePermission.deleteMany({
        where: { roleId: adminRole.id },
      });
    if (platformBaseline) {
      await db.platformAccessRole.upsert({
        where: { systemCode: "platform-admin" },
        create: platformBaseline,
        update: platformBaseline,
      });
      if (platformBaselineEdges.length)
        await db.platformAccessRolePermission.createMany({
          data: platformBaselineEdges,
        });
    } else if (adminRole) {
      await db.platformAccessRole.delete({ where: { id: adminRole.id } });
    }
    await db.globalStoreRolePermission.deleteMany();
    await db.globalStoreRole.deleteMany({
      where: { id: { notIn: baseline.map((r) => r.id) } },
    });
    if (baselineEdges.length)
      await db.globalStoreRolePermission.createMany({ data: baselineEdges });
    await db.$disconnect();
  });

  async function user() {
    const id = createSelfxId();
    users.push(id);
    await db.user.create({
      data: {
        id,
        email: `${id}@membership-rbac.test`,
        passwordHash: "test-only",
      },
    });
    return id;
  }
  async function teamCreditSummary() {
    const action = beforeSave;
    beforeSave = undefined;
    await action?.();
    return {
      subscription: { pricingPlan: { storeLocationLimit: planLimit } },
    };
  }
  async function store() {
    const id = createSelfxId();
    stores.push(id);
    await db.organization.create({
      data: { id, name: "Membership RBAC test", slug: id, status: "ACTIVE" },
    });
    await rbac.ensureStoreRbac(id);
    return id;
  }
  async function member(
    userId: string,
    orgId: string,
    role: "ORGANIZATION_OWNER" | "ORGANIZATION_STAFF",
    systemCode: string,
  ) {
    const canonical = await db.storeRole.findUniqueOrThrow({
      where: { orgId_systemCode: { orgId, systemCode } },
    });
    const id = createSelfxId();
    await db.organizationMembership.create({
      data: {
        id,
        userId,
        orgId,
        role,
        status: "ACTIVE",
        storeScopeMode: "ALL_STORES",
        roleAssignments: {
          create: { id: createSelfxId(), roleId: canonical.id },
        },
      },
    });
    return id;
  }
  async function permissions(systemCode: string, codes: string[]) {
    const role = await db.globalStoreRole.upsert({
      where: { systemCode },
      create: { id: createSelfxId(), systemCode, name: systemCode },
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
  async function asStaff() {
    const role = await db.storeRole.findUniqueOrThrow({
      where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
    });
    await db.organizationMembership.update({
      where: { id: actorMembershipId },
      data: { role: "ORGANIZATION_STAFF" },
    });
    await db.storeMembershipRole.updateMany({
      where: { membershipId: actorMembershipId },
      data: { roleId: role.id },
    });
  }
  async function platformPermissions(codes: string[], active = true) {
    await new PlatformAuthorizationService(
      db as never,
    ).ensurePlatformPermissionCatalog();
    const role = await db.platformAccessRole.upsert({
      where: { systemCode: "platform-admin" },
      create: {
        id: createSelfxId(),
        systemCode: "platform-admin",
        name: "Admin",
        isActive: active,
        isSystem: true,
      },
      update: { isActive: active },
    });
    await db.platformAccessRolePermission.deleteMany({
      where: { roleId: role.id },
    });
    const rows = await db.permission.findMany({
      where: { code: { in: codes } },
    });
    if (rows.length)
      await db.platformAccessRolePermission.createMany({
        data: rows.map((permission) => ({
          id: createSelfxId(),
          roleId: role.id,
          permissionId: permission.id,
        })),
      });
    return role;
  }
  async function platformActor(
    role: "SELFX_ADMIN" | "SELFX_SUPER_ADMIN" = "SELFX_ADMIN",
    retainMembership = false,
  ) {
    if (!retainMembership)
      await db.organizationMembership.delete({
        where: { id: actorMembershipId },
      });
    await db.platformRoleAssignment.create({
      data: { id: createSelfxId(), userId: actorId, role, status: "ACTIVE" },
    });
    return storeUserRoute();
  }
  function storeUserRoute(
    actingUserId = actorId,
    actingSessionId = loginSessionId,
  ) {
    return new StoreRbacController(
      {
        requireAccessUser: async () => ({
          id: actingUserId,
          authSessionId: actingSessionId,
        }),
      } as never,
      new PlatformAuthorizationService(db as never),
      rbac,
      new StoreImpersonationService(db as never),
      {
        getStoreCreditSummary: teamCreditSummary,
      } as never,
    );
  }
  const operations = [
    "list",
    "create",
    "update",
    "suspend",
    "reactivate",
  ] as const;

  const mutationOperations = [
    "add",
    "roles",
    "status",
    "create",
    "update",
    "suspend",
    "reactivate",
  ] as const;
  type MutationOperation = (typeof mutationOperations)[number];
  async function mutate(operation: MutationOperation) {
    const route = storeUserRoute();
    if (operation === "add") {
      const invitee = await db.user.findUniqueOrThrow({
        where: { id: await user() },
      });
      return route.addUser(request, storeId, { email: invitee.email });
    }
    if (operation === "roles") {
      const role = await db.storeRole.findUniqueOrThrow({
        where: {
          orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
        },
      });
      return route.replaceUserRoles(request, storeId, targetId, {
        roleIds: [role.id],
      });
    }
    if (operation === "status")
      return route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      });
    if (operation === "update")
      return controller.update(request, storeId, targetId, {
        role: "ORGANIZATION_STAFF",
      });
    return invoke(operation);
  }
  async function expectNoMembershipWrite(
    operation: MutationOperation,
    error = denied,
  ) {
    const before = await db.organizationMembership.findUniqueOrThrow({
      where: { id: targetId },
      include: { roleAssignments: true, storeScopes: true },
    });
    const membershipCount = await db.organizationMembership.count({
      where: { orgId: storeId },
    });
    await expect(mutate(operation)).rejects.toMatchObject(error);
    expect(
      await db.organizationMembership.findUniqueOrThrow({
        where: { id: targetId },
        include: { roleAssignments: true, storeScopes: true },
      }),
    ).toEqual(before);
    expect(
      await db.organizationMembership.count({ where: { orgId: storeId } }),
    ).toBe(membershipCount);
    expect(
      await db.auditLog.count({ where: { organizationId: storeId } }),
    ).toBe(0);
  }
  it.each(mutationOperations)(
    "rejects %s when shared permissions are revoked after the initial check",
    async (operation) => {
      await asStaff();
      await permissions("staff", [
        "users.invite",
        "users.update",
        "users.deactivate",
        "roles.assign",
      ]);
      if (operation === "reactivate")
        await db.organizationMembership.update({
          where: { id: targetId },
          data: { status: "SUSPENDED" },
        });
      beforeSave = () => permissions("staff", []);
      await expectNoMembershipWrite(operation);
    },
  );
  it.each(["add", "roles", "status"] as const)(
    "rejects %s when the actor's role assignment is removed after the initial check",
    async (operation) => {
      beforeSave = async () => {
        await db.storeMembershipRole.deleteMany({
          where: { membershipId: actorMembershipId },
        });
      };
      await expectNoMembershipWrite(operation);
    },
  );
  it("rechecks compatibility membership access after the final plan lookup", async () => {
    beforeSave = async () => {
      beforeSave = () => permissions("store-admin", []);
    };
    await expectNoMembershipWrite("update");
  });
  it.each(["add", "roles", "status"] as const)(
    "rejects %s when Platform authority is revoked after the initial check",
    async (operation) => {
      await platformActor();
      await platformPermissions([PLATFORM_PERMISSIONS.storeUsersManage]);
      beforeSave = () => platformPermissions([]).then(() => undefined);
      await expectNoMembershipWrite(operation);
    },
  );
  it.each(["add", "roles", "status"] as const)(
    "rejects %s when the login session is revoked before saving",
    async (operation) => {
      beforeSave = async () => {
        await db.userSession.update({
          where: { id: loginSessionId },
          data: { revokedAt: new Date() },
        });
      };
      await expectNoMembershipWrite(operation);
    },
  );
  it.each(["same-store", "different-store"] as const)(
    "rechecks a newly started %s impersonation before saving roles",
    async (scope) => {
      await platformActor("SELFX_SUPER_ADMIN");
      beforeSave = async () => {
        await db.impersonationSession.create({
          data: {
            id: createSelfxId(),
            actorUserId: actorId,
            actorUserSessionId: loginSessionId,
            targetStoreId: scope === "same-store" ? storeId : otherStoreId,
            effectiveRoleCode: "staff",
            status: "ACTIVE",
            expiresAt: new Date(Date.now() + 3600000),
          },
        });
      };
      await expectNoMembershipWrite(
        "roles",
        scope === "same-store"
          ? denied
          : { response: { error: { code: "IMPERSONATION_STORE_MISMATCH" } } },
      );
    },
  );

  it("shows a demoted historic owner as Staff and excludes them from Admin searches", async () => {
    await db.organizationMembership.update({
      where: { id: targetId },
      data: { role: "ORGANIZATION_OWNER" },
    });
    const accounts = new UsersService(db as never, {} as never, rbac);
    const profile = await accounts.get(targetUserId);
    expect(
      profile.memberships.find((m) => m.membershipId === targetId)
        ?.isStoreAdmin,
    ).toBe(false);
    const admins = await accounts.list({
      page: 1,
      pageSize: 25,
      storeId,
      role: "store-admin",
    });
    expect(admins.data.map((admin) => admin.id)).toEqual([actorId]);
  });
  it("does not grant payment management to Staff from a historic owner label", async () => {
    await db.organizationMembership.update({
      where: { id: targetId },
      data: { role: "ORGANIZATION_OWNER" },
    });
    await permissions("staff", ["integrations.manage"]);
    const access = await rbac.effectivePermissions(
      targetUserId,
      storeId,
      false,
    );
    expect(access.permissions).toContain("integrations.manage");
    expect(access.paymentAccess).toEqual({ view: true, manage: false });
    await expect(
      rbac.requireStorePaymentPermission(targetUserId, storeId, true),
    ).rejects.toMatchObject(denied);
  });
  it.each([
    "role-suspend",
    "role-demote",
    "legacy-suspend",
    "legacy-demote",
  ] as const)(
    "does not count a demoted historic owner as a replacement Admin during %s",
    async (operation) => {
      await db.organizationMembership.update({
        where: { id: targetId },
        data: { role: "ORGANIZATION_OWNER" },
      });
      const staffRole = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
      });
      const result =
        operation === "role-suspend"
          ? rbac.updateUserStatus(actorId, storeId, actorMembershipId, {
              status: "SUSPENDED",
            })
          : operation === "role-demote"
            ? rbac.replaceUserRoles(actorId, storeId, actorMembershipId, {
                roleIds: [staffRole.id],
              })
            : operation === "legacy-suspend"
              ? controller.suspend(request, storeId, actorMembershipId)
              : controller.update(request, storeId, actorMembershipId, {
                  role: "ORGANIZATION_STAFF",
                });
      await expect(result).rejects.toMatchObject({
        response: {
          error: {
            code: operation.startsWith("role-")
              ? "STORE_SYSTEM_ROLE_PROTECTED"
              : "LAST_ORGANIZATION_OWNER",
          },
        },
      });
    },
  );
  it("allows the last Admin to retain the same canonical Admin role", async () => {
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    await expect(
      rbac.replaceUserRoles(actorId, storeId, actorMembershipId, {
        roleIds: [adminRole.id],
      }),
    ).resolves.toMatchObject({
      roles: [expect.objectContaining({ systemCode: "store-admin" })],
    });
  });
  it("recognizes retained Admin access in the compatibility membership editor", async () => {
    await db.organizationMembership.update({
      where: { id: actorMembershipId },
      data: { role: "ORGANIZATION_ADMIN" },
    });
    await expect(
      controller.update(request, storeId, actorMembershipId, {
        role: "ORGANIZATION_ADMIN",
      }),
    ).resolves.toMatchObject({ role: "ORGANIZATION_ADMIN" });
  });
  it("serializes competing demotions and keeps one genuinely assigned Admin", async () => {
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    const staffRole = await db.storeRole.findUniqueOrThrow({
      where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
    });
    await rbac.replaceUserRoles(actorId, storeId, targetId, {
      roleIds: [adminRole.id],
    });
    const secondSession = createSelfxId();
    await db.userSession.create({
      data: {
        id: secondSession,
        userId: targetUserId,
        refreshTokenHash: createSelfxId(),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    const results = await Promise.allSettled([
      storeUserRoute().replaceUserRoles(request, storeId, actorMembershipId, {
        roleIds: [staffRole.id],
      }),
      storeUserRoute(targetUserId, secondSession).replaceUserRoles(
        request,
        storeId,
        targetId,
        { roleIds: [staffRole.id] },
      ),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    expect(
      await db.organizationMembership.count({
        where: {
          orgId: storeId,
          status: "ACTIVE",
          roleAssignments: {
            some: { role: { systemCode: "store-admin", isActive: true } },
          },
        },
      }),
    ).toBe(1);
  });
  it.each(["disable", "delete"] as const)(
    "protects the last real Admin from account %s when a demoted owner remains",
    async (operation) => {
      const adminRole = await db.storeRole.findUniqueOrThrow({
        where: {
          orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
        },
      });
      const staffRole = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
      });
      await rbac.replaceUserRoles(actorId, storeId, targetId, {
        roleIds: [adminRole.id],
      });
      await rbac.replaceUserRoles(actorId, storeId, actorMembershipId, {
        roleIds: [staffRole.id],
      });
      await platformActor("SELFX_SUPER_ADMIN", true);
      const accounts = new UsersService(db as never, {} as never, rbac);
      const profile = await accounts.get(targetUserId);
      const result =
        operation === "disable"
          ? accounts.update(actorId, targetUserId, {
              version: profile.version,
              displayName: "Admin",
              email: profile.email,
              status: "SUSPENDED",
              memberships: [],
            })
          : new UserDeletionService(db as never, rbac).deleteAccount(
              actorId,
              targetUserId,
              { version: profile.version, confirmEmail: profile.email },
            );
      await expect(result).rejects.toMatchObject({
        response: {
          error: {
            code:
              operation === "disable"
                ? "STORE_FINAL_OWNER_PROTECTED"
                : "STORE_FINAL_ADMIN_PROTECTED",
          },
        },
      });
      expect(
        (await db.user.findUniqueOrThrow({ where: { id: targetUserId } }))
          .status,
      ).toBe("ACTIVE");
    },
  );
  it("preserves owner protection in the generic membership editor after demotion", async () => {
    await db.organizationMembership.update({
      where: { id: targetId },
      data: { role: "ORGANIZATION_OWNER" },
    });
    await platformActor("SELFX_SUPER_ADMIN", true);
    const accounts = new UsersService(db as never, {} as never, rbac);
    const profile = await accounts.get(targetUserId);
    const membership = await db.organizationMembership.findUniqueOrThrow({
      where: { id: targetId },
    });
    const staffRole = await db.storeRole.findUniqueOrThrow({
      where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
    });
    await expect(
      accounts.update(actorId, targetUserId, {
        version: profile.version,
        displayName: "Owner",
        email: profile.email,
        status: "ACTIVE",
        memberships: [
          {
            storeId,
            membershipId: targetId,
            updatedAt: membership.updatedAt.toISOString(),
            status: "SUSPENDED",
            roleIds: [staffRole.id],
          },
        ],
      }),
    ).rejects.toMatchObject({
      response: { error: { code: "STORE_OWNER_PROTECTED" } },
    });
  });
  it("preserves the owner safeguard in Store staff deletion after demotion", async () => {
    await db.organizationMembership.update({
      where: { id: targetId },
      data: { role: "ORGANIZATION_OWNER" },
    });
    const membership = await db.organizationMembership.findUniqueOrThrow({
      where: { id: targetId },
      include: { user: true },
    });
    await expect(
      new UserDeletionService(db as never, rbac).deleteStoreMember(
        actorId,
        storeId,
        targetId,
        {
          updatedAt: membership.updatedAt.toISOString(),
          confirmEmail: membership.user.email,
        },
        loginSessionId,
      ),
    ).rejects.toMatchObject({
      response: { error: { code: "STORE_ADMIN_PROTECTED" } },
    });
  });
  it.each(["first-owner", "additional-admin"] as const)(
    "does not transfer a demoted owner's ownership through %s assignment",
    async (operation) => {
      await db.organizationMembership.update({
        where: { id: targetId },
        data: { role: "ORGANIZATION_OWNER" },
      });
      await platformActor("SELFX_SUPER_ADMIN");
      const candidate = await user();
      const accounts = new UsersService(db as never, {} as never, rbac);
      const profile = await accounts.get(candidate);
      const input = {
        version: profile.version,
        storeId,
        confirmStoreName: "Membership RBAC test",
      };
      if (operation === "first-owner") {
        await expect(
          accounts.assignFirstOwner(actorId, candidate, input),
        ).rejects.toMatchObject({
          response: { error: { code: "STORE_ALREADY_HAS_OWNER" } },
        });
      } else {
        const result = await accounts.assignStoreAdmin(
          actorId,
          candidate,
          input,
        );
        expect(
          result.memberships.find(
            (membership) => membership.storeId === storeId,
          )?.membershipRole,
        ).toBe("ORGANIZATION_ADMIN");
      }
      expect(
        (
          await db.organizationMembership.findUniqueOrThrow({
            where: { id: targetId },
          })
        ).role,
      ).toBe("ORGANIZATION_OWNER");
    },
  );

  it.each(["omitted", "empty", "staff", "duplicate-staff"] as const)(
    "allows invite-only users to add default Staff with %s roles",
    async (selection) => {
      await asStaff();
      await permissions("staff", ["users.invite"]);
      const staffRole = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
      });
      const invitee = await db.user.findUniqueOrThrow({
        where: { id: await user() },
      });
      const selected =
        selection === "omitted"
          ? {}
          : {
              roleIds:
                selection === "empty"
                  ? []
                  : selection === "duplicate-staff"
                    ? [staffRole.id, staffRole.id]
                    : [staffRole.id],
            };
      const added = await storeUserRoute().addUser(request, storeId, {
        email: invitee.email,
        ...selected,
      });
      expect(added.roles.map((role) => role.systemCode)).toEqual(["staff"]);
      expect(
        await db.storeMembershipRole.count({
          where: { membershipId: added.membershipId },
        }),
      ).toBe(1);
    },
  );
  it.each(["admin", "mixed", "duplicate-admin"] as const)(
    "denies an invite-only user's %s assignment without creating a membership",
    async (selection) => {
      await asStaff();
      await permissions("staff", ["users.invite"]);
      const adminRole = await db.storeRole.findUniqueOrThrow({
        where: {
          orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
        },
      });
      const staffRole = await db.storeRole.findUniqueOrThrow({
        where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
      });
      const invitee = await db.user.findUniqueOrThrow({
        where: { id: await user() },
      });
      const roleIds =
        selection === "mixed"
          ? [staffRole.id, adminRole.id]
          : selection === "duplicate-admin"
            ? [adminRole.id, adminRole.id]
            : [adminRole.id];
      await expect(
        storeUserRoute().addUser(request, storeId, {
          email: invitee.email,
          roleIds,
        }),
      ).rejects.toMatchObject(denied);
      expect(
        await db.organizationMembership.count({
          where: { orgId: storeId, userId: invitee.id },
        }),
      ).toBe(0);
    },
  );
  it("still requires invite permission when the actor can assign roles", async () => {
    await asStaff();
    await permissions("staff", ["roles.assign"]);
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    await expect(
      storeUserRoute().addUser(request, storeId, {
        email: invitee.email,
        roleIds: [adminRole.id],
      }),
    ).rejects.toMatchObject(denied);
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, userId: invitee.id },
      }),
    ).toBe(0);
  });
  it("allows users with both invite and role-assignment authority to add an Admin", async () => {
    await asStaff();
    await permissions("staff", ["users.invite", "roles.assign"]);
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    const added = await storeUserRoute().addUser(request, storeId, {
      email: invitee.email,
      roleIds: [adminRole.id],
    });
    expect(added.roles.map((role) => role.systemCode)).toEqual(["store-admin"]);
  });
  it("applies role-assignment revocation to the next add-user request", async () => {
    await asStaff();
    await permissions("staff", ["users.invite", "roles.assign"]);
    const route = storeUserRoute();
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    const first = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    await expect(
      route.addUser(request, storeId, {
        email: first.email,
        roleIds: [adminRole.id],
      }),
    ).resolves.toBeDefined();
    await permissions("staff", ["users.invite"]);
    const second = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    await expect(
      route.addUser(request, storeId, {
        email: second.email,
        roleIds: [adminRole.id],
      }),
    ).rejects.toMatchObject(denied);
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, userId: second.id },
      }),
    ).toBe(0);
  });
  it("preserves explicit Platform user-manager authority for assigning a new Admin", async () => {
    const route = await platformActor();
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersManage]);
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    const added = await route.addUser(request, storeId, {
      email: invitee.email,
      roleIds: [adminRole.id],
    });
    expect(added.roles.map((role) => role.systemCode)).toEqual(["store-admin"]);
  });
  it("still rejects another Store's role IDs for an authorized role assigner", async () => {
    await asStaff();
    await permissions("staff", ["users.invite", "roles.assign"]);
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const foreignRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: otherStoreId, systemCode: "store-admin" },
      },
    });
    await expect(
      storeUserRoute().addUser(request, storeId, {
        email: invitee.email,
        roleIds: [foreignRole.id],
      }),
    ).rejects.toMatchObject({
      response: { error: { code: "STORE_ROLE_TENANT_MISMATCH" } },
    });
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, userId: invitee.id },
      }),
    ).toBe(0);
  });
  it("does not let a Platform Admin label bypass a Store invite-only restriction", async () => {
    const route = await platformActor("SELFX_ADMIN", true);
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersView]);
    await asStaff();
    await permissions("staff", ["users.invite"]);
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    await expect(
      route.addUser(request, storeId, {
        email: invitee.email,
        roleIds: [adminRole.id],
      }),
    ).rejects.toMatchObject(denied);
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, userId: invitee.id },
      }),
    ).toBe(0);
  });
  it("uses the selected impersonation role when checking a new Admin assignment", async () => {
    const route = await platformActor("SELFX_SUPER_ADMIN");
    await permissions("staff", ["users.invite"]);
    await db.impersonationSession.create({
      data: {
        id: createSelfxId(),
        actorUserId: actorId,
        actorUserSessionId: loginSessionId,
        targetStoreId: storeId,
        effectiveRoleCode: "staff",
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    const invitee = await db.user.findUniqueOrThrow({
      where: { id: await user() },
    });
    const adminRole = await db.storeRole.findUniqueOrThrow({
      where: {
        orgId_systemCode: { orgId: storeId, systemCode: "store-admin" },
      },
    });
    await expect(
      route.addUser(request, storeId, {
        email: invitee.email,
        roleIds: [adminRole.id],
      }),
    ).rejects.toMatchObject(denied);
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, userId: invitee.id },
      }),
    ).toBe(0);
    const added = await route.addUser(request, storeId, {
      email: invitee.email,
    });
    expect(added.roles.map((role) => role.systemCode)).toEqual(["staff"]);
  });

  it("does not grant ordinary Platform Admins a Store permission bypass", async () => {
    await platformActor();
    await platformPermissions([]);
    const access = await rbac.effectivePermissions(
      actorId,
      storeId,
      true,
      loginSessionId,
    );
    expect(access.platformBypass).toBe(false);
    expect(access.permissions).toEqual([]);
    await expect(
      rbac.requireStorePermission(
        actorId,
        storeId,
        "users.deactivate",
        loginSessionId,
      ),
    ).rejects.toMatchObject(denied);
  });
  it("honors read-only Platform permissions without granting user management", async () => {
    const route = await platformActor();
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersView]);
    await expect(route.listUsers(request, storeId, {})).resolves.toMatchObject({
      data: expect.any(Array),
    });
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).rejects.toMatchObject(denied);
    expect(
      (
        await db.organizationMembership.findUniqueOrThrow({
          where: { id: targetId },
        })
      ).status,
    ).toBe("ACTIVE");
  });
  it("applies a removed Platform management permission on the next request", async () => {
    const route = await platformActor();
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersManage]);
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).resolves.toMatchObject({ status: "SUSPENDED" });
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersView]);
    await expect(
      route.updateUserStatus(request, storeId, targetId, { status: "ACTIVE" }),
    ).rejects.toMatchObject(denied);
    expect(
      (
        await db.organizationMembership.findUniqueOrThrow({
          where: { id: targetId },
        })
      ).status,
    ).toBe("SUSPENDED");
  });
  it("denies an inactive Platform Admin role without falling back to the Admin label", async () => {
    const route = await platformActor();
    await platformPermissions([PLATFORM_PERMISSIONS.storeUsersView], false);
    await expect(route.listUsers(request, storeId, {})).rejects.toMatchObject(
      denied,
    );
  });
  it("denies ordinary Admin authority when its saved role definition is missing", async () => {
    const route = await platformActor();
    const role = await platformPermissions([]);
    await db.platformAccessRole.delete({ where: { id: role.id } });
    const authority = new PlatformAuthorizationService(db as never);
    await expect(
      authority.hasPermission(
        actorId,
        PLATFORM_PERMISSIONS.storeUsersManage,
        loginSessionId,
      ),
    ).resolves.toBe(false);
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).rejects.toMatchObject(denied);
  });
  it("preserves separately authorized Store membership access", async () => {
    const route = await platformActor("SELFX_ADMIN", true);
    await platformPermissions([]);
    const access = await rbac.effectivePermissions(
      actorId,
      storeId,
      true,
      loginSessionId,
    );
    expect(access.platformBypass).toBe(false);
    expect(access.membershipId).toBe(actorMembershipId);
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).resolves.toMatchObject({ status: "SUSPENDED" });
  });
  it("allows custom Platform roles through their explicit saved permissions", async () => {
    await db.organizationMembership.delete({
      where: { id: actorMembershipId },
    });
    await platformPermissions([]);
    const permission = await db.permission.findUniqueOrThrow({
      where: { code: PLATFORM_PERMISSIONS.storeUsersView },
    });
    const role = await db.platformAccessRole.create({
      data: {
        id: createSelfxId(),
        name: createSelfxId(),
        isActive: true,
        permissions: {
          create: { id: createSelfxId(), permissionId: permission.id },
        },
      },
    });
    customPlatformRoles.push(role.id);
    await db.platformUserAccessRole.create({
      data: {
        id: createSelfxId(),
        userId: actorId,
        roleId: role.id,
        status: "ACTIVE",
      },
    });
    const route = new StoreRbacController(
      {
        requireAccessUser: async () => ({
          id: actorId,
          authSessionId: loginSessionId,
        }),
      } as never,
      new PlatformAuthorizationService(db as never),
      rbac,
      new StoreImpersonationService(db as never),
      {
        getStoreCreditSummary: async () => ({
          subscription: { pricingPlan: { storeLocationLimit: 1 } },
        }),
      } as never,
    );
    await expect(route.listUsers(request, storeId, {})).resolves.toBeDefined();
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).rejects.toMatchObject(denied);
  });
  it("retains protected Superadmin authority without granting membership-only resource access", async () => {
    const route = await platformActor("SELFX_SUPER_ADMIN");
    await platformPermissions([]);
    expect(
      (await rbac.effectivePermissions(actorId, storeId, true, loginSessionId))
        .platformBypass,
    ).toBe(true);
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).resolves.toMatchObject({ status: "SUSPENDED" });
    for (const permission of ["products.manage", "kiosks.view"] as const) {
      await expect(
        rbac.requireStorePermission(
          actorId,
          storeId,
          permission,
          loginSessionId,
        ),
      ).rejects.toMatchObject(denied);
    }
  });
  it("restricts a Superadmin's impersonation session to the selected Store role", async () => {
    const route = await platformActor("SELFX_SUPER_ADMIN");
    await platformPermissions([]);
    await db.impersonationSession.create({
      data: {
        id: createSelfxId(),
        actorUserId: actorId,
        actorUserSessionId: loginSessionId,
        targetStoreId: storeId,
        effectiveRoleCode: "staff",
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    expect(
      (await rbac.effectivePermissions(actorId, storeId, true, loginSessionId))
        .platformBypass,
    ).toBe(false);
    await expect(
      route.updateUserStatus(request, storeId, targetId, {
        status: "SUSPENDED",
      }),
    ).rejects.toMatchObject(denied);
    await expect(
      route.listUsers(request, otherStoreId, {}),
    ).rejects.toMatchObject({
      response: { error: { code: "IMPERSONATION_STORE_MISMATCH" } },
    });
  });
  type Operation = (typeof operations)[number];
  async function invoke(
    operation: Operation,
    orgId = storeId,
    membershipId = targetId,
  ) {
    switch (operation) {
      case "list":
        return controller.list(request, orgId, {});
      case "create":
        return controller.create(request, orgId, {
          userId: await user(),
          role: "ORGANIZATION_STAFF",
          storeScopeMode: "ALL_STORES",
        });
      case "update":
        return controller.update(request, orgId, membershipId, {
          storeScopeMode: "ALL_STORES",
        });
      case "suspend":
        return controller.suspend(request, orgId, membershipId);
      case "reactivate":
        return controller.reactivate(request, orgId, membershipId);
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

  it.each(["ORGANIZATION_OWNER", "ORGANIZATION_STAFF"] as const)(
    "keeps removed roles absent for a historic %s across reads and a fresh login session",
    async (legacyRole) => {
      await db.organizationMembership.update({
        where: { id: targetId },
        data: { role: legacyRole },
      });
      await rbac.replaceUserRoles(actorId, storeId, targetId, { roleIds: [] });
      expect(
        await db.storeMembershipRole.count({
          where: { membershipId: targetId },
        }),
      ).toBe(0);
      const freshSession = createSelfxId();
      await db.userSession.create({
        data: {
          id: freshSession,
          userId: targetUserId,
          refreshTokenHash: createSelfxId(),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      for (const resolver of [rbac, new StoreRbacService(db as never)]) {
        await resolver.ensureStoreRbac(storeId);
        await resolver.listUsers(storeId, {});
        await resolver.listRoles(storeId, {});
        for (let attempt = 0; attempt < 2; attempt++) {
          expect(
            (
              await resolver.effectivePermissions(
                targetUserId,
                storeId,
                false,
                freshSession,
              )
            ).permissions,
          ).toEqual([]);
          await expect(
            resolver.requireStoreResourcePermission(
              targetUserId,
              storeId,
              "stores.view",
              freshSession,
            ),
          ).rejects.toMatchObject(denied);
        }
      }
      expect(
        await db.storeMembershipRole.count({
          where: { membershipId: targetId },
        }),
      ).toBe(0);
    },
  );
  it("does not infer access from a legacy owner label on a role-less membership", async () => {
    const bareUser = await user();
    const bareMembership = await db.organizationMembership.create({
      data: {
        id: createSelfxId(),
        userId: bareUser,
        orgId: storeId,
        role: "ORGANIZATION_OWNER",
        status: "ACTIVE",
        storeScopeMode: "ALL_STORES",
      },
    });
    expect(
      (await rbac.effectivePermissions(bareUser, storeId, false)).permissions,
    ).toEqual([]);
    expect(
      await db.storeMembershipRole.count({
        where: { membershipId: bareMembership.id },
      }),
    ).toBe(0);
  });
  it("allows an authorized explicit role assignment after access was removed", async () => {
    await rbac.replaceUserRoles(actorId, storeId, targetId, { roleIds: [] });
    expect(
      (await rbac.effectivePermissions(targetUserId, storeId, false))
        .permissions,
    ).toEqual([]);
    const staffRole = await db.storeRole.findUniqueOrThrow({
      where: { orgId_systemCode: { orgId: storeId, systemCode: "staff" } },
    });
    await rbac.replaceUserRoles(actorId, storeId, targetId, {
      roleIds: [staffRole.id],
    });
    await expect(
      rbac.requireStoreResourcePermission(targetUserId, storeId, "stores.view"),
    ).resolves.toBeUndefined();
    expect(
      await db.storeMembershipRole.count({ where: { membershipId: targetId } }),
    ).toBe(1);
  });
  it("assigns the signup owner's role before any permission read", async () => {
    vi.spyOn(
      EntitlementsService.prototype,
      "ensureTrialCredits",
    ).mockResolvedValue();
    const created = await new PrismaAuthRepository(
      db as never,
    ).createSelfServeSignup({
      email: `${createSelfxId()}@signup-role.test`,
      displayName: "Signup owner",
      passwordHash: "test-only",
    });
    users.push(created!.id);
    const membership = await db.organizationMembership.findFirstOrThrow({
      where: { userId: created!.id },
      include: { roleAssignments: { include: { role: true } } },
    });
    stores.push(membership.orgId);
    expect(membership.roleAssignments.map((a) => a.role.systemCode)).toEqual([
      "store-admin",
    ]);
    await expect(
      rbac.requireStoreResourcePermission(
        created!.id,
        membership.orgId,
        "stores.view",
      ),
    ).resolves.toBeUndefined();
  });
  it("assigns the administrator-onboarded owner's role explicitly", async () => {
    const service = new AdminStoresService(
      db as never,
      {} as never,
      rbac,
      {} as never,
      undefined,
      {
        activatePlanForStore: async () => ({
          availableCredits: 0,
          subscription: null,
        }),
      } as never,
      { hashPassword: async () => "test-only" } as never,
    );
    const created = await service.onboardStore(
      {
        name: "New owner Store",
        slug: createSelfxId(),
        ownerName: "Owner",
        ownerEmail: `${createSelfxId()}@onboard-role.test`,
        ownerPassword: "test-only",
        pricingPlanId: createSelfxId(),
      },
      actorId,
    );
    stores.push(created.id);
    const membership = await db.organizationMembership.findFirstOrThrow({
      where: { orgId: created.id },
      include: { roleAssignments: { include: { role: true } } },
    });
    users.push(membership.userId);
    expect(membership.roleAssignments.map((a) => a.role.systemCode)).toEqual([
      "store-admin",
    ]);
  });
  it("initializes a review applicant's role without activating their Store or membership", async () => {
    const applicantId = await user();
    const service = new OrganizationApplicationsService(
      db as never,
      {} as never,
      { ensureTrialCredits: async () => {} } as never,
    );
    const application = await service.createDraft(applicantId, {
      organizationName: "Review applicant",
      slug: createSelfxId(),
    });
    stores.push(application.organization.id);
    const membership = await db.organizationMembership.findFirstOrThrow({
      where: { orgId: application.organization.id, userId: applicantId },
      include: { roleAssignments: { include: { role: true } } },
    });
    expect(application.organization.status).toBe("PENDING_ACTIVATION");
    expect(membership.status).toBe("PENDING_ACTIVATION");
    expect(membership.roleAssignments.map((a) => a.role.systemCode)).toEqual([
      "store-admin",
    ]);
    await expect(
      rbac.requireStoreResourcePermission(
        applicantId,
        membership.orgId,
        "stores.view",
      ),
    ).rejects.toMatchObject(denied);
  });
  it.each([
    ["list", ["users.view"]],
    ["create", ["users.invite", "roles.assign"]],
    ["update", ["users.update"]],
    ["suspend", ["users.deactivate"]],
    ["reactivate", ["users.deactivate"]],
  ] as const)(
    "uses the intended permission for %s",
    async (operation, codes) => {
      await permissions("store-admin", [...codes]);
      await expect(invoke(operation)).resolves.toBeDefined();
    },
  );
  it.each(operations)("honors saved Staff grants for %s", async (operation) => {
    await asStaff();
    await permissions("staff", [
      "users.view",
      "users.invite",
      "users.update",
      "users.deactivate",
      "roles.assign",
    ]);
    await expect(invoke(operation)).resolves.toBeDefined();
  });
  it.each(operations)("rejects another Store for %s", async (operation) => {
    await expect(invoke(operation, otherStoreId)).rejects.toMatchObject(denied);
  });
  it.each(operations)("applies the team plan gate to %s", async (operation) => {
    planLimit = 0;
    await expect(invoke(operation)).rejects.toMatchObject({
      response: { error: { code: "STORE_TEAM_LOCATIONS_PLAN_REQUIRED" } },
    });
  });
  it.each(["update", "suspend", "reactivate"] as const)(
    "rejects a foreign membership id for %s",
    async (operation) => {
      const foreign = await member(
        await user(),
        otherStoreId,
        "ORGANIZATION_STAFF",
        "staff",
      );
      await expect(invoke(operation, storeId, foreign)).rejects.toMatchObject({
        response: { error: { code: "MEMBERSHIP_NOT_FOUND" } },
      });
    },
  );
  it("requires role-assignment permission when adding a user", async () => {
    await permissions("store-admin", ["users.invite"]);
    await expect(invoke("create")).rejects.toMatchObject(denied);
  });
  it("requires role-assignment permission when editing a role", async () => {
    await permissions("store-admin", ["users.update"]);
    await expect(
      controller.update(request, storeId, targetId, {
        role: "ORGANIZATION_ADMIN",
      }),
    ).rejects.toMatchObject(denied);
    expect(
      (
        await db.storeMembershipRole.findFirstOrThrow({
          where: { membershipId: targetId },
          include: { role: true },
        })
      ).role.systemCode,
    ).toBe("staff");
  });
  it("creates the canonical role assignment in the same operation", async () => {
    const created = await controller.create(request, storeId, {
      userId: await user(),
      role: "ORGANIZATION_ADMIN",
      storeScopeMode: "ALL_STORES",
    });
    const assignment = await db.storeMembershipRole.findFirstOrThrow({
      where: { membershipId: created.id },
      include: { role: true },
    });
    expect(assignment.role.systemCode).toBe("store-admin");
  });
  it("updates canonical assignments and immediately removes old access", async () => {
    await controller.update(request, storeId, targetId, {
      role: "ORGANIZATION_ADMIN",
      storeScopeMode: "ALL_STORES",
    });
    expect(
      (await rbac.effectivePermissions(targetUserId, storeId, false))
        .permissions,
    ).toContain("users.invite");
    await controller.update(request, storeId, targetId, {
      role: "ORGANIZATION_STAFF",
    });
    expect(
      (await rbac.effectivePermissions(targetUserId, storeId, false))
        .permissions,
    ).not.toContain("users.invite");
  });
  it.each(["suspend", "demote"] as const)(
    "protects the final active Admin from %s",
    async (operation) => {
      const result =
        operation === "suspend"
          ? controller.suspend(request, storeId, actorMembershipId)
          : controller.update(request, storeId, actorMembershipId, {
              role: "ORGANIZATION_STAFF",
            });
      await expect(result).rejects.toMatchObject({
        response: { error: { code: "LAST_ORGANIZATION_OWNER" } },
      });
    },
  );
  it("serializes competing Admin suspensions and retains one active Admin", async () => {
    const otherActor = await user();
    const otherMembership = await member(
      otherActor,
      storeId,
      "ORGANIZATION_OWNER",
      "store-admin",
    );
    const results = await Promise.allSettled([
      tenants.suspendMembership(
        actorId,
        storeId,
        actorMembershipId,
        loginSessionId,
      ),
      tenants.suspendMembership(otherActor, storeId, otherMembership),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(
      await db.organizationMembership.count({
        where: { orgId: storeId, role: "ORGANIZATION_OWNER", status: "ACTIVE" },
      }),
    ).toBe(1);
  });
  it("does not count a suspended account as a replacement Admin", async () => {
    const otherActor = await user();
    await member(otherActor, storeId, "ORGANIZATION_OWNER", "store-admin");
    await db.user.update({
      where: { id: otherActor },
      data: { status: "SUSPENDED" },
    });
    await expect(
      controller.suspend(request, storeId, actorMembershipId),
    ).rejects.toMatchObject({
      response: { error: { code: "LAST_ORGANIZATION_OWNER" } },
    });
  });
  it.each(["create", "update", "suspend", "reactivate"] as const)(
    "preserves owner restrictions for %s while impersonating",
    async (operation) => {
      await db.impersonationSession.create({
        data: {
          id: createSelfxId(),
          actorUserId: actorId,
          actorUserSessionId: loginSessionId,
          targetStoreId: storeId,
          effectiveRoleCode: "store-admin",
          status: "ACTIVE",
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      const result =
        operation === "create"
          ? controller.create(request, storeId, {
              userId: await user(),
              role: "ORGANIZATION_OWNER",
              storeScopeMode: "ALL_STORES",
            })
          : invoke(operation, storeId, actorMembershipId);
      // Scope-only updates are administrative owner mutations too.
      await expect(result).rejects.toMatchObject({
        response: {
          error: {
            code:
              operation === "create"
                ? "OWNER_ROLE_ASSIGNMENT_FORBIDDEN"
                : "OWNER_MUTATION_FORBIDDEN",
          },
        },
      });
    },
  );
  it("keeps an empty selected-location scope limited to the actor's membership", async () => {
    await asStaff();
    await permissions("staff", ["users.view"]);
    await db.organizationMembership.update({
      where: { id: actorMembershipId },
      data: { storeScopeMode: "SELECTED_STORES" },
    });
    const result = await controller.list(request, storeId, {});
    expect(result.data.map((m) => m.id)).toEqual([actorMembershipId]);
  });
  it.each(["create", "update", "suspend", "reactivate"] as const)(
    "prevents a selected-location actor from expanding or altering all-location access through %s",
    async (operation) => {
      await asStaff();
      await permissions("staff", [
        "users.view",
        "users.invite",
        "users.update",
        "users.deactivate",
        "roles.assign",
      ]);
      await db.organizationMembership.update({
        where: { id: actorMembershipId },
        data: { storeScopeMode: "SELECTED_STORES" },
      });
      await expect(invoke(operation)).rejects.toMatchObject({
        response: { error: { code: "STORE_ACCESS_DENIED" } },
      });
    },
  );
  it("allows selected-location assignments only within the actor's own scope", async () => {
    await asStaff();
    await permissions("staff", ["users.invite", "roles.assign"]);
    const local = await db.store.create({
      data: { id: createSelfxId(), orgId: storeId, name: "Allowed location" },
    });
    const excluded = await db.store.create({
      data: { id: createSelfxId(), orgId: storeId, name: "Other location" },
    });
    await db.organizationMembership.update({
      where: { id: actorMembershipId },
      data: { storeScopeMode: "SELECTED_STORES" },
    });
    await db.membershipStoreScope.create({
      data: {
        id: createSelfxId(),
        orgId: storeId,
        membershipId: actorMembershipId,
        storeId: local.id,
      },
    });
    const input = {
      userId: await user(),
      role: "STORE_STAFF" as const,
      storeScopeMode: "SELECTED_STORES" as const,
      storeIds: [excluded.id],
    };
    await expect(
      controller.create(request, storeId, input),
    ).rejects.toMatchObject({
      response: { error: { code: "STORE_ACCESS_DENIED" } },
    });
    await expect(
      controller.create(request, storeId, { ...input, storeIds: [local.id] }),
    ).resolves.toMatchObject({ storeIds: [local.id] });
  });
  it("accepts a plan with unlimited locations", async () => {
    planLimit = null;
    await expect(invoke("list")).resolves.toBeDefined();
  });
  it("preserves owner-assignment restrictions despite Staff permission grants", async () => {
    await asStaff();
    await permissions("staff", ["users.invite", "roles.assign"]);
    await expect(
      controller.create(request, storeId, {
        userId: await user(),
        role: "ORGANIZATION_OWNER",
        storeScopeMode: "ALL_STORES",
      }),
    ).rejects.toMatchObject({
      response: { error: { code: "OWNER_ROLE_ASSIGNMENT_FORBIDDEN" } },
    });
  });
  it.each(operations)(
    "uses the selected impersonation role and Store for %s",
    async (operation) => {
      await db.impersonationSession.create({
        data: {
          id: createSelfxId(),
          actorUserId: actorId,
          actorUserSessionId: loginSessionId,
          targetStoreId: storeId,
          effectiveRoleCode: "staff",
          status: "ACTIVE",
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      await expect(invoke(operation)).rejects.toMatchObject(denied);
      await permissions("staff", [
        "users.view",
        "users.invite",
        "users.update",
        "users.deactivate",
        "roles.assign",
      ]);
      await expect(invoke(operation)).resolves.toBeDefined();
      await expect(invoke(operation, otherStoreId)).rejects.toMatchObject({
        response: { error: { code: "IMPERSONATION_STORE_MISMATCH" } },
      });
    },
  );
});
