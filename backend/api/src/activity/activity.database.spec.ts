import { afterAll, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { ActivityService } from "./activity.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import type { StoreRbacService } from "../rbac/store-rbac.service.js";
import type { TenantManagementService } from "../organizations/tenant-management.service.js";

const enabled = process.env.RUN_ACTIVITY_DB_TESTS === "1";
const connection = process.env.DATABASE_URL;
if (
  enabled &&
  (!connection ||
    !["localhost", "127.0.0.1"].includes(new URL(connection).hostname))
)
  throw new Error(
    "Activity SQL verification requires an explicitly enabled local database.",
  );
const db = enabled
  ? new PrismaClient({ datasources: { db: { url: connection } } })
  : null;
afterAll(async () => db?.$disconnect());

it.skipIf(!enabled)(
  "enforces tenant SQL, stable cursors, actor redaction, filtered CSV and export auditing in a rolled-back transaction",
  async () => {
    const rollback = new Error("ACTIVITY_TEST_ROLLBACK");
    await expect(
      db!.$transaction(
        async (tx) => {
          const storeOne = createSelfxId(),
            storeTwo = createSelfxId(),
            actor = createSelfxId();
          const marker = `activity-test-${createSelfxId()}`;
          await tx.organization.createMany({
            data: [
              {
                id: storeOne,
                name: "Audit Test One",
                slug: `${marker}-one`,
                status: "ACTIVE",
              },
              {
                id: storeTwo,
                name: "Audit Test Two",
                slug: `${marker}-two`,
                status: "ACTIVE",
              },
            ],
          });
          await tx.user.create({
            data: {
              id: actor,
              email: `${marker}@example.test`,
              displayName: "=1+2",
              status: "ACTIVE",
            },
          });
          const ids = Array.from({ length: 29 }, () => createSelfxId());
          await tx.auditLog.createMany({
            data: ids.map((id, index) => ({
              id,
              organizationId: index < 26 ? storeOne : storeTwo,
              actorUserId: actor,
              action: index === 0 ? "LEGACY_EVENT" : "USER_UPDATED",
              resourceType: marker,
              createdAt: new Date(
                Date.UTC(2026, 10, 1, 0, 0, Math.floor(index / 2)),
              ),
              metadata:
                index === 0
                  ? undefined
                  : {
                      before: {
                        status: "ACTIVE",
                        passwordHash: "never-return",
                      },
                      after: { status: "DISABLED" },
                      ip_address: "127.0.0.1",
                      source: "web_admin",
                      ...(index === 1
                        ? {
                            effective_user: {
                              email: "effective@example.test",
                              name: "Effective user",
                            },
                          }
                        : {}),
                    },
            })),
          });
          const platform = {
            hasPermission: async () => false,
          } as unknown as PlatformAuthorizationService;
          const rbac = {
            effectivePermissions: async () => ({
              permissions: ["audit.view", "audit.export"],
            }),
          } as unknown as StoreRbacService;
          const tenants = {
            getCurrentStore: async () => ({
              store: { id: storeOne, name: "Audit Test One" },
              impersonation: null,
            }),
          } as unknown as TenantManagementService;
          const service = new ActivityService(
            tx as unknown as PrismaService,
            platform,
            rbac,
            tenants,
            { jwtAccessSecret: "integration-test-only" },
          );
          const first = await service.list(
            { id: actor },
            { search: marker, pageSize: 25 },
          );
          expect(first.data).toHaveLength(25);
          expect(
            first.data.every((event) => event.store?.id === storeOne),
          ).toBe(true);
          expect(first.pagination.nextCursor).toBeTruthy();
          const second = await service.list(
            { id: actor },
            {
              search: marker,
              pageSize: 25,
              cursor: first.pagination.nextCursor!,
            },
          );
          expect(second.data).toHaveLength(1);
          expect(
            new Set([...first.data, ...second.data].map((event) => event.id))
              .size,
          ).toBe(26);
          await expect(
            service.list(
              { id: actor },
              {
                search: marker,
                storeId: storeTwo,
                cursor: first.pagination.nextCursor!,
              },
            ),
          ).rejects.toThrow();
          await expect(
            service.detail({ id: actor }, ids[28]!, {}),
          ).rejects.toMatchObject({
            response: { error: { code: "ACTIVITY_NOT_FOUND" } },
          });
          const recorded = await service.list(
            { id: actor },
            { search: marker, status: "RECORDED" },
          );
          expect(recorded.data.map((event) => event.id)).toEqual([ids[0]]);
          const effective = await service.list(
            { id: actor },
            { search: marker, effectiveUser: "EFFECTIVE@EXAMPLE.TEST" },
          );
          expect(effective.data.map((event) => event.id)).toEqual([ids[1]]);
          expect(effective.data[0]?.effectiveUser?.email).toBe(
            "effective@example.test",
          );
          expect(effective.data[0]?.ipAddress).toBe("127.0.0.1");
          const effectiveCsv = await service.export(
            { id: actor },
            { search: marker, effectiveUser: "effective@example.test" },
          );
          expect(effectiveCsv).toContain("effective@example.test");
          expect(effectiveCsv.trim().split("\r\n")).toHaveLength(2);
          const filtered = await service.list(
            { id: actor },
            {
              actor: marker.toUpperCase(),
              category: "users",
              action: "USER_UPDATED",
              source: "WEB_ADMIN",
              status: "SUCCESS",
              from: "2026-11-01T00:00:01.000Z",
              to: "2026-11-01T00:00:03.000Z",
              sort: "oldest",
            },
          );
          expect(filtered.data).toHaveLength(4);
          expect(
            filtered.data.every((event) => event.source === "WEB_ADMIN"),
          ).toBe(true);
          expect(filtered.data.map((event) => event.timestamp)).toEqual([
            "2026-11-01T00:00:01.000Z",
            "2026-11-01T00:00:01.000Z",
            "2026-11-01T00:00:02.000Z",
            "2026-11-01T00:00:02.000Z",
          ]);
          const detail = await service.detail({ id: actor }, ids[1]!, {});
          expect(detail.metadata).toEqual({
            before: { status: "ACTIVE" },
            after: { status: "DISABLED" },
            source: "web_admin",
          });
          const csv = await service.export(
            { id: actor },
            { search: marker },
            "audit-test-request",
          );
          expect(csv).toContain('"\t=1+2"');
          expect(csv).not.toContain("Audit Test Two");
          expect(csv).not.toContain("never-return");
          expect(
            await tx.auditLog.count({
              where: {
                actorUserId: actor,
                action: "AUDIT_LOG_EXPORTED",
                organizationId: storeOne,
              },
            }),
          ).toBe(2);
          throw rollback;
        },
        { timeout: 30000 },
      ),
    ).rejects.toBe(rollback);
  },
  40000,
);
