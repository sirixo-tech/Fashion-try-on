"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DownloadIcon,
  SearchIcon,
  XIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  FilterBar,
  Input,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";
import { useSession } from "@/lib/session";
import { RegionalDateTime } from "@/lib/regional-settings";
import {
  getActivityAccess,
  listActivityEvents,
  exportActivity,
  activityDateRange,
  activityErrorMessage,
  type ActivityAccess,
  type ActivityQuery,
  type ActivityResult,
} from "@/lib/activity";
import { activityFieldLabel } from "@/lib/activity-display";
import {
  ActivityFilters,
  initialActivityFilters,
  type ActivityFiltersValue,
} from "./activity-filters";
import { ActivityDetails } from "./activity-details";
import { ActivityDateRange, activityRangeLabel } from "./activity-date-range";

export function ActivityPage() {
  const session = useSession();
  return session.status === "authenticated" ? (
    <ActivityWorkspace key={session.accessToken} token={session.accessToken} />
  ) : (
    <p role="status">Loading activity…</p>
  );
}
function ActivityWorkspace({ token }: { token: string }) {
  const [access, setAccess] = useState<ActivityAccess | null>(null),
    [accessLoading, setAccessLoading] = useState(true);
  const [accessError, setAccessError] = useState(""),
    [error, setError] = useState(""),
    [exportError, setExportError] = useState("");
  const [revision, setRevision] = useState(0),
    [filters, setFilters] = useState<ActivityFiltersValue>(
      initialActivityFilters,
    ),
    [filtersOpen, setFiltersOpen] = useState(false);
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [result, setResult] = useState<ActivityResult | null>(null),
    [loading, setLoading] = useState(true),
    [exporting, setExporting] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null),
    exportController = useRef<AbortController | null>(null);
  const filterCount = [
    filters.category,
    filters.action,
    filters.actor,
    filters.effectiveUser,
    filters.status,
    filters.source,
    filters.store,
  ].filter(Boolean).length;
  useEffect(() => {
    const refreshAccess = () => {
      setAccess(null);
      setResult(null);
      setDetailsId(null);
      exportController.current?.abort();
      setRevision((previous) => previous + 1);
    };
    const events = [
      "selfx:impersonation-changed",
      "selfx:permissions-changed",
      "selfx:store-changed",
      "focus",
    ];
    for (const name of events) window.addEventListener(name, refreshAccess);
    return () => {
      for (const name of events)
        window.removeEventListener(name, refreshAccess);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setAccessLoading(true);
    setAccess(null);
    setAccessError("");
    setResult(null);
    setDetailsId(null);
    setCursors([undefined]);
    getActivityAccess(token, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        if (!next.canView) {
          setAccessError(
            "You do not have permission to access these activity records.",
          );
          return;
        }
        setAccess(next);
      })
      .catch((caught) => {
        if (!controller.signal.aborted)
          setAccessError(activityErrorMessage(caught));
      })
      .finally(() => {
        if (!controller.signal.aborted) setAccessLoading(false);
      });
    return () => controller.abort();
  }, [token, revision]);
  const queryState = useMemo(() => {
    try {
      return {
        query: {
          search: filters.search,
          category: filters.category,
          action: filters.action,
          actor: filters.actor,
          effectiveUser: filters.effectiveUser,
          status: filters.status || undefined,
          source: filters.source,
          storeId:
            access?.scope.kind === "STORE"
              ? access.scope.store?.id
              : filters.store?.value,
          from: undefined,
          to: undefined,
          ...activityDateRange(filters.fromDate, filters.throughDate),
          sort: filters.sort,
          pageSize: filters.pageSize,
          cursor: cursors.at(-1),
        } satisfies ActivityQuery,
        error: "",
      };
    } catch (caught) {
      return {
        query: null,
        error:
          caught instanceof Error
            ? caught.message
            : "Choose a valid date range.",
      };
    }
  }, [filters, access, cursors]);
  useEffect(() => {
    if (!access || !queryState.query) {
      setResult(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setResult(null);
    setError("");
    const timer = setTimeout(() => {
      listActivityEvents(token, queryState.query!, controller.signal)
        .then((next) => {
          if (!controller.signal.aborted) setResult(next);
        })
        .catch((caught) => {
          if (!controller.signal.aborted) {
            setResult(null);
            setDetailsId(null);
            setError(activityErrorMessage(caught));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, access, queryState]);
  useEffect(() => {
    exportController.current?.abort();
    setExporting(false);
    setExportError("");
    return () => exportController.current?.abort();
  }, [token, access, queryState]);
  function updateFilters(change: Partial<ActivityFiltersValue>) {
    setFilters((previous) => ({ ...previous, ...change }));
    setCursors([undefined]);
    setDetailsId(null);
  }
  async function download() {
    if (!access?.canExport || !queryState.query || exporting) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExporting(true);
    setExportError("");
    try {
      const blob = await exportActivity(
        token,
        queryState.query,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob),
        anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "selfx-activity.csv";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (caught) {
      if (!controller.signal.aborted)
        setExportError(activityErrorMessage(caught));
    } finally {
      if (!controller.signal.aborted) setExporting(false);
    }
  }
  const message = accessError || queryState.error || error;
  const chips = [
    {
      key: "search",
      label: filters.search ? `Search: ${filters.search}` : "",
      clear: () => updateFilters({ search: "" }),
    },
    {
      key: "category",
      label: filters.category
        ? (access?.categories.find(
            (option) => option.value === filters.category,
          )?.label ?? filters.category)
        : "",
      clear: () => updateFilters({ category: "" }),
    },
    {
      key: "actor",
      label: filters.actor ? `Actor: ${filters.actor}` : "",
      clear: () => updateFilters({ actor: "" }),
    },
    {
      key: "effective user",
      label: filters.effectiveUser
        ? `Effective user: ${filters.effectiveUser}`
        : "",
      clear: () => updateFilters({ effectiveUser: "" }),
    },
    {
      key: "Store",
      label: filters.store?.label ?? "",
      clear: () => updateFilters({ store: null }),
    },
    {
      key: "action",
      label: filters.action
        ? (access?.actions.find((option) => option.value === filters.action)
            ?.label ?? filters.action)
        : "",
      clear: () => updateFilters({ action: "" }),
    },
    {
      key: "status",
      label: filters.status ? activityFieldLabel(filters.status) : "",
      clear: () => updateFilters({ status: "" }),
    },
    {
      key: "source",
      label: filters.source ? activityFieldLabel(filters.source) : "",
      clear: () => updateFilters({ source: "" }),
    },
    {
      key: "date range",
      label:
        filters.fromDate || filters.throughDate
          ? activityRangeLabel(filters.fromDate, filters.throughDate)
          : "",
      clear: () => updateFilters({ fromDate: "", throughDate: "" }),
    },
  ].filter((chip) => chip.label);
  return (
    <PageContainer width="wide">
      <PageHeader
        eyebrow="Workspace"
        title="Activity"
        description="Review account, Store and administration activity."
        actions={
          <div className="flex flex-wrap gap-2">
            {access ? (
              <Button
                variant="outline"
                disabled={
                  !access.canExport || loading || exporting || Boolean(message)
                }
                title={
                  !access.canExport
                    ? "You need Activity export permission."
                    : `Export up to ${access.exportLimit.toLocaleString()} matching records.`
                }
                onClick={() => void download()}
              >
                <DownloadIcon aria-hidden="true" />
                {exporting ? "Exporting…" : "Export CSV"}
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                setDetailsId(null);
                setCursors([undefined]);
                setRevision((previous) => previous + 1);
              }}
            >
              <RefreshCwIcon aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />
      {accessLoading ? <p role="status">Loading activity access…</p> : null}
      {message ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
      {exportError ? (
        <Alert variant="destructive">
          <AlertDescription>{exportError}</AlertDescription>
        </Alert>
      ) : null}
      {access ? (
        <>
          {access.scope.kind === "STORE" ? (
            <p className="text-sm text-muted-foreground">
              Activity for {access.scope.store?.name}. Only records belonging to
              this Store are included.
            </p>
          ) : null}
          <Collapsible
            className="selfx-activity-filters selfx-activity-toolbar"
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
          >
            <FilterBar
              search={
                <div className="selfx-activity-search min-w-0 flex-1">
                  <Label htmlFor="activity-search" className="sr-only">
                    Search activity
                  </Label>
                  <SearchIcon aria-hidden="true" />
                  <Input
                    id="activity-search"
                    placeholder="Search action, email, Store or request ID"
                    value={filters.search}
                    onChange={(event) =>
                      updateFilters({ search: event.target.value })
                    }
                  />
                </div>
              }
              actions={
                <>
                  <ActivityDateRange
                    fromDate={filters.fromDate}
                    throughDate={filters.throughDate}
                    onChange={updateFilters}
                  />
                  <CollapsibleTrigger
                    render={<Button variant="outline" />}
                    className="w-auto gap-2 px-3"
                  >
                    <SlidersHorizontalIcon aria-hidden="true" />
                    {filterCount ? `Filters (${filterCount})` : "Filters"}
                  </CollapsibleTrigger>
                </>
              }
            />
            {chips.length ? (
              <div
                className="selfx-activity-filter-chips"
                aria-label="Active filters"
              >
                {chips.map((chip) => (
                  <Button
                    key={chip.key}
                    variant="ghost"
                    size="xs"
                    aria-label={`Remove ${chip.key}`}
                    onClick={chip.clear}
                  >
                    {chip.label}
                    <XIcon aria-hidden="true" />
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    updateFilters({
                      ...initialActivityFilters,
                      pageSize: filters.pageSize,
                      sort: filters.sort,
                    })
                  }
                >
                  Clear all
                </Button>
              </div>
            ) : null}
            <CollapsibleContent className="pt-4">
              <ActivityFilters
                token={token}
                access={access}
                value={filters}
                onChange={updateFilters}
              />
            </CollapsibleContent>
          </Collapsible>
          <PageSection>
            <div className="selfx-activity-directory">
              <TableContainer
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">
                      Page {cursors.length}
                      {result
                        ? ` · ${result.data.length} events on this page`
                        : ""}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <SelectMenu
                        ariaLabel="Activity rows per page"
                        value={String(filters.pageSize)}
                        options={[25, 50, 100].map((size) => ({
                          value: String(size),
                          label: `${size} rows`,
                        }))}
                        onChange={(value) =>
                          updateFilters({ pageSize: Number(value) })
                        }
                      />
                      <Button
                        variant="outline"
                        disabled={loading || cursors.length <= 1}
                        onClick={() =>
                          setCursors((previous) => previous.slice(0, -1))
                        }
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        disabled={loading || !result?.pagination.nextCursor}
                        onClick={() => {
                          if (result?.pagination.nextCursor)
                            setCursors((previous) => [
                              ...previous,
                              result.pagination.nextCursor!,
                            ]);
                        }}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                }
              >
                <Table aria-label="Activity records" aria-busy={loading}>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        aria-sort={
                          filters.sort === "oldest" ? "ascending" : "descending"
                        }
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={
                            filters.sort === "newest"
                              ? "Sort timestamps oldest first"
                              : "Sort timestamps newest first"
                          }
                          onClick={() =>
                            updateFilters({
                              sort:
                                filters.sort === "newest" ? "oldest" : "newest",
                            })
                          }
                        >
                          Time
                          {filters.sort === "newest" ? (
                            <ArrowDownIcon aria-hidden="true" />
                          ) : (
                            <ArrowUpIcon aria-hidden="true" />
                          )}
                        </Button>
                      </TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Effective user</TableHead>
                      <TableHead>Store</TableHead>
                      <TableHead>IP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7}>Loading activity…</TableCell>
                      </TableRow>
                    ) : message ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          Activity records could not be loaded.
                        </TableCell>
                      </TableRow>
                    ) : !result?.data.length ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          No activity matches these filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      result.data.map((event) => (
                        <TableRow key={event.id}>
                          <TableCell className="whitespace-nowrap">
                            <div className="font-medium">
                              <RegionalDateTime
                                value={event.timestamp}
                                kind="date"
                              />
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              <RegionalDateTime
                                value={event.timestamp}
                                kind="time"
                              />
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="selfx-activity-action"
                              data-outcome={event.status}
                              aria-label={"View details: " + event.description}
                              onClick={(click) => {
                                detailTrigger.current = click.currentTarget;
                                setDetailsId(event.id);
                              }}
                            >
                              {event.description}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <span className="selfx-activity-category">
                              {access.categories.find(
                                (category) => category.value === event.category,
                              )?.label ?? activityFieldLabel(event.category)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {event.actor?.email ??
                                event.actor?.name ??
                                "Not recorded"}
                            </div>
                            {event.actor ? (
                              <div className="mt-1 text-xs text-muted-foreground">
                                {event.actor.role ??
                                  (event.actor.email
                                    ? event.actor.name
                                    : "Role not recorded")}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            {event.effectiveUser ? (
                              <>
                                <div>
                                  {event.effectiveUser.email ??
                                    event.effectiveUser.name}
                                </div>
                                {event.effectiveUser.role ? (
                                  <div className="mt-1 text-xs text-muted-foreground">
                                    {event.effectiveUser.role}
                                  </div>
                                ) : null}
                              </>
                            ) : (
                              <span className="text-muted-foreground">
                                Not recorded
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <span
                              className="selfx-activity-store"
                              title={
                                event.store ? undefined : "No Store recorded"
                              }
                            >
                              {event.store?.name ?? "—"}
                            </span>
                          </TableCell>
                          <TableCell>
                            {event.ipAddress ? (
                              <code className="selfx-activity-ip">
                                {event.ipAddress}
                              </code>
                            ) : (
                              <span
                                className="text-muted-foreground"
                                title="IP not recorded"
                              >
                                —
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
          </PageSection>
          {detailsId ? (
            <ActivityDetails
              key={detailsId}
              token={token}
              eventId={detailsId}
              storeId={queryState.query?.storeId}
              returnFocus={detailTrigger}
              onClose={() => setDetailsId(null)}
            />
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}
