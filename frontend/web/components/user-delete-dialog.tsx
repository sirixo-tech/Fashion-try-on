"use client";
import { useState } from "react";
import { LoaderCircleIcon } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogPanel,
  Input,
  Label,
} from "@selfx/ui";
import { UserError, messageFor } from "./user-store-picker";

export function UserDeleteDialog({
  name,
  email,
  description,
  onClose,
  onDelete,
}: {
  name: string;
  email: string;
  description: string;
  onClose: () => void;
  onDelete: (confirmEmail: string) => Promise<void>;
}) {
  const [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [open, setOpen] = useState(true);
  const close = () => {
    if (!busy) setOpen(false);
  };
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onDelete(confirmation);
      setOpen(false);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent size="compact" closeDisabled={busy || !open}>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {error ? <UserError message={error} /> : null}
          <div className="space-y-2">
            <Label htmlFor="delete-user-confirm">Type {email} to confirm</Label>
            <Input
              id="delete-user-confirm"
              value={confirmation}
              disabled={busy}
              autoComplete="off"
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={busy || !open} onClick={close}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            aria-busy={busy}
            disabled={
              busy ||
              !open ||
              confirmation.trim().toLowerCase() !== email.toLowerCase()
            }
            onClick={() => void remove()}
          >
            {busy ? (
              <LoaderCircleIcon
                aria-hidden="true"
                className="selfx-dialog-spinner"
              />
            ) : null}
            {busy ? "Deleting…" : "Delete user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
