"use client";
import { RegionalDateTime } from "@/lib/regional-settings";
import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";
import { selfxApi } from "@/lib/api";
import { type Paged } from "@/lib/users";
import { UserError, messageFor, title } from "./user-store-picker";
type Snapshot = {
  id?: string;
  displayName?: string | null;
  email?: string;
  label?: string;
};
type Event = {
  id: string;
  action: string;
  createdAt: string;
  metadata: {
    deleted_user?: Snapshot;
    associated_users?: Snapshot[];
    deleted_store?: { name: string };
  } | null;
};
export function UserDeletionHistory({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1),
    [result, setResult] = useState<Paged<Event> | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    selfxApi<Paged<Event>>(
      `/api/v1/admin/users/deletion-history?page=${page}&pageSize=25`,
      { accessToken: token },
    )
      .then((next) => {
        if (active) {
          setResult(next);
          setError("");
        }
      })
      .catch((caught) => {
        if (active) setError(messageFor(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, page]);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>Deletion history</DialogTitle>
          <DialogDescription>
            Names and emails are retained in this history after permanent
            account deletion.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel
          tabIndex={0}
          role="region"
          aria-label="Deletion history content"
        >
          {error ? <UserError message={error} /> : null}
          {loading ? (
            <p role="status" className="py-6 text-sm text-muted-foreground">
              Loading history…
            </p>
          ) : error ? null : !result?.data.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No deletion history yet.
            </p>
          ) : (
            <Table aria-label="Deletion history records">
              <TableHeader>
                <TableRow>
                  <TableHead className="normal-case tracking-normal">
                    User details
                  </TableHead>
                  <TableHead className="normal-case tracking-normal">
                    Action
                  </TableHead>
                  <TableHead className="normal-case tracking-normal">
                    Date
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      {[
                        ...(event.metadata?.deleted_user
                          ? [event.metadata.deleted_user]
                          : []),
                        ...(event.metadata?.associated_users ?? []),
                      ].map((user, i) => (
                        <div key={`${user.id}-${i}`} className="mb-2">
                          <div>
                            {user.label ||
                              `${user.displayName || user.email || "User"} (Deleted user)`}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {user.email}
                          </div>
                        </div>
                      ))}
                      {event.metadata?.deleted_store ? (
                        <div className="text-xs">
                          Store: {event.metadata.deleted_store.name}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>{title(event.action)}</TableCell>
                    <TableCell>
                      {<RegionalDateTime value={event.createdAt} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogPanel>
        <DialogFooter>
          {result && result.pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="outline"
                disabled={loading || page <= 1}
                onClick={() => setPage((v) => v - 1)}
              >
                Previous
              </Button>
              <span className="text-sm">
                {page} / {result?.pagination.totalPages ?? 1}
              </span>
              <Button
                variant="outline"
                disabled={
                  loading || !result || page >= result.pagination.totalPages
                }
                onClick={() => setPage((v) => v + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
