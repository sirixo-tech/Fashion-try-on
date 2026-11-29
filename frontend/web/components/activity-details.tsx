"use client";
import { useEffect, useState, type RefObject } from "react";
import {
  Alert,
  AlertDescription,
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
import {
  getActivityEvent,
  activityErrorMessage,
  type ActivityDetail,
} from "@/lib/activity";
import {
  activityFieldLabel,
  activityValue,
  safeActivityMetadata,
} from "@/lib/activity-display";
import { RegionalDateTime } from "@/lib/regional-settings";

export function ActivityDetails({
  token,
  eventId,
  storeId,
  returnFocus,
  onClose,
}: {
  token: string;
  eventId: string;
  storeId?: string;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const [event, setEvent] = useState<ActivityDetail | null>(null),
    [error, setError] = useState("");
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setEvent(null);
    setError("");
    getActivityEvent(token, eventId, storeId, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setEvent(next);
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setError(activityErrorMessage(caught));
      });
    return () => controller.abort();
  }, [token, eventId, storeId]);
  const metadata = safeActivityMetadata(event?.metadata);
  const before =
    metadata.before &&
    typeof metadata.before === "object" &&
    !Array.isArray(metadata.before)
      ? (metadata.before as Record<string, unknown>)
      : {};
  const after =
    metadata.after &&
    typeof metadata.after === "object" &&
    !Array.isArray(metadata.after)
      ? (metadata.after as Record<string, unknown>)
      : {};
  const changed = [
    ...new Set([...Object.keys(before), ...Object.keys(after)]),
  ].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
  const extra = Object.entries(metadata).filter(
    ([key]) => !["before", "after", "changes"].includes(key),
  );
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        finalFocus={returnFocus}
        size="wide"
        className="selfx-activity-details"
      >
        <DialogHeader>
          <DialogTitle>{event?.description ?? "Activity details"}</DialogTitle>
          <DialogDescription>
            Recorded information for this audit event.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel
          className="space-y-4"
          tabIndex={0}
          role="region"
          aria-label="Activity details content"
        >
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : !event ? (
            <p role="status">Loading activity details…</p>
          ) : (
            <>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                {[
                  ["Event ID", event.id],
                  ["Action", event.action],
                  ["Category", activityFieldLabel(event.category)],
                  [
                    "Actor",
                    event.actor
                      ? [event.actor.name, event.actor.email]
                          .filter(Boolean)
                          .join(" · ")
                      : null,
                  ],
                  ["Actor role at event time", event.actor?.role],
                  [
                    "Target",
                    [
                      event.target.label ??
                        activityFieldLabel(event.target.type),
                      event.target.id,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  ],
                  ["Store", event.store?.name],
                  [
                    "Source",
                    event.source ? activityFieldLabel(event.source) : null,
                  ],
                  ["Event status", activityFieldLabel(event.status)],
                  ["Request ID", event.requestId],
                  ["IP address", event.ipAddress],
                  [
                    "Effective user",
                    event.effectiveUser
                      ? [event.effectiveUser.name, event.effectiveUser.email]
                          .filter(Boolean)
                          .join(" · ")
                      : null,
                  ],
                  [
                    "Effective role during impersonation",
                    event.impersonation?.effectiveRole,
                  ],
                  ["Impersonated Store ID", event.impersonation?.storeId],
                  ["Failure reason", event.failureReason],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 break-words">{activityValue(value)}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-xs text-muted-foreground">Timestamp</dt>
                  <dd className="mt-1">
                    <RegionalDateTime value={event.timestamp} />
                  </dd>
                </div>
              </dl>
              {changed.length ? (
                <section className="min-w-0 border-t pt-4">
                  <h3 className="mb-2 font-medium">Changes</h3>
                  <Table aria-label="Recorded changes">
                    <TableHeader>
                      <TableRow>
                        {["Field", "Before", "After"].map((label) => (
                          <TableHead
                            key={label}
                            className="normal-case tracking-normal"
                          >
                            {label}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {changed.map((key) => (
                        <TableRow key={key}>
                          <TableCell>{activityFieldLabel(key)}</TableCell>
                          <TableCell className="whitespace-pre-wrap break-words">
                            {activityValue(before[key])}
                          </TableCell>
                          <TableCell className="whitespace-pre-wrap break-words">
                            {activityValue(after[key])}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </section>
              ) : null}
              {extra.length ? (
                <section className="border-t pt-4">
                  <h3 className="mb-3 font-medium">Additional information</h3>
                  <dl className="space-y-3">
                    {extra.map(([key, value]) => (
                      <div key={key}>
                        <dt className="text-xs text-muted-foreground">
                          {activityFieldLabel(key)}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words">
                          {activityValue(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}
            </>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="ghost"
            aria-label="Close details"
            onClick={() => setOpen(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
