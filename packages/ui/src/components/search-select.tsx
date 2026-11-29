"use client";

import { Combobox } from "@base-ui/react/combobox";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { useAdminUiScope } from "../theme/admin-ui-scope";

export type SearchSelectOption = { value: string; label: string };

/** Remote searchable selection; the caller owns search and incremental loading. */
export function SearchSelect({
  id,
  ariaLabel,
  value,
  options,
  search,
  loading,
  error,
  onOpenChange,
  onChange,
  onSearchChange,
  onLoadMore,
  onRetry,
}: {
  id?: string;
  ariaLabel: string;
  value: SearchSelectOption;
  options: SearchSelectOption[];
  search: string;
  loading: boolean;
  error: string;
  onOpenChange: (open: boolean) => void;
  onChange: (option: SearchSelectOption) => void;
  onSearchChange: (search: string) => void;
  onLoadMore?: () => void;
  onRetry: () => void;
}) {
  const adminScope = useAdminUiScope();
  return (
    <Combobox.Root
      items={options}
      value={value}
      inputValue={search}
      filter={null}
      isItemEqualToValue={(item, selected) => item.value === selected.value}
      onOpenChange={onOpenChange}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
      onInputValueChange={(next, details) => {
        if (
          details.reason === "input-change" ||
          details.reason === "input-clear"
        )
          onSearchChange(next);
      }}
    >
      <Combobox.Trigger
        data-slot="select-trigger"
        id={id}
        aria-label={ariaLabel}
        render={
          <Button
            variant="outline"
            className="w-full justify-between font-normal"
          />
        }
      >
        <span className="truncate">
          <Combobox.Value />
        </span>
        <ChevronDownIcon aria-hidden="true" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner
          side="bottom"
          align="start"
          sideOffset={4}
          className="isolate z-50 outline-none"
        >
          <Combobox.Popup
            aria-label={ariaLabel}
            data-selfx-admin-ui={adminScope}
            data-slot="search-select-popup"
            className="max-h-(--available-height) w-(--anchor-width) overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md outline-none"
          >
            <div className="p-1">
              <Combobox.Input
                render={<Input />}
                aria-label={`Search ${ariaLabel}`}
                placeholder="Search Stores"
              />
            </div>
            <Combobox.List
              className="max-h-60 overflow-y-auto"
              aria-busy={loading}
            >
              {(option: SearchSelectOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className="cursor-default rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-medium"
                >
                  {option.label}
                </Combobox.Item>
              )}
            </Combobox.List>
            {options.length === 0 && !loading && !error ? (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                No Stores found.
              </p>
            ) : null}
            {loading ? (
              <p
                role="status"
                className="px-3 py-2 text-sm text-muted-foreground"
              >
                Loading Stores…
              </p>
            ) : null}
            {error ? (
              <div className="p-2">
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
                <Button variant="ghost" onClick={onRetry}>
                  Retry
                </Button>
              </div>
            ) : null}
            {onLoadMore && !error ? (
              <Button
                variant="ghost"
                className="w-full"
                disabled={loading}
                onClick={onLoadMore}
              >
                Load more Stores
              </Button>
            ) : null}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
