import { HttpStatus, Injectable } from "@nestjs/common";
import {
  MembershipStatus,
  MembershipStoreScopeMode,
  ImpersonationSessionStatus,
  OrganizationMembershipRole,
  OrganizationStatus,
  Prisma,
  StoreStatus,
  type MembershipStoreScope,
  type Organization,
  type OrganizationMembership,
  type Store,
  type User,
} from "@prisma/client";

import { createSelfxId } from "@selfx/database";

import { ApiErrorException } from "../common/api-error.exception.js";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../common/pagination.dto.js";
import { PrismaService } from "../database/prisma.service.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { adminMembershipWhere, isStoreAdmin } from "../rbac/role-policy.js";
import {
  LEGACY_ROLE_DEFAULTS,
  STORE_RBAC_ERROR_CODES,
  StoreRbacService,
} from "../rbac/store-rbac.service.js";
import {
  STORE_PERMISSION_CODES,
  type StorePermissionCode,
} from "../rbac/store-permissions.js";
import {
  hasOwnershipAuthority,
  isStoreScopeModeAllowedForRole,
} from "./merchant-permissions.js";
import { MAX_MEMBERSHIP_STORE_IDS } from "./organization-constraints.js";
import {
  ORGANIZATION_AUDIT_ACTIONS,
  ORGANIZATION_ERROR_CODES,
} from "./organization-error-codes.js";
import {
  type CreateMembershipDto,
  type CreateStoreDto,
  type UpdateMembershipDto,
  type UpdateOrganizationDto,
  type UpdateStoreDto,
} from "./dto/tenant-commands.dto.js";
import {
  type MembershipListResponseDto,
  type MembershipResponseDto,
  type MembershipUserResponseDto,
  type CurrentTenantStoreResponseDto,
  type StoreListResponseDto,
  type StoreResponseDto,
  type TenantOrganizationListResponseDto,
  type TenantOrganizationResponseDto,
} from "./dto/tenant-response.dto.js";
import {
  TenantAuthorizationService,
  throwAccessDenied,
} from "./tenant-authorization.service.js";

type MembershipWithRelations = OrganizationMembership & {
  roleAssignments: Array<{
    role: { systemCode: string | null; isActive: boolean };
  }>;
  storeScopes: MembershipStoreScope[];
  user: Pick<User, "id" | "email" | "displayName">;
};

type MembershipActor = Pick<
  OrganizationMembership,
  "id" | "role" | "status" | "storeScopeMode"
> | null;

type ImpersonationSessionWithTargetStore =
  Prisma.ImpersonationSessionGetPayload<{
    include: { targetStore: true };
  }>;

