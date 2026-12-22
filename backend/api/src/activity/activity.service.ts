import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type {
  ActivityAccess,
  ActivityQuery,
  ActivityResult,
  ActivityStoreResult,
} from "@selfx/shared";
import { createSelfxId } from "@selfx/database";
import type { AuthConfig } from "../auth/auth.config.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { PrismaService } from "../database/prisma.service.js";
import { TenantManagementService } from "../organizations/tenant-management.service.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import { PLATFORM_PERMISSIONS } from "../platform/platform-permissions.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_CATEGORIES,
  ACTIVITY_SOURCES,
  activityLabel,
} from "./activity-catalog.js";
import {
  activitySelect,
  csvCell,
  projectAuditEvent,
} from "./activity-projection.js";
import {
  activityQueryKey,
  activityWhere,
  decodeActivityCursor,
  encodeActivityCursor,
} from "./activity-query.js";

export const ACTIVITY_CONFIG = Symbol("ACTIVITY_CONFIG");
type Actor = { id: string; authSessionId?: string | null };
type Scope = {
  kind: "PLATFORM" | "STORE";
  store: { id: string; name: string } | null;
  filterStoreId: string | null;
  canExport: boolean;
};
const EXPORT_LIMIT = 10000;
const denied = (): never => {
  throw new ApiErrorException(
    HttpStatus.FORBIDDEN,
    "ACTIVITY_PERMISSION_DENIED",
    "You cannot access these activity records.",
  );
};

@Injectable()
export class ActivityService {
  constructor(
    private readonly db: PrismaService,
    private readonly platform: PlatformAuthorizationService,
    private readonly rbac: StoreRbacService,
    private readonly tenants: TenantManagementService,
    @Inject(ACTIVITY_CONFIG)
    private readonly config: Pick<AuthConfig, "jwtAccessSecret">,
  ) {}

  private async scope(actor: Actor, requestedStoreId?: string): Promise<Scope> {
    const current = await this.tenants.getCurrentStore(
      actor.id,
      actor.authSessionId,
    );
    if (
      current.impersonation &&
      requestedStoreId &&
      requestedStoreId !== current.store?.id
    )
      denied();
    if (
      !current.impersonation &&
      (await this.platform.hasPermission(
        actor.id,
        PLATFORM_PERMISSIONS.auditLogsView,
        actor.authSessionId,
      ))
    ) {
      return {
        kind: "PLATFORM",
        store: null,
        filterStoreId: requestedStoreId ?? null,
        canExport: await this.platform.hasPermission(
          actor.id,
          PLATFORM_PERMISSIONS.auditLogsExport,
          actor.authSessionId,
        ),
      };
    }
    const storeId = current.impersonation
      ? current.store?.id
      : (requestedStoreId ?? current.store?.id);
    if (!storeId) return denied();
    const access = await this.rbac.effectivePermissions(
      actor.id,
      storeId,
      false,
      actor.authSessionId,
    );
    // A general platform Store bypass is never audit authority.
    if (!access.permissions.includes("audit.view")) return denied();
    const store =
      current.store?.id === storeId
        ? current.store
        : await this.db.organization.findUnique({
            where: { id: storeId },
            select: { id: true, name: true },
          });
    if (!store) return denied();
    return {
      kind: "STORE",
      store: { id: store.id, name: store.name },
      filterStoreId: storeId,
      canExport: access.permissions.includes("audit.export"),
    };
  }

  async access(
    actor: Actor,
    query: { storeId?: string } = {},
  ): Promise<ActivityAccess> {
    const scope = await this.scope(actor, query.storeId);
    return {
      canView: true,
      canExport: scope.canExport,
      scope: { kind: scope.kind, store: scope.store },
      canFilterStores: scope.kind === "PLATFORM",
      categories: ACTIVITY_CATEGORIES.map(({ value, label }) => ({
        value,
        label,
      })),
      actions: Object.entries(ACTIVITY_ACTIONS).map(([value, label]) => ({
        value,
        label,
      })),
      statuses: ["SUCCESS", "FAILURE", "DENIED", "RECORDED"].map((value) => ({
        value,
        label: activityLabel(value),
      })),
      sources: ACTIVITY_SOURCES.map((value) => ({
        value,
        label: activityLabel(value),
      })),
      exportLimit: EXPORT_LIMIT,
    };
  }

