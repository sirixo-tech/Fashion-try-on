import type {
  ActivityAccess,
  ActivityDetail,
  ActivityQuery,
  ActivityResult,
  ActivityStoreResult,
} from "@selfx/shared";
import { SafeApiError, selfxApi, selfxApiBlob } from "./api";
export type {
  ActivityAccess,
  ActivityDetail,
  ActivityEvent,
  ActivityQuery,
  ActivityResult,
  ActivityOption,
  ActivityStatus,
} from "@selfx/shared";

function params(query: ActivityQuery): string {
  const result = new URLSearchParams();
  for (const key of [
    "search",
    "category",
    "action",
    "actor",
    "effectiveUser",
    "storeId",
    "status",
    "source",
    "from",
    "to",
    "sort",
    "pageSize",
    "page",
    "cursor",
  ] as const) {
    const value = query[key];
    if (value !== undefined && value !== "") result.set(key, String(value));
  }
  return result.toString();
}
export function getActivityAccess(token: string, signal?: AbortSignal) {
  return selfxApi<ActivityAccess>("/api/v1/activity/access", {
    accessToken: token,
    cache: "no-store",
    signal,
  });
}
export function listActivityEvents(
  token: string,
  query: ActivityQuery,
  signal?: AbortSignal,
) {
  return selfxApi<ActivityResult>(`/api/v1/activity/events?${params(query)}`, {
    accessToken: token,
    cache: "no-store",
    signal,
  });
}
export function getActivityEvent(
  token: string,
  id: string,
  storeId?: string,
  signal?: AbortSignal,
) {
  return selfxApi<ActivityDetail>(
    `/api/v1/activity/events/${encodeURIComponent(id)}${storeId ? `?${new URLSearchParams({ storeId })}` : ""}`,
    { accessToken: token, cache: "no-store", signal },
  );
}
export function listActivityStores(
  token: string,
  page: number,
  search: string,
  signal?: AbortSignal,
) {
  return selfxApi<ActivityStoreResult>(
    `/api/v1/activity/stores?${new URLSearchParams({ page: String(page), search })}`,
    { accessToken: token, cache: "no-store", signal },
  );
}
export function exportActivity(
  token: string,
  query: ActivityQuery,
  signal?: AbortSignal,
) {
  const filters = { ...query };
  delete filters.cursor;
  delete filters.pageSize;
  delete filters.page;
  return selfxApiBlob(`/api/v1/activity/export?${params(filters)}`, {
    accessToken: token,
    signal,
  });
}
export function activityDateRange(
  fromDate: string,
  throughDate: string,
): { from?: string; to?: string } {
  const date = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
      throw new Error("Choose a valid date.");
    const result = new Date(`${value}T00:00:00.000Z`);
    if (
      !Number.isFinite(result.getTime()) ||
      result.toISOString().slice(0, 10) !== value
    )
      throw new Error("Choose a valid date.");
    return result;
  };
  const from = fromDate ? date(fromDate) : null;
  const through = throughDate ? date(throughDate) : null;
  if (from && through && from > through)
    throw new Error("From date must be on or before Through date.");
  return {
    ...(from ? { from: from.toISOString() } : {}),
    ...(through
      ? { to: new Date(through.getTime() + 86400000).toISOString() }
      : {}),
  };
}
export function activityErrorMessage(error: unknown): string {
  const status =
    error && typeof error === "object" && "status" in error
      ? error.status
      : undefined;
  if (status === 404 || status === 501)
    return "Activity logs are unavailable. Please try again later.";
  if (status === 401 || status === 403)
    return "You do not have permission to access these activity records.";
  return error instanceof SafeApiError
    ? error.message
    : "Activity could not be loaded. Please try again.";
}