@Injectable()
export class TenantManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: TenantAuthorizationService,
    private readonly rbac: StoreRbacService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async listOrganizations(
    userId: string,
    query: { cursor?: string; pageSize?: number },
  ): Promise<TenantOrganizationListResponseDto> {
    const pageSize = normalizePageSize(query.pageSize);
    const records = await this.prisma.organization.findMany({
      where: {
        status: OrganizationStatus.ACTIVE,
        memberships: {
          some: { userId, status: MembershipStatus.ACTIVE },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    return paginate(records, pageSize, mapOrganization);
  }

  async getCurrentStore(
    userId: string,
    authSessionId?: string | null,
  ): Promise<
    Pick<
      CurrentTenantStoreResponseDto,
      "store" | "hasMultipleStores" | "impersonation"
    >
  > {
    const impersonation = authSessionId
      ? await this.currentImpersonationSession(userId, authSessionId)
      : null;
    if (impersonation) {
      return {
        store: mapOrganization(impersonation.targetStore),
        hasMultipleStores: false,
        impersonation: mapCurrentStoreImpersonation(impersonation),
      };
    }

    const records = await this.prisma.organization.findMany({
      where: {
        status: OrganizationStatus.ACTIVE,
        memberships: {
          some: { userId, status: MembershipStatus.ACTIVE },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 2,
    });

    return {
      store: records[0] ? mapOrganization(records[0]) : null,
      hasMultipleStores: records.length > 1,
      impersonation: null,
    };
  }

  private async currentImpersonationSession(
    userId: string,
    authSessionId: string,
  ) {
    const now = new Date();
    await this.prisma.impersonationSession.updateMany({
      where: {
        actorUserId: userId,
        status: ImpersonationSessionStatus.ACTIVE,
        endedAt: null,
        OR: [
          { expiresAt: { lte: now } },
          { actorUserSessionId: null },
          { actorUserSession: { is: { revokedAt: { not: null } } } },
          { actorUserSession: { is: { expiresAt: { lte: now } } } },
        ],
      },
      data: {
        status: ImpersonationSessionStatus.EXPIRED,
      },
    });

    return this.prisma.impersonationSession.findFirst({
      where: {
        actorUserId: userId,
        actorUserSessionId: authSessionId,
        status: ImpersonationSessionStatus.ACTIVE,
        endedAt: null,
        expiresAt: { gt: now },
        targetStore: {
          status: { not: OrganizationStatus.ARCHIVED },
        },
      },
      include: {
        targetStore: true,
      },
      orderBy: { startedAt: "desc" },
    });
  }

  async getOrganization(
    userId: string,
    organizationId: string,
    authSessionId?: string | null,
  ): Promise<TenantOrganizationResponseDto> {
    await this.rbac.requireStoreResourcePermission(
      userId,
      organizationId,
      STORE_PERMISSION_CODES.storesView,
      authSessionId,
    );
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!organization) {
      throwAccessDenied();
    }
    return mapOrganization(organization);
  }

  async updateOrganization(
    userId: string,
    organizationId: string,
    input: UpdateOrganizationDto,
    authSessionId?: string | null,
  ): Promise<TenantOrganizationResponseDto> {
    await this.rbac.requireStoreResourcePermission(
      userId,
      organizationId,
      STORE_PERMISSION_CODES.storesUpdate,
      authSessionId,
    );

    const organization = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.settings !== undefined
          ? { settings: safeJson(input.settings) }
          : {}),
      },
    });

    await createAudit(this.prisma, {
      action: ORGANIZATION_AUDIT_ACTIONS.organizationUpdated,
      actorUserId: userId,
      organizationId,
      resourceType: "organization",
      resourceId: organizationId,
      metadata: safeJson({
        changed_fields: Object.keys(input),
      }),
    });

    return mapOrganization(organization);
  }

  async listStores(
    userId: string,
    organizationId: string,
    query: { cursor?: string; pageSize?: number },
    authSessionId?: string | null,
  ): Promise<StoreListResponseDto> {
    const { actor } = await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.storesView],
      authSessionId,
    );
    const pageSize = normalizePageSize(query.pageSize);
    const authorizedStoreIds = actor
      ? await this.authorization.authorizedStoreIdsForMembership(
          organizationId,
          actor.id,
          actor.storeScopeMode,
        )
      : null;

    const records = await this.prisma.store.findMany({
      where: {
        orgId: organizationId,
        ...(authorizedStoreIds ? { id: { in: authorizedStoreIds } } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    return paginate(records, pageSize, mapStore);
  }

  async createStore(
    userId: string,
    organizationId: string,
    input: CreateStoreDto,
    authSessionId?: string | null,
  ): Promise<StoreResponseDto> {
    const { actor, locationLimit } = await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.storesUpdate],
      authSessionId,
    );
    await this.assertMembershipScope(
      actor,
      organizationId,
      MembershipStoreScopeMode.ALL_STORES,
      [],
    );

    const store = await this.prisma.$transaction(async (tx) => {
      await lockOrganizationMutation(tx, organizationId);
      await this.assertLocationCapacity(tx, organizationId, locationLimit);
      const created = await tx.store.create({
        data: {
          id: createSelfxId(),
          orgId: organizationId,
          name: input.name,
          code: input.code,
          timezone: input.timezone ?? "UTC",
          addressJson: safeJson(input.addressJson),
          settings: safeJson(input.settings),
        },
      });

      await createAudit(tx, {
        action: ORGANIZATION_AUDIT_ACTIONS.storeCreated,
        actorUserId: userId,
        organizationId,
        storeId: created.id,
        resourceType: "store",
        resourceId: created.id,
      });
      return created;
    });

    return mapStore(store);
  }

  async getStore(
    userId: string,
    organizationId: string,
    storeId: string,
    authSessionId?: string | null,
  ): Promise<StoreResponseDto> {
    const { actor } = await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.storesView],
      authSessionId,
    );
    const store = await findStoreOrThrow(this.prisma, organizationId, storeId);
    await this.assertMembershipScope(
      actor,
      organizationId,
      MembershipStoreScopeMode.SELECTED_STORES,
      [storeId],
    );
    return mapStore(store);
  }

  async updateStore(
    userId: string,
    organizationId: string,
    storeId: string,
    input: UpdateStoreDto,
    authSessionId?: string | null,
  ): Promise<StoreResponseDto> {
    const { actor, locationLimit } = await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.storesUpdate],
      authSessionId,
    );

    const store = await this.prisma.$transaction(async (tx) => {
      await lockOrganizationMutation(tx, organizationId);
      const current = await findStoreOrThrow(tx, organizationId, storeId);
      await this.assertMembershipScope(
        actor,
        organizationId,
        MembershipStoreScopeMode.SELECTED_STORES,
        [storeId],
      );
      if (
        current.status !== StoreStatus.ACTIVE &&
        input.status === StoreStatus.ACTIVE
      ) {
        await this.assertLocationCapacity(tx, organizationId, locationLimit);
      }
      const updated = await tx.store.update({
        where: { orgId_id: { orgId: organizationId, id: storeId } },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
          ...(input.addressJson !== undefined
            ? { addressJson: safeJson(input.addressJson) }
            : {}),
          ...(input.settings !== undefined
            ? { settings: safeJson(input.settings) }
            : {}),
        },
      });

      await createAudit(tx, {
        action:
          input.status === StoreStatus.CLOSED
            ? ORGANIZATION_AUDIT_ACTIONS.storeArchived
            : ORGANIZATION_AUDIT_ACTIONS.storeUpdated,
        actorUserId: userId,
        organizationId,
        storeId,
        resourceType: "store",
        resourceId: storeId,
        metadata: safeJson({
          changed_fields: Object.keys(input),
        }),
      });
      return updated;
    });

    return mapStore(store);
  }

  async listMemberships(
    userId: string,
    organizationId: string,
    query: { cursor?: string; pageSize?: number },
    authSessionId?: string | null,
  ): Promise<MembershipListResponseDto> {
    const { actor } = await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.usersView],
      authSessionId,
    );
    const pageSize = normalizePageSize(query.pageSize);
    const visibilityWhere = await this.membershipVisibilityWhere(
      organizationId,
      actor,
    );

    const records = await this.prisma.organizationMembership.findMany({
      where: {
        orgId: organizationId,
        ...visibilityWhere,
      },
      include: membershipInclude(),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    return paginate(records, pageSize, mapMembership);
  }

  async createMembership(
    userId: string,
    organizationId: string,
    input: CreateMembershipDto,
    authSessionId?: string | null,
  ): Promise<MembershipResponseDto> {
    await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.usersInvite, STORE_PERMISSION_CODES.rolesAssign],
      authSessionId,
    );
    const existingUser = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true },
    });
    if (!existingUser) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        ORGANIZATION_ERROR_CODES.membershipNotFound,
        "User was not found.",
      );
    }

    const membership = await this.prisma
      .$transaction(async (tx) => {
        await lockOrganizationMutation(tx, organizationId);
        const { actor } = await this.authorizeTeamAccess(
          userId,
          organizationId,
          [
            STORE_PERMISSION_CODES.usersInvite,
            STORE_PERMISSION_CODES.rolesAssign,
          ],
          authSessionId,
          tx,
        );
        assertCanAssignRole(actor, input.role);
        assertRoleStoreScopeCompatible(input.role, input.storeScopeMode);
        await this.assertMembershipScope(
          actor,
          organizationId,
          input.storeScopeMode,
          input.storeIds ?? [],
          tx,
        );
        await assertScopeStoresBelongToOrganization(
          tx,
          organizationId,
          input.storeScopeMode,
          input.storeIds ?? [],
        );
        const membershipId = createSelfxId();
        await tx.organizationMembership.create({
          data: {
            id: membershipId,
            orgId: organizationId,
            userId: input.userId,
            role: input.role,
            status: MembershipStatus.ACTIVE,
            storeScopeMode: input.storeScopeMode,
            joinedAt: new Date(),
          },
          include: membershipInclude(),
        });

        await replaceStoreScopes(
          tx,
          organizationId,
          membershipId,
          input.storeScopeMode,
          input.storeIds ?? [],
        );

        await this.assignMembershipRole(
          tx,
          userId,
          organizationId,
          membershipId,
          input.role,
        );

        await createAudit(tx, {
          action: ORGANIZATION_AUDIT_ACTIONS.membershipCreated,
          actorUserId: userId,
          organizationId,
          resourceType: "organization_membership",
          resourceId: membershipId,
          metadata: safeJson({
            user_id: input.userId,
            role: input.role,
            store_scope_mode: input.storeScopeMode,
            store_ids: input.storeIds ?? [],
          }),
        });

        return tx.organizationMembership.findUniqueOrThrow({
          where: { id: membershipId },
          include: membershipInclude(),
        });
      })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          throw new ApiErrorException(
            HttpStatus.CONFLICT,
            ORGANIZATION_ERROR_CODES.membershipAlreadyExists,
            "Membership already exists.",
          );
        }
        throw error;
      });

    return mapMembership(membership);
  }

  async updateMembership(
    userId: string,
    organizationId: string,
    membershipId: string,
    input: UpdateMembershipDto,
    authSessionId?: string | null,
  ): Promise<MembershipResponseDto> {
    await this.authorizeTeamAccess(
      userId,
      organizationId,
      [
        STORE_PERMISSION_CODES.usersUpdate,
        ...(input.role !== undefined
          ? [STORE_PERMISSION_CODES.rolesAssign]
          : []),
      ],
      authSessionId,
    );

    const membership = await this.prisma.$transaction(async (tx) => {
      await lockOrganizationMutation(tx, organizationId);
      const { actor } = await this.authorizeTeamAccess(
        userId,
        organizationId,
        [
          STORE_PERMISSION_CODES.usersUpdate,
          ...(input.role !== undefined
            ? [STORE_PERMISSION_CODES.rolesAssign]
            : []),
        ],
        authSessionId,
        tx,
      );
      const target = await findMembershipOrThrow(
        tx,
        organizationId,
        membershipId,
      );
      const nextRole = input.role ?? target.role;
      const nextScopeMode = input.storeScopeMode ?? target.storeScopeMode;
      const nextStoreIds =
        input.storeIds ?? target.storeScopes.map((s) => s.storeId);

      assertCanMutateOwner(actor, target, input.role);
      await this.assertMembershipScope(
        actor,
        organizationId,
        target.storeScopeMode,
        target.storeScopes.map((scope) => scope.storeId),
        tx,
      );
      await this.assertMembershipScope(
        actor,
        organizationId,
        nextScopeMode,
        nextStoreIds,
        tx,
      );
      if (input.role !== undefined) {
        assertCanAssignRole(actor, input.role);
        if (
          isStoreAdmin(target) &&
          LEGACY_ROLE_DEFAULTS[input.role] !== "store-admin"
        ) {
          await assertNotFinalActiveOwner(tx, organizationId, target.id);
        }
      }

      assertRoleStoreScopeCompatible(nextRole, nextScopeMode);
      await assertScopeStoresBelongToOrganization(
        tx,
        organizationId,
        nextScopeMode,
        nextStoreIds,
      );

      const updated = await tx.organizationMembership.update({
        where: { id: membershipId },
        data: {
          ...(input.role !== undefined ? { role: nextRole } : {}),
          storeScopeMode: nextScopeMode,
        },
        include: membershipInclude(),
      });

      if (input.role !== undefined) {
        await this.assignMembershipRole(
          tx,
          userId,
          organizationId,
          membershipId,
          input.role,
        );
      }

      if (input.storeScopeMode !== undefined || input.storeIds !== undefined) {
        await replaceStoreScopes(
          tx,
          organizationId,
          membershipId,
          nextScopeMode,
          nextStoreIds,
        );
      }

      if (input.role !== undefined && input.role !== target.role) {
        await createAudit(tx, {
          action: ORGANIZATION_AUDIT_ACTIONS.membershipRoleChanged,
          actorUserId: userId,
          organizationId,
          resourceType: "organization_membership",
          resourceId: membershipId,
          metadata: safeJson({ from: target.role, to: input.role }),
        });
      }

      if (input.storeScopeMode !== undefined || input.storeIds !== undefined) {
        await createAudit(tx, {
          action: ORGANIZATION_AUDIT_ACTIONS.membershipScopeChanged,
          actorUserId: userId,
          organizationId,
          resourceType: "organization_membership",
          resourceId: membershipId,
          metadata: safeJson({
            store_scope_mode: nextScopeMode,
            store_ids: nextStoreIds,
          }),
        });
      }

      return tx.organizationMembership.findUniqueOrThrow({
        where: { id: updated.id },
        include: membershipInclude(),
      });
    });

    return mapMembership(membership);
  }

  async suspendMembership(
    userId: string,
    organizationId: string,
    membershipId: string,
    authSessionId?: string | null,
  ): Promise<MembershipResponseDto> {
    await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.usersDeactivate],
      authSessionId,
    );
    const membership = await this.prisma.$transaction(async (tx) => {
      await lockOrganizationMutation(tx, organizationId);
      const { actor } = await this.authorizeTeamAccess(
        userId,
        organizationId,
        [STORE_PERMISSION_CODES.usersDeactivate],
        authSessionId,
        tx,
      );
      const target = await findMembershipOrThrow(
        tx,
        organizationId,
        membershipId,
      );
      assertCanMutateOwner(actor, target);
      await this.assertMembershipScope(
        actor,
        organizationId,
        target.storeScopeMode,
        target.storeScopes.map((scope) => scope.storeId),
        tx,
      );
      if (isStoreAdmin(target) && target.status === MembershipStatus.ACTIVE) {
        await assertNotFinalActiveOwner(tx, organizationId, target.id);
      }

      await tx.organizationMembership.update({
        where: { id: membershipId },
        data: { status: MembershipStatus.SUSPENDED, suspendedAt: new Date() },
      });
      await createAudit(tx, {
        action: ORGANIZATION_AUDIT_ACTIONS.membershipSuspended,
        actorUserId: userId,
        organizationId,
        resourceType: "organization_membership",
        resourceId: membershipId,
      });
      return tx.organizationMembership.findUniqueOrThrow({
        where: { id: membershipId },
        include: membershipInclude(),
      });
    });

    return mapMembership(membership);
  }

  async reactivateMembership(
    userId: string,
    organizationId: string,
    membershipId: string,
    authSessionId?: string | null,
  ): Promise<MembershipResponseDto> {
    await this.authorizeTeamAccess(
      userId,
      organizationId,
      [STORE_PERMISSION_CODES.usersDeactivate],
      authSessionId,
    );
    const membership = await this.prisma.$transaction(async (tx) => {
      await lockOrganizationMutation(tx, organizationId);
      const { actor } = await this.authorizeTeamAccess(
        userId,
        organizationId,
        [STORE_PERMISSION_CODES.usersDeactivate],
        authSessionId,
        tx,
      );
      const target = await findMembershipOrThrow(
        tx,
        organizationId,
        membershipId,
      );
      assertCanMutateOwner(actor, target);
      await this.assertMembershipScope(
        actor,
        organizationId,
        target.storeScopeMode,
        target.storeScopes.map((scope) => scope.storeId),
        tx,
      );
      await tx.organizationMembership.update({
        where: { id: membershipId },
        data: {
          status: MembershipStatus.ACTIVE,
          suspendedAt: null,
          joinedAt: target.joinedAt ?? new Date(),
        },
      });
      await createAudit(tx, {
        action: ORGANIZATION_AUDIT_ACTIONS.membershipReactivated,
        actorUserId: userId,
        organizationId,
        resourceType: "organization_membership",
        resourceId: membershipId,
      });
      return tx.organizationMembership.findUniqueOrThrow({
        where: { id: membershipId },
        include: membershipInclude(),
      });
    });

    return mapMembership(membership);
  }

  private async authorizeTeamAccess(
    userId: string,
    organizationId: string,
    permissionCodes: StorePermissionCode[],
    authSessionId?: string | null,
    tx?: Prisma.TransactionClient,
  ): Promise<{ actor: MembershipActor; locationLimit: number | null }> {
    // Finish the plan lookup before the transaction's final authorization check.
    const transactionSummary = tx
      ? await this.entitlements.getStoreCreditSummary(organizationId)
      : null;
    const access = tx
      ? await this.rbac.requireStoreUserMutation(
          tx,
          userId,
          organizationId,
          permissionCodes,
          authSessionId,
          false,
        )
      : await this.rbac.effectivePermissions(
          userId,
          organizationId,
          false,
          authSessionId,
        );
    if (permissionCodes.some((code) => !access.permissions.includes(code))) {
      throw new ApiErrorException(
        HttpStatus.FORBIDDEN,
        STORE_RBAC_ERROR_CODES.permissionDenied,
        "Store permission denied.",
      );
    }
    const summary =
      transactionSummary ??
      (await this.entitlements.getStoreCreditSummary(organizationId));
    const plan = summary.subscription?.pricingPlan;
    if (
      !plan ||
      (plan.storeLocationLimit !== null && plan.storeLocationLimit <= 0)
    ) {
      throw new ApiErrorException(
        HttpStatus.PAYMENT_REQUIRED,
        "STORE_TEAM_LOCATIONS_PLAN_REQUIRED",
        "Team and location management is not included in this Store's current SelfX plan.",
      );
    }
    // An impersonation role grants no authority over protected owner memberships.
    if (!access.membershipId)
      return { actor: null, locationLimit: plan.storeLocationLimit };
    const membership = await (
      tx ?? this.prisma
    ).organizationMembership.findFirst({
      where: {
        id: access.membershipId,
        orgId: organizationId,
        userId,
        status: MembershipStatus.ACTIVE,
        deletedAt: null,
      },
      select: { id: true, role: true, status: true, storeScopeMode: true },
    });
    if (!membership) throwAccessDenied();
    return { actor: membership, locationLimit: plan.storeLocationLimit };
  }

  private async assertLocationCapacity(
    tx: Prisma.TransactionClient,
    organizationId: string,
    limit: number | null,
  ): Promise<void> {
    if (limit === null) return;
    const activeLocations = await tx.store.count({
      where: { orgId: organizationId, status: StoreStatus.ACTIVE },
    });
    if (activeLocations >= limit) {
      throw new ApiErrorException(
        HttpStatus.PAYMENT_REQUIRED,
        ORGANIZATION_ERROR_CODES.locationLimitReached,
        "This Store has reached its plan's active location limit.",
      );
    }
  }

  private async assertMembershipScope(
    actor: MembershipActor,
    organizationId: string,
    scopeMode: MembershipStoreScopeMode,
    storeIds: string[],
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    if (!actor || actor.storeScopeMode === MembershipStoreScopeMode.ALL_STORES)
      return;
    const allowed = await this.authorization.authorizedStoreIdsForMembership(
      organizationId,
      actor.id,
      actor.storeScopeMode,
      tx,
    );
    if (
      scopeMode === MembershipStoreScopeMode.ALL_STORES ||
      storeIds.some((id) => !allowed?.includes(id))
    ) {
      throw new ApiErrorException(
        HttpStatus.FORBIDDEN,
        ORGANIZATION_ERROR_CODES.storeAccessDenied,
        "Store access denied.",
      );
    }
  }

  private async assignMembershipRole(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    organizationId: string,
    membershipId: string,
    role: OrganizationMembershipRole,
  ): Promise<void> {
    const canonical = await tx.storeRole.findFirst({
      where: {
        orgId: organizationId,
        systemCode: LEGACY_ROLE_DEFAULTS[role],
        isActive: true,
      },
      select: { id: true },
    });
    if (!canonical) {
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        STORE_RBAC_ERROR_CODES.roleNotFound,
        "Store role was not found.",
      );
    }
    await tx.storeMembershipRole.deleteMany({
      where: { orgId: organizationId, membershipId },
    });
    await tx.storeMembershipRole.create({
      data: {
        id: createSelfxId(),
        orgId: organizationId,
        membershipId,
        roleId: canonical.id,
        assignedByUserId: actorUserId,
      },
    });
  }

  private async membershipVisibilityWhere(
    organizationId: string,
    actor: MembershipActor,
  ): Promise<Prisma.OrganizationMembershipWhereInput> {
    if (!actor) return {};
    if (
      actor.role === OrganizationMembershipRole.ORGANIZATION_OWNER ||
      actor.role === OrganizationMembershipRole.ORGANIZATION_ADMIN
    ) {
      return {};
    }

    const authorizedStoreIds =
      await this.authorization.authorizedStoreIdsForMembership(
        organizationId,
        actor.id,
        actor.storeScopeMode,
      );

    if (authorizedStoreIds === null) {
      return {};
    }
    if (authorizedStoreIds.length === 0) {
      return { id: actor.id };
    }

    return {
      OR: [
        { id: actor.id },
        { storeScopeMode: MembershipStoreScopeMode.ALL_STORES },
        {
          storeScopes: {
            some: { storeId: { in: authorizedStoreIds } },
          },
        },
      ],
    };
  }
}

