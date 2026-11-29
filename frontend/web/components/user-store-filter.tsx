"use client";

import { useEffect, useState } from "react";
import { Label, SearchSelect } from "@selfx/ui";
import { listUserStores, type Paged, type StoreOption } from "@/lib/users";
import { messageFor, title } from "./user-store-picker";

const allStores = { value: "", label: "All Stores" };
const option = (store: StoreOption) => ({
  value: store.id,
  label: `${store.name}${store.status === "ACTIVE" ? "" : ` (${title(store.status)})`}`,
});

export function UserStoreFilter({
  token,
  value,
  onChange,
}: {
  token: string;
  value: StoreOption | null;
  onChange: (store: StoreOption | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState({ search: "", page: 1 });
  const [result, setResult] = useState<Paged<StoreOption> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      listUserStores(token, query)
        .then((next) => {
          if (!active) return;
          setResult((previous) => ({
            ...next,
            data:
              query.page === 1
                ? next.data
                : [
                    ...(previous?.data ?? []),
                    ...next.data.filter(
                      (store) =>
                        !previous?.data.some((item) => item.id === store.id),
                    ),
                  ],
          }));
          setError("");
        })
        .catch((caught) => {
          if (active) setError(messageFor(caught));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, query, open, revision]);
  return (
    <div>
      <Label htmlFor="user-store-filter">Store</Label>
      <SearchSelect
        id="user-store-filter"
        ariaLabel="Filter Store"
        value={value ? option(value) : allStores}
        options={[
          ...(query.search ? [] : [allStores]),
          ...(result?.data ?? []).map(option),
        ]}
        search={query.search}
        loading={loading}
        error={error}
        onOpenChange={(next) => {
          setOpen(next);
          setQuery({ search: "", page: 1 });
          setResult(null);
          setError("");
          setLoading(next);
        }}
        onSearchChange={(search) => {
          setQuery({ search, page: 1 });
          setResult(null);
          setError("");
          setLoading(true);
        }}
        onChange={(next) =>
          onChange(
            next.value
              ? (result?.data.find((store) => store.id === next.value) ?? null)
              : null,
          )
        }
        onLoadMore={
          result && result.pagination.page < result.pagination.totalPages
            ? () => {
                setLoading(true);
                setQuery((previous) => ({
                  ...previous,
                  page: previous.page + 1,
                }));
              }
            : undefined
        }
        onRetry={() => {
          setLoading(true);
          setRevision((previous) => previous + 1);
        }}
      />
    </div>
  );
}
