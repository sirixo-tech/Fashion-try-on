import { isIP } from "node:net";
import type { Prisma } from "@prisma/client";
import type { ActivityDetail, ActivityIdentity } from "@selfx/shared";
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_SOURCES,
  activityCategory,
  activityLabel,
  activityStatus,
} from "./activity-catalog.js";

export const activitySelect = {
  id: true,
  organizationId: true,
  storeId: true,
  actorUserId: true,
  actorSnapshot: true,
  action: true,
  resourceType: true,
  resourceId: true,
  requestId: true,
  metadata: true,
  createdAt: true,
  actorUser: { select: { id: true, displayName: true, email: true } },
  organization: { select: { id: true, name: true } },
} satisfies Prisma.AuditLogSelect;
export type ActivityAuditRecord = Prisma.AuditLogGetPayload<{
  select: typeof activitySelect;
}>;
export function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function safeAuditText(value: unknown, limit = 240): string | null {
  if (
    typeof value !== "string" ||
    /(?:Bearer\s+|data:|https?:\/\/|-----BEGIN|(?:password|secret|token|api.?key)\s*[:=])/i.test(
      value,
    )
  )
    return null;
  return value.replace(/\p{Cc}/gu, " ").slice(0, limit) || null;
}
const allowedMetadata = new Set([
  "before",
  "after",
  "changes",
  "changedfields",
  "status",
  "isactive",
  "name",
  "displayname",
  "code",
  "codes",
  "roleids",
  "rolenames",
  "permissioncodes",
  "permissions",
  "source",
  "channel",
  "provider",
  "count",
  "amount",
  "currency",
  "credits",
  "balance",
  "quantity",
  "reason",
  "endreason",
  "eventstatus",
  "effectiverolecode",
  "targetstoreid",
  "type",
  "version",
  "pricingplanid",
  "planid",
  "subscriptionid",
  "syncstatus",
  "exportedrows",
]);
export function sanitizeAuditMetadata(
  value: unknown,
  depth = 0,
): Record<string, unknown> {
  if (depth > 4) return {};
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(objectValue(value)).slice(0, 50)) {
    if (!allowedMetadata.has(key.replace(/[^a-z0-9]/gi, "").toLowerCase()))
      continue;
    if (Array.isArray(entry))
      result[key] = entry
        .slice(0, 50)
        .map((item) =>
          typeof item === "object"
            ? sanitizeAuditMetadata(item, depth + 1)
            : (safeAuditText(item) ??
              (typeof item === "number" || typeof item === "boolean"
                ? item
                : null)),
        )
        .filter((item) => item !== null);
    else if (entry && typeof entry === "object")
      result[key] = sanitizeAuditMetadata(entry, depth + 1);
    else if (
      entry === null ||
      typeof entry === "boolean" ||
      typeof entry === "number"
    )
      result[key] = entry;
    else {
      const text = safeAuditText(entry);
      if (text !== null) result[key] = text;
    }
  }
  return result;
}
function identity(
  value: unknown,
  fallbackId: string | null,
): ActivityIdentity | null {
  const person = objectValue(value);
  const name = safeAuditText(
    person.label ?? person.displayName ?? person.display_name ?? person.name,
  );
  const email = safeAuditText(person.email);
  if (!name && !email && !fallbackId) return null;
  return {
    id: safeAuditText(person.id) ?? fallbackId,
    name: name ?? email ?? "Identity unavailable",
    email,
    role: safeAuditText(person.role ?? person.role_name),
  };
}
export function projectAuditEvent(
  row: ActivityAuditRecord,
  detail = false,
): ActivityDetail {
  const metadata = objectValue(row.metadata);
  const ip = safeAuditText(metadata.ip_address ?? metadata.ipAddress);
  const sourceCandidate = safeAuditText(
    metadata.source_application ?? metadata.source ?? metadata.channel,
  );
  const effectiveRole = safeAuditText(metadata.effective_role_code);
  const impersonatedStore = safeAuditText(metadata.target_store_id);
  const snapshot = objectValue(row.actorSnapshot);
  const actor = Object.keys(snapshot).length
    ? identity(snapshot, row.actorUserId)
    : identity(row.actorUser, row.actorUserId);
  // Only snapshots/explicit event metadata can supply an event-time role.
  if (actor)
    actor.role = safeAuditText(
      snapshot.role ?? snapshot.role_name ?? metadata.actor_role,
    );
  return {
    id: row.id,
    action: row.action,
    description: ACTIVITY_ACTIONS[row.action] ?? activityLabel(row.action),
    category: activityCategory(row.action),
    actor,
    target: {
      type: row.resourceType,
      id: row.resourceId,
      label: safeAuditText(
        metadata.target_name ?? objectValue(metadata.deleted_store).name,
      ),
    },
    store: row.organization
      ? { id: row.organization.id, name: row.organization.name }
      : null,
    status: activityStatus(row.action),
    source:
      sourceCandidate &&
      ACTIVITY_SOURCES.some((source) =>
        [source, source.toLowerCase()].includes(sourceCandidate),
      )
        ? sourceCandidate.toUpperCase()
        : null,
    timestamp: row.createdAt.toISOString(),
    requestId: detail ? row.requestId : null,
    ipAddress: ip && isIP(ip) ? ip : null,
    effectiveUser: identity(metadata.effective_user, null),
    impersonation:
      detail && (effectiveRole || impersonatedStore)
        ? { effectiveRole, storeId: impersonatedStore }
        : null,
    failureReason:
      detail && ["FAILURE", "DENIED"].includes(activityStatus(row.action))
        ? safeAuditText(metadata.reason)
        : null,
    metadata: detail ? sanitizeAuditMetadata(metadata) : {},
  };
}
export function csvCell(value: unknown): string {
  const original = String(value ?? "");
  const dangerous = /^[\s\u200b-\u200d\ufeff]*[=+\-@＝＋－＠]/u.test(original);
  const text = original.replace(/\p{Cc}/gu, " ");
  return `"${dangerous ? "\t" : ""}${text.replaceAll('"', '""')}"`;
}