function membershipInclude() {
  return {
    roleAssignments: {
      select: { role: { select: { systemCode: true, isActive: true } } },
    },
    user: { select: { id: true, email: true, displayName: true } },
    storeScopes: { orderBy: { createdAt: "asc" } },
  } satisfies Prisma.OrganizationMembershipInclude;
}

async function findStoreOrThrow(
  prisma: Prisma.TransactionClient | PrismaService,
  organizationId: string,
  storeId: string,
): Promise<Store> {
  const store = await prisma.store.findFirst({
    where: { id: storeId, orgId: organizationId },
  });
  if (!store) {
    throw new ApiErrorException(
      HttpStatus.NOT_FOUND,
      ORGANIZATION_ERROR_CODES.storeNotFound,
      "Store was not found.",
    );
  }
  return store;
}

async function findMembershipOrThrow(
  prisma: Prisma.TransactionClient | PrismaService,
  organizationId: string,
  membershipId: string,
): Promise<MembershipWithRelations> {
  const membership = await prisma.organizationMembership.findFirst({
    where: {
      id: membershipId,
      orgId: organizationId,
      deletedAt: null,
      user: { deletedAt: null },
    },
    include: membershipInclude(),
  });
  if (!membership) {
    throw new ApiErrorException(
      HttpStatus.NOT_FOUND,
      ORGANIZATION_ERROR_CODES.membershipNotFound,
      "Membership was not found.",
    );
  }
  return membership;
}

