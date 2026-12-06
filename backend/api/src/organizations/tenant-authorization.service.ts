import { HttpStatus, Injectable } from "@nestjs/common";
import {
  MembershipStoreScopeMode,
  OrganizationMembershipRole,
  type Prisma,
} from "@prisma/client";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { ORGANIZATION_ERROR_CODES } from "./organization-error-codes.js";

@Injectable()
export class TenantAuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  async authorizedStoreIdsForMembership(
    organizationId: string,
    membershipId: string,
    storeScopeMode: MembershipStoreScopeMode,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<string[] | null> {
    if (storeScopeMode === MembershipStoreScopeMode.ALL_STORES) {
      return null;
    }

    const scopes = await db.membershipStoreScope.findMany({
      where: { orgId: organizationId, membershipId },
      select: { storeId: true },
      orderBy: { createdAt: "asc" },
    });
    return scopes.map((scope) => scope.storeId);
  }
}

export function throwAccessDenied(): never {
  throw new ApiErrorException(
    HttpStatus.FORBIDDEN,
    ORGANIZATION_ERROR_CODES.organizationAccessDenied,
    "Organization access denied.",
  );
}

export function isOwnerRole(role: OrganizationMembershipRole): boolean {
  return role === OrganizationMembershipRole.ORGANIZATION_OWNER;
}
