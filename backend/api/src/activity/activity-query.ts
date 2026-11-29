import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { HttpStatus } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { ActivityQuery } from "@selfx/shared";
import { ApiErrorException } from "../common/api-error.exception.js";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_SOURCES,
  activityCategoryWhere,
  activityStatusWhere,
} from "./activity-catalog.js";

export function activityBadRequest(message = "Invalid Activity query."): never {
  throw new ApiErrorException(
    HttpStatus.BAD_REQUEST,
    "ACTIVITY_QUERY_INVALID",
    message,
  );
}
type Cursor = { id: string; createdAt: string; anchor: string };
export function activityQueryKey(
  actor: string,
  scope: string,
  query: ActivityQuery,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        actor,
        scope,
        query.search?.trim() ?? "",
        query.category ?? "",
        query.action?.trim() ?? "",
        query.actor?.trim() ?? "",
        query.effectiveUser?.trim() ?? "",
        query.storeId ?? "",
        query.status ?? "",
        query.source ?? "",
        query.from ?? "",
        query.to ?? "",
        query.sort ?? "newest",
        query.pageSize ?? 25,
      ]),
    )
    .digest("hex");
}
export function encodeActivityCursor(
  cursor: Cursor,
  binding: string,
  secret: string,
): string {
  const data = Buffer.from(
    JSON.stringify({ ...cursor, binding, v: 1 }),
  ).toString("base64url");
  return `${data}.${createHmac("sha256", secret).update(`selfx-activity:${data}`).digest("base64url")}`;
}
export function decodeActivityCursor(
  token: string,
  binding: string,
  secret: string,
): Cursor {
  try {
    if (token.length > 2048) return activityBadRequest();
    const [data, signature, extra] = token.split(".");
    if (!data || !signature || extra) return activityBadRequest();
    const expected = createHmac("sha256", secret)
      .update(`selfx-activity:${data}`)
      .digest();
    const received = Buffer.from(signature, "base64url");
    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    )
      return activityBadRequest();
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (
      parsed.v !== 1 ||
      parsed.binding !== binding ||
      !/^[0-9a-f-]{36}$/i.test(parsed.id) ||
      !Number.isFinite(Date.parse(parsed.createdAt)) ||
      !Number.isFinite(Date.parse(parsed.anchor))
    )
      return activityBadRequest();
    return {
      id: parsed.id,
      createdAt: parsed.createdAt,
      anchor: parsed.anchor,
    };
  } catch {
    return activityBadRequest("Activity page expired. Refresh and try again.");
  }
}
export function activityWhere(
  query: ActivityQuery,
  organizationId: string | null,
  cursor?: Cursor,
): Prisma.AuditLogWhereInput {
  if (query.pageSize !== undefined && ![25, 50, 100].includes(query.pageSize))
    activityBadRequest();
  if (query.sort && !["newest", "oldest"].includes(query.sort))
    activityBadRequest();
  if (
    query.category &&
    !ACTIVITY_CATEGORIES.some((entry) => entry.value === query.category)
  )
    activityBadRequest();
  if (query.source && !ACTIVITY_SOURCES.includes(query.source))
    activityBadRequest();
  if (
    query.status &&
    !["SUCCESS", "FAILURE", "DENIED", "RECORDED"].includes(query.status)
  )
    activityBadRequest();
  if (
    (query.from && !Number.isFinite(Date.parse(query.from))) ||
    (query.to && !Number.isFinite(Date.parse(query.to)))
  )
    activityBadRequest();
  if (query.from && query.to && Date.parse(query.from) >= Date.parse(query.to))
    activityBadRequest("From date must precede the end date.");
  const and: Prisma.AuditLogWhereInput[] = [];
  if (organizationId) and.push({ organizationId });
  if (query.category) and.push(activityCategoryWhere(query.category));
  if (query.action?.trim()) and.push({ action: query.action.trim() });
  if (query.status) and.push(activityStatusWhere(query.status));
  if (query.source)
    and.push({
      OR: ["source_application", "source", "channel"].flatMap((key) =>
        [query.source!, query.source!.toLowerCase()].map((source) => ({
          metadata: { path: [key], equals: source },
        })),
      ),
    });
  if (query.from || query.to || cursor)
    and.push({
      createdAt: {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lt: new Date(query.to) } : {}),
        ...(cursor ? { lte: new Date(cursor.anchor) } : {}),
      },
    });
  const contains = (value: string) => ({
    contains: value.trim(),
    mode: "insensitive" as const,
  });
  if (query.actor?.trim())
    and.push({
      OR: [
        { actorUser: { email: contains(query.actor) } },
        { actorUser: { displayName: contains(query.actor) } },
        {
          actorSnapshot: {
            path: ["email"],
            string_contains: query.actor.trim(),
            mode: "insensitive",
          },
        },
        {
          actorSnapshot: {
            path: ["displayName"],
            string_contains: query.actor.trim(),
            mode: "insensitive",
          },
        },
      ],
    });
  if (query.effectiveUser?.trim())
    and.push({
      metadata: {
        path: ["effective_user", "email"],
        string_contains: query.effectiveUser.trim(),
        mode: "insensitive",
      },
    });
  if (query.search?.trim())
    and.push({
      OR: [
        { action: contains(query.search) },
        { resourceType: contains(query.search) },
        { actorUser: { email: contains(query.search) } },
        { actorUser: { displayName: contains(query.search) } },
        { organization: { name: contains(query.search) } },
        { requestId: contains(query.search) },
        {
          actorSnapshot: {
            path: ["email"],
            string_contains: query.search.trim(),
            mode: "insensitive",
          },
        },
      ],
    });
  if (cursor) {
    const operator = query.sort === "oldest" ? "gt" : "lt";
    and.push({
      OR: [
        { createdAt: { [operator]: new Date(cursor.createdAt) } },
        {
          createdAt: new Date(cursor.createdAt),
          id: { [operator]: cursor.id },
        },
      ],
    });
  }
  return { AND: and };
}