function assertCanAssignRole(
  actor: MembershipActor,
  role: OrganizationMembershipRole,
): void {
  if (
    role === OrganizationMembershipRole.ORGANIZATION_OWNER &&
    (!actor || !hasOwnershipAuthority(actor.role))
  ) {
    throw new ApiErrorException(
      HttpStatus.FORBIDDEN,
      ORGANIZATION_ERROR_CODES.ownerRoleAssignmentForbidden,
      "Only organization owners can assign owner role.",
    );
  }
}

function assertCanMutateOwner(
  actor: MembershipActor,
  target: Pick<OrganizationMembership, "role" | "id">,
  nextRole?: OrganizationMembershipRole,
): void {
  const touchesOwner =
    target.role === OrganizationMembershipRole.ORGANIZATION_OWNER ||
    nextRole === OrganizationMembershipRole.ORGANIZATION_OWNER;
  if (touchesOwner && (!actor || !hasOwnershipAuthority(actor.role))) {
    throw new ApiErrorException(
      HttpStatus.FORBIDDEN,
      ORGANIZATION_ERROR_CODES.ownerMutationForbidden,
      "Owner membership mutation is forbidden.",
    );
  }
}

async function assertNotFinalActiveOwner(
  prisma: Prisma.TransactionClient | PrismaService,
  organizationId: string,
  targetMembershipId: string,
): Promise<void> {
  const owners = await prisma.organizationMembership.count({
    where: {
      orgId: organizationId,
      ...adminMembershipWhere,
      deletedAt: null,
      status: MembershipStatus.ACTIVE,
      id: { not: targetMembershipId },
      user: { status: "ACTIVE", deletedAt: null },
    },
  });
  if (owners === 0) {
    throw new ApiErrorException(
      HttpStatus.CONFLICT,
      ORGANIZATION_ERROR_CODES.lastOrganizationOwner,
      "Organization must retain an active owner.",
    );
  }
}

