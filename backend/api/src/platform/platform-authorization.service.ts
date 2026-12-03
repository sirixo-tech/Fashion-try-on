import { HttpStatus, Injectable } from "@nestjs/common";
import {
  ImpersonationSessionStatus,
  OrganizationStatus,
  PermissionApplicability,
  PlatformRoleAssignmentStatus,
} from "@prisma/client";

import { createSelfxId } from "@selfx/database";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  PLATFORM_PERMISSIONS,
  PLATFORM_PERMISSION_REGISTRY,
  platformPermissionsWithViewImplied,
  type PlatformPermission,
  permissionsForPlatformRole,
} from "./platform-permissions.js";

export const PLATFORM_ERROR_CODES = {
  permissionDenied: "PLATFORM_PERMISSION_DENIED",
} as const;

@Injectable()
export class PlatformAuthorizationService {
  private platformPermissionCatalogReady = false;

  constructor(private readonly prisma: PrismaService) {}

  async hasPermission(
    userId: string,
    permission: PlatformPermission,
    authSessionId?: string | null,
  ): Promise<boolean> {
    if (!(Object.values(PLATFORM_PERMISSIONS) as string[]).includes(permission))
      return false;
    const impersonating = await this.isImpersonating(userId, authSessionId);
    if (permission !== PLATFORM_PERMISSIONS.storeImpersonation && impersonating)
      return false;
    if (!impersonating)
      return (
        await this.allPlatformPermissionsForUser(userId, authSessionId)
      ).includes(permission);

    await this.ensurePlatformPermissionCatalog();
    if ((await this.staticPermissionsForUser(userId)).includes(permission))
      return true;
    const dynamicAssignment =
      await this.prisma.platformUserAccessRole.findFirst({
        where: {
          userId,
          status: PlatformRoleAssignmentStatus.ACTIVE,
          role: {
            isActive: true,
            permissions: { some: { permission: { code: permission } } },
          },
        },
        select: { id: true },
      });
    return Boolean(dynamicAssignment);
  }

  async isSuperadmin(
    userId: string,
    authSessionId?: string | null,
  ): Promise<boolean> {
    if (await this.isImpersonating(userId, authSessionId)) return false;
    const assignment = await this.prisma.platformRoleAssignment.findFirst({
      where: {
        userId,
        status: PlatformRoleAssignmentStatus.ACTIVE,
        role: "SELFX_SUPER_ADMIN",
      },
      select: { id: true },
    });
    return Boolean(assignment);
  }

  async ensurePlatformPermissionCatalog(): Promise<void> {
    if (this.platformPermissionCatalogReady) {
      return;
    }
    for (const permission of PLATFORM_PERMISSION_REGISTRY) {
      await this.prisma.permission.upsert({
        where: { code: permission.code },
        create: {
          id: createSelfxId(),
          code: permission.code,
          module: permission.module,
          action: permission.action,
          label: permission.label,
          description: permission.description,
          applicability: PermissionApplicability.PLATFORM_ONLY,
          isSystem: true,
        },
        update: {
          module: permission.module,
          action: permission.action,
          label: permission.label,
          description: permission.description,
          applicability: PermissionApplicability.PLATFORM_ONLY,
          isSystem: true,
        },
      });
    }
    this.platformPermissionCatalogReady = true;
  }

  async staticPermissionsForUser(
    userId: string,
  ): Promise<PlatformPermission[]> {
    const assignments = await this.prisma.platformRoleAssignment.findMany({
      where: {
        userId,
        status: PlatformRoleAssignmentStatus.ACTIVE,
      },
      select: { role: true },
    });
    if (assignments.some((a) => a.role === "SELFX_SUPER_ADMIN"))
      return [...permissionsForPlatformRole("SELFX_SUPER_ADMIN")];
    const legacyMap = { SELFX_ADMIN: "platform-admin" } as const;
    const canonical = await this.prisma.platformAccessRole.findMany({
      where: {
        systemCode: {
          in: assignments.flatMap((a) =>
            a.role === "SELFX_SUPER_ADMIN" ? [] : [legacyMap[a.role]],
          ),
        },
      },
      select: {
        systemCode: true,
        isActive: true,
        permissions: { select: { permission: { select: { code: true } } } },
      },
    });
    return platformPermissionsWithViewImplied([
      ...new Set(
        assignments.flatMap((assignment) => {
          if (assignment.role === "SELFX_SUPER_ADMIN")
            return [...permissionsForPlatformRole(assignment.role)];
          const systemCode = legacyMap[assignment.role];
          const role = canonical.find((r) => r.systemCode === systemCode);
          return role
            ? role.isActive
              ? role.permissions.map((p) => p.permission.code)
              : []
            : [...permissionsForPlatformRole(assignment.role)];
        }),
      ),
    ]);
  }

  async allPlatformPermissionsForUser(
    userId: string,
    authSessionId?: string | null,
  ): Promise<PlatformPermission[]> {
    if (await this.isImpersonating(userId, authSessionId)) return [];
    await this.ensurePlatformPermissionCatalog();
    const dynamicAssignments =
      await this.prisma.platformUserAccessRole.findMany({
        where: {
          userId,
          status: PlatformRoleAssignmentStatus.ACTIVE,
          role: { isActive: true },
        },
        select: {
          role: {
            select: {
              permissions: {
                select: { permission: { select: { code: true } } },
              },
            },
          },
        },
      });
    return platformPermissionsWithViewImplied([
      ...new Set([
        ...(await this.staticPermissionsForUser(userId)),
        ...dynamicAssignments.flatMap((assignment) =>
          assignment.role.permissions.map((entry) => entry.permission.code),
        ),
      ]),
    ]);
  }

  async requirePermission(
    userId: string,
    permission: PlatformPermission,
    authSessionId?: string | null,
  ): Promise<void> {
    if (await this.hasPermission(userId, permission, authSessionId)) {
      return;
    }

    throw new ApiErrorException(
      HttpStatus.FORBIDDEN,
      PLATFORM_ERROR_CODES.permissionDenied,
      "Platform permission denied.",
    );
  }

  private async isImpersonating(
    userId: string,
    authSessionId?: string | null,
  ): Promise<boolean> {
    if (!authSessionId) return false;
    const session = await this.prisma.impersonationSession.findFirst({
      where: {
        actorUserId: userId,
        actorUserSessionId: authSessionId,
        status: ImpersonationSessionStatus.ACTIVE,
        endedAt: null,
        expiresAt: { gt: new Date() },
        targetStore: { status: { not: OrganizationStatus.ARCHIVED } },
      },
      select: { id: true },
    });
    return Boolean(session);
  }
}
