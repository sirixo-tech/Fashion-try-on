"use client";
import { useEffect, useState } from "react";
import {
  Button,
  Input,
  Label,
  SearchSelect,
  SelectMenu,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  type SearchSelectOption,
} from "@selfx/ui";
import {
  listActivityStores,
  activityErrorMessage,
  type ActivityAccess,
  type ActivityStatus,
} from "@/lib/activity";

export type ActivityFiltersValue = {
  search: string;
  category: string;
  action: string;
  actor: string;
  effectiveUser: string;
  status: ActivityStatus | "";
  source: string;
  fromDate: string;
  throughDate: string;
  store: SearchSelectOption | null;
  sort: "newest" | "oldest";
  pageSize: number;
};
export const initialActivityFilters: ActivityFiltersValue = {
  search: "",
  category: "",
  action: "",
  actor: "",
  effectiveUser: "",
  status: "",
  source: "",
  fromDate: "",
  throughDate: "",
  store: null,
  sort: "newest",
  pageSize: 25,
};

function ActivityStoreFilter({
  token,
  value,
  onChange,
}: {
  token: string;
  value: SearchSelectOption | null;
  onChange: (value: SearchSelectOption | null) => void;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState({ page: 1, search: "" });
  const [options, setOptions] = useState<SearchSelectOption[]>([]),
    [hasMore, setHasMore] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      listActivityStores(token, query.page, query.search, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          const next = result.data.map((store) => ({
            value: store.id,
            label: store.name,
          }));
          setOptions((previous) =>
            query.page === 1
              ? next
              : [
                  ...previous,
                  ...next.filter(
                    (item) => !previous.some((old) => old.value === item.value),
                  ),
                ],
          );
          setHasMore(result.pagination.page < result.pagination.totalPages);
          setError("");
        })
        .catch((caught) => {
          if (!controller.signal.aborted)
            setError(activityErrorMessage(caught));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, open, query, revision]);
  const reset = (search: string) => {
    setQuery({ page: 1, search });
    setOptions([]);
    setError("");
    setLoading(true);
    setHasMore(false);
  };
  return (
    <div>
      <Label htmlFor="activity-store">Store</Label>
      <SearchSelect
        id="activity-store"
        ariaLabel="Filter activity Store"
        value={value ?? { value: "", label: "All Stores" }}
        options={[
          ...(query.search ? [] : [{ value: "", label: "All Stores" }]),
          ...options,
        ]}
        search={query.search}
        loading={loading}
        error={error}
        onOpenChange={(next) => {
          setOpen(next);
          reset("");
          if (!next) setLoading(false);
        }}
        onSearchChange={reset}
        onChange={(next) => onChange(next.value ? next : null)}
        onLoadMore={
          hasMore
            ? () => {
                setLoading(true);
                setQuery((previous) => ({
                  ...previous,
                  page: previous.page + 1,
                }));
              }
            : undefined
        }
        onRetry={() => setRevision((previous) => previous + 1)}
      />
    </div>
  );
}

export function ActivityFilters({
  token,
  access,
  value,
  onChange,
}: {
  token: string;
  access: ActivityAccess;
  value: ActivityFiltersValue;
  onChange: (change: Partial<ActivityFiltersValue>) => void;
}) {
  return (
    <div className="selfx-activity-filter-fields grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-2 xl:grid-cols-4">
      {access.categories.length ? (
        <div>
          <Label htmlFor="activity-category">Category</Label>
          <SelectMenu
            id="activity-category"
            ariaLabel="Activity category"
            value={value.category}
            options={[
              { value: "", label: "All categories" },
              ...access.categories,
            ]}
            onChange={(category) => onChange({ category })}
          />
        </div>
      ) : null}
      <div>
        <Label htmlFor="activity-actor">Actor email</Label>
        <Input
          id="activity-actor"
          placeholder="Name or email"
          value={value.actor}
          onChange={(event) => onChange({ actor: event.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="activity-effective-user">Effective user email</Label>
        <Input
          id="activity-effective-user"
          placeholder="Recorded effective user"
          value={value.effectiveUser}
          onChange={(event) => onChange({ effectiveUser: event.target.value })}
        />
      </div>
      {access.canFilterStores ? (
        <ActivityStoreFilter
          token={token}
          value={value.store}
          onChange={(store) => onChange({ store })}
        />
      ) : null}
      <Collapsible
        className="col-span-full"
        defaultOpen={Boolean(value.action || value.status || value.source)}
      >
        <CollapsibleTrigger
          render={<Button variant="ghost" size="sm" />}
          className="w-fit border-0 bg-transparent px-0 text-muted-foreground shadow-none"
        >
          Additional filters
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="grid grid-cols-1 gap-4 pt-3 md:grid-cols-3">
            <div>
              <Label htmlFor="activity-action">Action</Label>
              <SelectMenu
                id="activity-action"
                ariaLabel="Activity action"
                value={value.action}
                options={[
                  { value: "", label: "All actions" },
                  ...access.actions,
                ]}
                onChange={(action) => onChange({ action })}
              />
            </div>
            {access.statuses.length ? (
              <div>
                <Label htmlFor="activity-status">Event status</Label>
                <SelectMenu
                  id="activity-status"
                  ariaLabel="Activity event status"
                  value={value.status}
                  options={[
                    { value: "", label: "All statuses" },
                    ...access.statuses,
                  ]}
                  onChange={(status) =>
                    onChange({ status: status as ActivityStatus | "" })
                  }
                />
              </div>
            ) : null}
            {access.sources.length ? (
              <div>
                <Label htmlFor="activity-source">Source</Label>
                <SelectMenu
                  id="activity-source"
                  ariaLabel="Activity source"
                  value={value.source}
                  options={[
                    { value: "", label: "All sources" },
                    ...access.sources,
                  ]}
                  onChange={(source) => onChange({ source })}
                />
              </div>
            ) : null}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
