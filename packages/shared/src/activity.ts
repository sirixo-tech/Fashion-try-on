export type ActivityStatus = "SUCCESS" | "FAILURE" | "DENIED" | "RECORDED";
export type ActivityOption = { value: string; label: string };
export type ActivityIdentity = {
  id: string | null;
  name: string;
  email: string | null;
  role: string | null;
};
export type ActivityEvent = {
  id: string;
  action: string;
  description: string;
  category: string;
  actor: ActivityIdentity | null;
  target: { type: string; id: string | null; label: string | null };
  store: { id: string; name: string } | null;
  status: ActivityStatus;
  source: string | null;
  timestamp: string;
  ipAddress: string | null;
  effectiveUser: ActivityIdentity | null;
};
export type ActivityDetail = ActivityEvent & {
  requestId: string | null;
  impersonation: {
    effectiveRole: string | null;
    storeId: string | null;
  } | null;
  failureReason: string | null;
  metadata: Record<string, unknown>;
};
export type ActivityAccess = {
  canView: boolean;
  canExport: boolean;
  scope: {
    kind: "PLATFORM" | "STORE";
    store: { id: string; name: string } | null;
  };
  canFilterStores: boolean;
  categories: ActivityOption[];
  actions: ActivityOption[];
  statuses: ActivityOption[];
  sources: ActivityOption[];
  exportLimit: number;
};
export type ActivityQuery = {
  search?: string;
  category?: string;
  action?: string;
  actor?: string;
  effectiveUser?: string;
  storeId?: string;
  status?: ActivityStatus;
  source?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  pageSize?: number;
  page?: number;
  cursor?: string;
};
export type ActivityResult = {
  data: ActivityEvent[];
  pagination: {
    nextCursor: string | null;
    pageSize: number;
    page?: number;
    total?: number;
    totalPages?: number;
  };
};
export type ActivityStoreResult = {
  data: { id: string; name: string }[];
  pagination: { page: number; totalPages: number };
};