  async list(actor: Actor, query: ActivityQuery): Promise<ActivityResult> {
    const scope = await this.scope(actor, query.storeId);
    const key = activityQueryKey(
      actor.id,
      `${scope.kind}:${scope.filterStoreId ?? "all"}`,
      query,
    );
    const cursor = !query.page && query.cursor
      ? decodeActivityCursor(query.cursor, key, this.config.jwtAccessSecret)
      : undefined;
    const anchor = cursor?.anchor ?? new Date().toISOString();
    const where = activityWhere(query, scope.filterStoreId, cursor);
    const pageSize = query.pageSize ?? 25;
    const direction = query.sort === "oldest" ? "asc" : "desc";
    const numberedPage = query.page;
    const scopedWhere = { AND: [where, { createdAt: { lte: new Date(anchor) } }] };
    const total = numberedPage
      ? await this.db.auditLog.count({ where: scopedWhere })
      : undefined;
    const rows = await this.db.auditLog.findMany({
      where: scopedWhere,
      select: activitySelect,
      orderBy: [{ createdAt: direction }, { id: direction }],
      ...(numberedPage ? { skip: (numberedPage - 1) * pageSize } : {}),
      take: pageSize + 1,
    });
    const visible = rows.slice(0, pageSize);
    const last = visible.at(-1);
    return {
      data: visible.map((row) => projectAuditEvent(row)),
      pagination: {
        pageSize,
        ...(numberedPage
          ? {
              page: numberedPage,
              total: total!,
              totalPages: Math.max(1, Math.ceil(total! / pageSize)),
            }
          : {}),
        nextCursor:
          rows.length > pageSize && last
            ? encodeActivityCursor(
                {
                  id: last.id,
                  createdAt: last.createdAt.toISOString(),
                  anchor,
                },
                key,
                this.config.jwtAccessSecret,
              )
            : null,
      },
    };
  }

  async detail(actor: Actor, id: string, query: { storeId?: string }) {
    const scope = await this.scope(actor, query.storeId);
    const row = await this.db.auditLog.findFirst({
      where: {
        id,
        ...(scope.filterStoreId ? { organizationId: scope.filterStoreId } : {}),
      },
      select: activitySelect,
    });
    if (!row)
      throw new ApiErrorException(
        HttpStatus.NOT_FOUND,
        "ACTIVITY_NOT_FOUND",
        "Activity event was not found.",
      );
    return projectAuditEvent(row, true);
  }

  async stores(
    actor: Actor,
    query: { page?: number; search?: string },
  ): Promise<ActivityStoreResult> {
    if ((await this.scope(actor)).kind !== "PLATFORM") denied();
    const page = query.page ?? 1;
    const where: Prisma.OrganizationWhereInput = query.search?.trim()
      ? { name: { contains: query.search.trim(), mode: "insensitive" } }
      : {};
    const [total, rows] = await Promise.all([
      this.db.organization.count({ where }),
      this.db.organization.findMany({
        where,
        select: { id: true, name: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (page - 1) * 25,
        take: 25,
      }),
    ]);
    return {
      data: rows,
      pagination: { page, totalPages: Math.max(1, Math.ceil(total / 25)) },
    };
  }

  async export(
    actor: Actor,
    query: ActivityQuery,
    requestId?: string,
  ): Promise<string> {
    const scope = await this.scope(actor, query.storeId);
    if (!scope.canExport) denied();
    // Export all matching records, not only the current UI page/cursor.
    const filters = { ...query, cursor: undefined, page: undefined, pageSize: 100 };
    const base = activityWhere(filters, scope.filterStoreId);
    const direction = query.sort === "oldest" ? "asc" : "desc";
    const anchor = new Date();
    let after: { id: string; createdAt: Date } | undefined;
    let count = 0;
    const lines = [
      [
        "Time (UTC)",
        "Action",
        "Description",
        "Category",
        "Actor",
        "Actor email",
        "Store",
        "Status",
        "Source",
        "Target type",
        "Target ID",
        "IP",
        "Request ID",
        "Effective role",
        "Effective user",
      ]
        .map(csvCell)
        .join(","),
    ];
    while (true) {
      const operator = direction === "asc" ? "gt" : "lt";
      const rows = await this.db.auditLog.findMany({
        where: {
          AND: [
            base,
            { createdAt: { lte: anchor } },
            ...(after
              ? [
                  {
                    OR: [
                      { createdAt: { [operator]: after.createdAt } },
                      {
                        createdAt: after.createdAt,
                        id: { [operator]: after.id },
                      },
                    ],
                  },
                ]
              : []),
          ],
        },
        select: activitySelect,
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: 500,
      });
      if (!rows.length) break;
      count += rows.length;
      if (count > EXPORT_LIMIT)
        throw new ApiErrorException(
          HttpStatus.BAD_REQUEST,
          "ACTIVITY_EXPORT_TOO_LARGE",
          "More than 10,000 records match. Narrow the date range or filters before exporting.",
        );
      for (const row of rows) {
        const event = projectAuditEvent(row, true);
        lines.push(
          [
            event.timestamp,
            event.action,
            event.description,
            event.category,
            event.actor?.name,
            event.actor?.email,
            event.store?.name,
            event.status,
            event.source,
            event.target.type,
            event.target.id,
            event.ipAddress,
            event.requestId,
            event.impersonation?.effectiveRole,
            event.effectiveUser?.email ?? event.effectiveUser?.name,
          ]
            .map(csvCell)
            .join(","),
        );
      }
      after = rows.at(-1);
      if (rows.length < 500) break;
    }
    await this.db.auditLog.create({
      data: {
        id: createSelfxId(),
        actorUserId: actor.id,
        organizationId: scope.filterStoreId,
        action: "AUDIT_LOG_EXPORTED",
        resourceType: "audit_log",
        requestId,
        metadata: {
          exported_rows: count,
          source: "WEB_ADMIN",
          ...(scope.kind === "STORE"
            ? { target_store_id: scope.store?.id }
            : {}),
        },
      },
    });
    return `\ufeff${lines.join("\r\n")}\r\n`;
  }
}
