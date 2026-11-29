import { describe, expect, it } from "vitest";
import { PlatformRole } from "@prisma/client";
import { permissionsForPlatformRole } from "../platform/platform-permissions.js";
import { activityCategory } from "./activity-catalog.js";
import {
  activityQueryKey,
  decodeActivityCursor,
  encodeActivityCursor,
} from "./activity-query.js";
import {
  csvCell,
  projectAuditEvent,
  sanitizeAuditMetadata,
} from "./activity-projection.js";

const event = {
  id: "01a12345-1234-7123-8123-123456789abc",
  organizationId: null,
  storeId: null,
  actorUserId: "actor",
  actorSnapshot: null,
  actorUser: { id: "actor", displayName: "Admin", email: "admin@example.test" },
  action: "AUTH_LOGIN_SUCCESS",
  resourceType: "user",
  resourceId: "user",
  requestId: "request-1",
  metadata: {
    ipAddress: "127.0.0.1",
    access_token: "never-return-this",
    status: "DISABLED",
  },
  createdAt: new Date("2026-11-29T10:00:00Z"),
  organization: null,
};

describe("audit projection", () => {
  it("returns only recorded IP and effective identity in list summaries", () => {
    const projected = projectAuditEvent({
      ...event,
      metadata: {
        ip_address: "127.0.0.1",
        effective_user: {
          id: "effective",
          email: "effective@example.test",
          name: "Effective user",
        },
      },
    });
    expect(projected.ipAddress).toBe("127.0.0.1");
    expect(projected.effectiveUser?.email).toBe("effective@example.test");
    expect(projected.metadata).toEqual({});
  });
  it("binds cursors to the effective-user filter", () => {
    expect(
      activityQueryKey("actor", "store", {
        effectiveUser: "first@example.test",
      }),
    ).not.toBe(
      activityQueryKey("actor", "store", {
        effectiveUser: "second@example.test",
      }),
    );
  });
  it("preserves existing non-Superadmin role defaults", () => {
    for (const role of [
      PlatformRole.SELFX_STAFF_ADMIN,
      PlatformRole.SELFX_SUPPORT_ADMIN,
    ])
      expect(permissionsForPlatformRole(role)).not.toContain("AUDIT_LOGS_VIEW");
    expect(
      permissionsForPlatformRole(PlatformRole.SELFX_SUPER_ADMIN),
    ).toContain("AUDIT_LOGS_EXPORT");
  });
  it.each([
    ["STORE_PRODUCT_STOCK_UPDATED", "catalog"],
    ["STORE_PLAN_ASSIGNED", "billing"],
    ["MOBILE_PAYMENT_CONFIGURATION_SAVED", "payments"],
    ["PLATFORM_MAIL_SETTINGS_UPDATED", "settings"],
    ["STORE_ARCHIVE_INTEGRATION_DISCONNECTED", "integrations"],
    ["STORE_USER_DELETED", "users"],
  ])("classifies existing %s under %s", (action, category) => {
    expect(activityCategory(action)).toBe(category);
  });
  it("never treats account status as the audit outcome or invents event-time roles", () => {
    const result = projectAuditEvent(event, true);
    expect(result.status).toBe("SUCCESS");
    expect(result.actor?.role).toBeNull();
    expect(result).not.toHaveProperty("access_token");
    expect(JSON.stringify(result)).not.toContain("never-return-this");
  });
  it("leaves unknown outcomes and missing sources explicitly unrecorded", () => {
    const result = projectAuditEvent(
      { ...event, action: "LEGACY_EVENT", metadata: null },
      true,
    );
    expect(result.status).toBe("RECORDED");
    expect(result.source).toBeNull();
    expect(result.effectiveUser).toBeNull();
  });
  it("allowlists safe changes recursively and excludes credentials, images and PII", () => {
    const result = sanitizeAuditMetadata({
      before: {
        status: "ACTIVE",
        password: "secret",
        image: "data:image/png;base64,abc",
        phone: "123",
      },
      after: { status: "DISABLED" },
      secret: "hidden",
      apiKey: "hidden",
      customer_email: "hidden@example.test",
      note: "Bearer dangerous",
    });
    expect(result).toEqual({
      before: { status: "ACTIVE" },
      after: { status: "DISABLED" },
    });
  });
  it("preserves deleted actor snapshots and recorded impersonation context", () => {
    const result = projectAuditEvent(
      {
        ...event,
        actorUserId: null,
        actorUser: null,
        actorSnapshot: {
          id: "deleted",
          displayName: "Original admin",
          email: "old@example.test",
          label: "Original admin (Deleted user)",
        },
        metadata: {
          effective_role_code: "store-staff",
          target_store_id: "store-1",
        },
      },
      true,
    );
    expect(result.actor?.name).toContain("Original admin");
    expect(result.impersonation?.effectiveRole).toBe("store-staff");
    expect(result.impersonation?.storeId).toBe("store-1");
  });
});

describe("audit cursor", () => {
  it("binds a cursor to actor, scope and filters, and rejects tampering", () => {
    const token = encodeActivityCursor(
      {
        id: event.id,
        createdAt: event.createdAt.toISOString(),
        anchor: "2026-11-29T11:00:00Z",
      },
      "actor:store-one:filters",
      "secret",
    );
    expect(
      decodeActivityCursor(token, "actor:store-one:filters", "secret").id,
    ).toBe(event.id);
    expect(() =>
      decodeActivityCursor(token, "actor:store-two:filters", "secret"),
    ).toThrow();
    expect(() =>
      decodeActivityCursor(token, "actor:store-one:new-filters", "secret"),
    ).toThrow();
    expect(() =>
      decodeActivityCursor(`${token}bad`, "actor:store-one:filters", "secret"),
    ).toThrow();
  });
  it("fails closed on malformed cursor data", () => {
    for (const value of ["", "abc", "e30.signature", "x".repeat(3000)])
      expect(() => decodeActivityCursor(value, "scope", "secret")).toThrow();
  });
});

describe("audit CSV", () => {
  it.each([
    "=cmd()",
    "+1",
    "-1",
    "@SUM(A1)",
    "\t=1",
    "\r=1",
    "  =1",
    "＝1",
    "＋1",
    "－1",
    "＠1",
  ])("neutralizes formula-leading cells: %s", (value) => {
    expect(csvCell(value)).toMatch(/^"\t/);
  });
  it("quotes delimiters and escapes quotes without creating extra columns", () => {
    expect(csvCell('A, "B"')).toBe('"A, ""B"""');
  });
});
