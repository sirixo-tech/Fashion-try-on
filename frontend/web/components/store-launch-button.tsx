"use client";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@selfx/ui";
import { selfxApi } from "@/lib/api";
import { useSession } from "@/lib/session";

export function StoreLaunchButton({
  accessToken,
  storeId,
  kind,
  resourceId,
  name,
  disabled = false,
}: {
  accessToken: string;
  storeId: string;
  kind: "PRODUCT" | "COLLECTION";
  resourceId: string;
  name: string;
  disabled?: boolean;
}) {
  const session = useSession();
  const actorId = session.user?.id;
  const token = useRef(accessToken);
  token.current = accessToken;
  const request = useRef(0);
  const [announced, setAnnounced] = useState(false),
    [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false),
    [open, setOpen] = useState(false),
    [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const path = `/admin/stores/${storeId}/customer-launches`;
  useEffect(() => {
    const epoch = ++request.current;
    setOpen(false);
    setBusy(false);
    setLoaded(false);
    setAnnounced(false);
    setError("");
    void selfxApi<{ announced: boolean }>(
      `${path}?kind=${kind}&resourceId=${encodeURIComponent(resourceId)}`,
      { accessToken: token.current },
    )
      .then((result) => {
        if (request.current === epoch) {
          setAnnounced(result.announced);
          setLoaded(true);
        }
      })
      .catch((caught) => {
        if (request.current === epoch)
          setError(
            caught instanceof Error
              ? caught.message
              : "Launch status could not be loaded.",
          );
      });
    return () => {
      ++request.current;
    };
  }, [path, kind, resourceId, actorId, revision]);
  async function announce() {
    if (busy || disabled || announced) return;
    const epoch = request.current;
    setBusy(true);
    setError("");
    try {
      await selfxApi(path, {
        accessToken: token.current,
        method: "POST",
        body: JSON.stringify({ kind, resourceId }),
      });
      if (epoch === request.current) {
        setAnnounced(true);
        setOpen(false);
      }
    } catch (caught) {
      if (epoch === request.current)
        setError(
          caught instanceof Error
            ? caught.message
            : "Launch could not be announced. Please retry.",
        );
    } finally {
      if (epoch === request.current) setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={disabled || busy || announced || (!loaded && !error)}
        title={
          disabled
            ? "Save active product or collection changes before announcing."
            : undefined
        }
        onClick={() =>
          loaded ? setOpen(true) : setRevision((value) => value + 1)
        }
      >
        {announced
          ? "Launch announced"
          : !loaded && error
            ? "Retry launch status"
            : !loaded
              ? "Loading launch status…"
              : "Announce launch"}
      </Button>
      {error && !open && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
      >
        <DialogContent size="compact">
          <DialogHeader>
            <DialogTitle>Announce {name}?</DialogTitle>
            <DialogDescription>
              Notify followers who have enabled notifications about this saved{" "}
              {kind === "PRODUCT" ? "product" : "collection"}. This launch can
              be announced once.
              {kind === "COLLECTION"
                ? " The alert opens your Store’s products in the mobile app."
                : " The alert opens this product in the mobile app."}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy || disabled}
              onClick={() => void announce()}
            >
              {busy ? "Announcing…" : "Notify followers"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
