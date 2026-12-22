"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreHorizontalIcon,
} from "lucide-react";

import { cn } from "@selfx/ui/lib/utils";
import { Button, buttonVariants } from "./button";

function Pagination({ className, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      aria-label="pagination"
      data-slot="pagination"
      className={cn("mx-auto flex w-full justify-center", className)}
      {...props}
    />
  );
}

function PaginationContent({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn("flex flex-row items-center gap-1", className)}
      {...props}
    />
  );
}

function PaginationItem(props: ComponentProps<"li">) {
  return <li data-slot="pagination-item" {...props} />;
}

function PaginationLink({
  className,
  isActive,
  ...props
}: ComponentProps<"a"> & { isActive?: boolean }) {
  return (
    <a
      aria-current={isActive ? "page" : undefined}
      data-active={isActive || undefined}
      data-slot="pagination-link"
      className={cn(
        buttonVariants({
          variant: isActive ? "outline" : "ghost",
          size: "icon-sm",
        }),
        className,
      )}
      {...props}
    />
  );
}

function PaginationPrevious({
  className,
  children = "Previous",
  ...props
}: ComponentProps<"a">) {
  return (
    <a
      aria-label="Go to previous page"
      data-slot="pagination-previous"
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "gap-1 px-2.5 sm:pl-2.5 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <ChevronLeftIcon aria-hidden="true" />
      <span>{children}</span>
    </a>
  );
}

function PaginationNext({
  className,
  children = "Next",
  ...props
}: ComponentProps<"a">) {
  return (
    <a
      aria-label="Go to next page"
      data-slot="pagination-next"
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "gap-1 px-2.5 sm:pr-2.5 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      <ChevronRightIcon aria-hidden="true" />
    </a>
  );
}

function PaginationEllipsis({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      className={cn("flex size-7 items-center justify-center", className)}
      {...props}
    >
      <MoreHorizontalIcon className="size-4" />
      <span className="sr-only">More pages</span>
    </span>
  );
}

type DataPaginationProps = {
  page: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  itemLabel?: string;
  disabled?: boolean;
  hasNextPage?: boolean;
  onPageChange: (page: number) => void;
  previousLabel?: string;
  nextLabel?: string;
  controls?: ReactNode;
  summary?: ReactNode;
  className?: string;
};

function DataPagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = "items",
  disabled = false,
  hasNextPage,
  onPageChange,
  previousLabel = "Previous",
  nextLabel = "Next",
  controls,
  summary,
  className,
}: DataPaginationProps) {
  const pages = totalPages === undefined ? null : Math.max(1, totalPages);
  const canGoNext = hasNextPage ?? (pages !== null && page < pages);
  const pageNumbers = pages === null ? [page] : paginationPages(page, pages);
  const start = totalItems && pageSize ? (page - 1) * pageSize + 1 : 0;
  const end = totalItems && pageSize ? Math.min(page * pageSize, totalItems) : 0;

  return (
    <nav aria-label="Pagination" className={cn("flex w-full flex-wrap items-center justify-between gap-3 text-sm", className)}>
      <span className="text-muted-foreground">
        {summary ?? (totalItems !== undefined && pageSize !== undefined
          ? `Showing ${start} to ${end} of ${totalItems} ${itemLabel}`
          : totalItems !== undefined
            ? `${totalItems} ${itemLabel} · Page ${page}`
            : `Page ${page}`)}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {controls}
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          <Button type="button" variant="ghost" aria-label={previousLabel} disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeftIcon aria-hidden="true" /> Previous
          </Button>
          {pageNumbers.map((item, index) => item === "ellipsis" ? (
            <PaginationEllipsis key={`ellipsis-${index}`} className="hidden sm:flex" />
          ) : (
            <Button
              key={item}
              type="button"
              size="icon"
              variant={item === page ? "default" : "ghost"}
              className={item === page ? "" : "hidden sm:inline-flex"}
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
              disabled={disabled}
              onClick={() => { if (item !== page) onPageChange(item); }}
            >
              {item}
            </Button>
          ))}
          <Button type="button" variant="ghost" aria-label={nextLabel} disabled={disabled || !canGoNext} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  );
}

function paginationPages(page: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const shown = [...new Set([1, totalPages, page - 1, page, page + 1])]
    .filter((item) => item >= 1 && item <= totalPages)
    .sort((left, right) => left - right);
  return shown.flatMap((item, index) => {
    const previous = shown[index - 1];
    return previous !== undefined && item - previous > 1 ? ["ellipsis", item] : [item];
  });
}

export {
  DataPagination,
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