async function lockOrganizationMutation(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<void> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtext(${organizationId})::bigint)
  `;
}

function assertRoleStoreScopeCompatible(
  role: OrganizationMembershipRole,
  storeScopeMode: MembershipStoreScopeMode,
): void {
  if (isStoreScopeModeAllowedForRole(role, storeScopeMode)) {
    return;
  }

  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    ORGANIZATION_ERROR_CODES.invalidRoleStoreScope,
    "Role and store scope mode are incompatible.",
  );
}

async function assertScopeStoresBelongToOrganization(
  prisma: Prisma.TransactionClient | PrismaService,
  organizationId: string,
  storeScopeMode: MembershipStoreScopeMode,
  storeIds: string[],
): Promise<void> {
  if (storeIds.length > MAX_MEMBERSHIP_STORE_IDS) {
    throwInvalidStoreScope();
  }

  const uniqueStoreIds = [...new Set(storeIds)];
  if (uniqueStoreIds.length !== storeIds.length) {
    throwInvalidStoreScope();
  }

  if (storeScopeMode === MembershipStoreScopeMode.ALL_STORES) {
    if (storeIds.length > 0) {
      throwInvalidStoreScope();
    }
    return;
  }

  if (uniqueStoreIds.length === 0) {
    return;
  }

  const stores = await prisma.store.findMany({
    where: { id: { in: uniqueStoreIds }, orgId: organizationId },
    select: { id: true },
  });
  if (stores.length !== uniqueStoreIds.length) {
    throw new ApiErrorException(
      HttpStatus.BAD_REQUEST,
      ORGANIZATION_ERROR_CODES.crossOrganizationStoreScope,
      "Store scope contains a store outside the organization.",
    );
  }
}

async function replaceStoreScopes(
  tx: Prisma.TransactionClient,
  organizationId: string,
  membershipId: string,
  storeScopeMode: MembershipStoreScopeMode,
  storeIds: string[],
): Promise<void> {
  await tx.membershipStoreScope.deleteMany({
    where: { orgId: organizationId, membershipId },
  });

  if (storeScopeMode === MembershipStoreScopeMode.ALL_STORES) {
    return;
  }

  const uniqueStoreIds = [...new Set(storeIds)];
  await tx.membershipStoreScope.createMany({
    data: uniqueStoreIds.map((storeId) => ({
      id: createSelfxId(),
      orgId: organizationId,
      membershipId,
      storeId,
    })),
  });
}

function throwInvalidStoreScope(): never {
  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    ORGANIZATION_ERROR_CODES.invalidStoreScope,
    "Store scope is invalid.",
  );
}

function mapOrganization(
  organization: Organization,
): TenantOrganizationResponseDto {
  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    status: organization.status,
    timezone: organization.timezone,
    regionalDateFormat: organization.regionalDateFormat,
    regionalTimeFormat: organization.regionalTimeFormat,
    settings: jsonRecord(organization.settings),
    createdAt: organization.createdAt.toISOString(),
    updatedAt: organization.updatedAt.toISOString(),
  };
}

function mapCurrentStoreImpersonation(
  session: ImpersonationSessionWithTargetStore,
) {
  return {
    id: session.id,
    actorUserId: session.actorUserId,
    targetStoreId: session.targetStoreId,
    targetStoreName: session.targetStore.name,
    targetStoreSlug: session.targetStore.slug,
    effectiveRoleCode: session.effectiveRoleCode,
    status: session.status,
    startedAt: session.startedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    endedAt: toIso(session.endedAt),
  };
}

function mapStore(store: Store): StoreResponseDto {
  return {
    id: store.id,
    organizationId: store.orgId,
    name: store.name,
    code: store.code,
    status: store.status,
    timezone: store.timezone,
    addressJson: jsonRecord(store.addressJson),
    settings: jsonRecord(store.settings),
    createdAt: store.createdAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
  };
}

function mapMembership(
  membership: MembershipWithRelations,
): MembershipResponseDto {
  return {
    id: membership.id,
    organizationId: membership.orgId,
    user: mapMembershipUser(membership.user),
    role: membership.role,
    status: membership.status,
    storeScopeMode: membership.storeScopeMode,
    storeIds: membership.storeScopes.map((scope) => scope.storeId),
    joinedAt: toIso(membership.joinedAt),
    suspendedAt: toIso(membership.suspendedAt),
    createdAt: membership.createdAt.toISOString(),
    updatedAt: membership.updatedAt.toISOString(),
  };
}

function mapMembershipUser(
  user: Pick<User, "id" | "email" | "displayName">,
): MembershipUserResponseDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
  };
}

function paginate<T extends { id: string }, R>(
  records: T[],
  pageSize: number,
  mapper: (record: T) => R,
): { data: R[]; pagination: { hasMore: boolean; nextCursor: string | null } } {
  const hasMore = records.length > pageSize;
  const data = records.slice(0, pageSize);
  return {
    data: data.map(mapper),
    pagination: {
      hasMore,
      nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
    },
  };
}

function normalizePageSize(pageSize: number | undefined): number {
  if (!pageSize) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.min(Math.max(pageSize, 1), MAX_PAGE_SIZE);
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function safeJson(
  value: Record<string, unknown> | undefined,
): Prisma.InputJsonObject | undefined {
  return value as Prisma.InputJsonObject | undefined;
}

function jsonRecord(value: Prisma.JsonValue): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

async function createAudit(
  tx: Prisma.TransactionClient | PrismaService,
  input: {
    action: string;
    actorUserId: string;
    organizationId?: string;
    storeId?: string;
    resourceType: string;
    resourceId?: string;
    metadata?: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      id: createSelfxId(),
      action: input.action,
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      storeId: input.storeId,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadata: input.metadata,
    },
  });
}
