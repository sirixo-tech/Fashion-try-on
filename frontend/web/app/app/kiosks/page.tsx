"use client";
import { RegionalDateTime } from "@/lib/regional-settings";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LoaderCircleIcon, PlusIcon, RefreshCwIcon } from "lucide-react";
import {
  AdminUiScope,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  ErrorState,
  Input,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
  type CurrentStoreAccess,
} from "@/lib/current-store";
import {
  changeStoreKioskState,
  listStoreKiosks,
  pairExistingStoreKiosk,
  pairStoreKiosk,
} from "@/lib/stores";
import { type KioskDevice } from "@/lib/kiosks";
import { useSession } from "@/lib/session";
import { SafeApiError } from "@/lib/api";

export default function KiosksPage() {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const [context, setContext] = useState<CurrentStoreAccess | null>(null);
  const [devices, setDevices] = useState<KioskDevice[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(false),
    [pairOpen, setPairOpen] = useState(false);
  const [pairingDevice, setPairingDevice] = useState<KioskDevice | null>(null);
  const [code, setCode] = useState(""),
    [name, setName] = useState("");
  const [pairError, setPairError] = useState("");
  const [confirmation, setConfirmation] = useState<{
    device: KioskDevice;
    action: "revoke" | "delete";
  } | null>(null);
  const [actionError, setActionError] = useState("");
  const can = (permission: string) =>
    hasStoreResourcePermission(context?.permissions ?? null, permission);
  const storeId = context?.store?.id;

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const access = await getCurrentMerchantStoreAccess(token);
      setContext(access);
      if (
        !access.store ||
        !hasStoreResourcePermission(access.permissions, "kiosks.view")
      ) {
        setDevices([]);
        setError("Store membership and kiosk viewing permission are required.");
        return;
      }
      setDevices(await listStoreKiosks(token, access.store.id));
    } catch (caught) {
      setDevices([]);
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    void load();
    const refresh = () => {
      setContext(null);
      setDevices([]);
      setPairOpen(false);
      setConfirmation(null);
      void load();
    };
    window.addEventListener("selfx:impersonation-changed", refresh);
    return () =>
      window.removeEventListener("selfx:impersonation-changed", refresh);
  }, [load]);

  async function change(
    device: KioskDevice,
    action: "revoke" | "activate" | "deactivate" | "delete",
  ) {
    if (!token || !storeId || busy) return;
    setBusy(true);
    setError("");
    setActionError("");
    try {
      await changeStoreKioskState(token, storeId, device.id, action);
      await load();
      return true;
    } catch (caught) {
      if (action === "delete" || action === "revoke")
        setActionError(messageFor(caught));
      else setError(messageFor(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function openPair(device: KioskDevice | null) {
    setPairingDevice(device);
    setCode("");
    setName(device?.displayName ?? "");
    setPairError("");
    setPairOpen(true);
  }
  async function pair() {
    if (!token || !storeId || busy) return;
    const pairingCode = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(pairingCode)) {
      setPairError("Enter the six-digit code shown on the kiosk.");
      return;
    }
    setBusy(true);
    setPairError("");
    try {
      if (pairingDevice)
        await pairExistingStoreKiosk(
          token,
          storeId,
          pairingDevice.id,
          pairingCode,
        );
      else
        await pairStoreKiosk(token, storeId, {
          pairingCode,
          displayName: name.trim(),
        });
      setPairOpen(false);
      setCode("");
      await load();
    } catch (caught) {
      setPairError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Store kiosks"
          title="Kiosks"
          description={`Connect and manage kiosks for ${context?.store?.name ?? "your Store"}.`}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={loading || busy}
                onClick={() => void load()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
              <Button
                variant="outline"
                render={<Link href="/app/kiosks/downloads" />}
              >
                Download Kiosk APK
              </Button>
              <Button
                disabled={loading || busy || !can("kiosks.pair")}
                onClick={() => openPair(null)}
              >
                <PlusIcon aria-hidden="true" />
                Pair New Kiosk
              </Button>
            </div>
          }
        />
        {error ? (
          <PageSection>
            <p role="alert" className="text-destructive">
              {error}
            </p>
          </PageSection>
        ) : null}
        <PageSection>
          {!loading && error && devices.length === 0 ? (
            <ErrorState
              title="Kiosks unavailable"
              description="Use Refresh to try loading this Store’s kiosks again."
            />
          ) : (
            <Table aria-label="Store kiosks">
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Device platform</TableHead>
                  <TableHead>Last seen</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5}>Loading kiosks…</TableCell>
                  </TableRow>
                ) : devices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>No kiosks paired yet.</TableCell>
                  </TableRow>
                ) : (
                  devices.map((device) => (
                    <TableRow key={device.id}>
                      <TableCell>{device.displayName}</TableCell>
                      <TableCell>
                        <StatusBadge status={device.status} />
                      </TableCell>
                      <TableCell>
                        {device.platform ?? "Unknown"}
                        {device.appVersion ? ` / ${device.appVersion}` : ""}
                      </TableCell>
                      <TableCell>
                        {device.lastSeenAt ? (
                          <RegionalDateTime value={device.lastSeenAt} />
                        ) : (
                          "Never"
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          {can("kiosks.configure") ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={loading || busy}
                              render={
                                <Link href={`/app/kiosks/${device.id}/edit`} />
                              }
                            >
                              Configure
                            </Button>
                          ) : null}
                          {device.status === "REVOKED" && can("kiosks.pair") ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => openPair(device)}
                            >
                              Pair again
                            </Button>
                          ) : null}
                          {device.status !== "REVOKED" &&
                          can("kiosks.update") ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void change(
                                  device,
                                  device.status === "ACTIVE"
                                    ? "deactivate"
                                    : "activate",
                                )
                              }
                            >
                              {device.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"}
                            </Button>
                          ) : null}
                          {device.status !== "REVOKED" &&
                          can("kiosks.revoke") ? (
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setActionError("");
                                setConfirmation({ device, action: "revoke" });
                              }}
                            >
                              Unpair
                            </Button>
                          ) : null}
                          {can("kiosks.revoke") ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setActionError("");
                                setConfirmation({ device, action: "delete" });
                              }}
                            >
                              Remove
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </PageSection>
        <Dialog
          open={pairOpen}
          onOpenChange={(open) => {
            if (!busy) setPairOpen(open);
          }}
        >
          <DialogContent size="compact" closeDisabled={busy}>
            <DialogHeader>
              <DialogTitle>
                {pairingDevice
                  ? `Pair ${pairingDevice.displayName} again`
                  : "Pair New Kiosk"}
              </DialogTitle>
              <DialogDescription>
                Enter the six-digit code shown on the physical kiosk. It will
                connect to {context?.store?.name}.
              </DialogDescription>
            </DialogHeader>
            <DialogPanel className="space-y-4">
              {pairError ? (
                <p role="alert" className="text-destructive">
                  {pairError}
                </p>
              ) : null}
              <div className="space-y-3">
                <Label htmlFor="pairing-code">Pairing Code</Label>
                <Input
                  id="pairing-code"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  value={code}
                  disabled={busy}
                  onChange={(event) => setCode(event.target.value)}
                />
                {!pairingDevice ? (
                  <>
                    <Label htmlFor="kiosk-name">Kiosk name</Label>
                    <Input
                      id="kiosk-name"
                      value={name}
                      maxLength={160}
                      disabled={busy}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </>
                ) : null}
              </div>
            </DialogPanel>
            <DialogFooter>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setPairOpen(false)}
              >
                Cancel
              </Button>
              <Button
                aria-busy={busy}
                disabled={
                  busy ||
                  !/^\d{6}$/.test(code) ||
                  (!pairingDevice && !name.trim())
                }
                onClick={() => void pair()}
              >
                {busy ? (
                  <LoaderCircleIcon
                    aria-hidden="true"
                    className="selfx-dialog-spinner"
                  />
                ) : null}
                {busy ? "Pairing…" : "Pair Kiosk"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog
          open={confirmation !== null}
          onOpenChange={(open) => {
            if (!open && !busy) setConfirmation(null);
          }}
        >
          <DialogContent size="compact" closeDisabled={busy}>
            <DialogHeader>
              <DialogTitle>
                {confirmation?.action === "delete"
                  ? "Remove kiosk?"
                  : "Unpair kiosk?"}
              </DialogTitle>
              <DialogDescription>
                {confirmation?.action === "delete"
                  ? "This removes the kiosk from this Store's device list and revokes its sessions. Audit history remains."
                  : "This revokes device sessions and returns the physical kiosk to its pairing screen. Its Store link and configuration are retained for re-pairing."}
              </DialogDescription>
            </DialogHeader>
            <DialogPanel>
              <p className="break-words font-medium">
                {confirmation?.device.displayName}
              </p>
              {actionError ? (
                <p role="alert" className="mt-3 text-destructive">
                  {actionError}
                </p>
              ) : null}
            </DialogPanel>
            <DialogFooter>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                aria-busy={busy}
                onClick={async () => {
                  if (
                    confirmation &&
                    (await change(confirmation.device, confirmation.action))
                  )
                    setConfirmation(null);
                }}
              >
                {busy ? (
                  <LoaderCircleIcon
                    aria-hidden="true"
                    className="selfx-dialog-spinner"
                  />
                ) : null}
                {busy
                  ? "Processing…"
                  : confirmation?.action === "delete"
                    ? "Remove"
                    : "Unpair"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageContainer>
    </AdminUiScope>
  );
}
function messageFor(error: unknown) {
  return error instanceof SafeApiError
    ? error.message
    : "Could not complete the kiosk action. Try again.";
}
