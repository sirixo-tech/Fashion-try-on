"use client";
import { RegionalDateTime } from "@/lib/regional-settings";
import { storeResourcePermissions } from "@/lib/current-store";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  Clock3Icon,
  CoinsIcon,
  CreditCardIcon,
  GlobeIcon,
  ImageIcon,
  LoaderCircleIcon,
  MailIcon,
  MapPinIcon,
  MonitorIcon,
  PackageIcon,
  PhoneIcon,
  PlusIcon,
  RefreshCwIcon,
  SettingsIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UploadIcon,
  VideoIcon,
} from "lucide-react";

import {
  Button,
  AdminUiScope,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Input,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  PageSection,
  Progress,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";

import { SafeApiError } from "@/lib/api";
import { StoreTryOnUsage } from "@/components/store-try-on-usage";
import { StoreAdminAccounts } from "@/components/store-admin-accounts";
import { PostpaidBillingSummary } from "@/components/postpaid-billing-summary";
import {
  getCurrentPlatformAccess,
  type CurrentPlatformAccess,
} from "@/lib/access-control";
import {
  type KioskConfiguration,
  type KioskConfigurationAssetType,
  type KioskConfigurationUpdateInput,
  type KioskDevice,
} from "@/lib/kiosks";
import { useSession } from "@/lib/session";
import {
  activateStore,
  deactivateStore,
  getEffectiveStorePermissions,
  getStore,
  getStoreCreditDiagnostics,
  getStoreKioskConfiguration,
  getStoreVirtualTryOnSettings,
  pairStoreKiosk,
  createStoreKioskConfigurationAssetUploadIntent,
  updateStore,
  updateStoreKioskConfiguration,
  updateStoreVirtualTryOnSettings,
  type AdminStoreDetail,
  type StoreCreditDiagnostics,
  type StoreInput,
  type StoreTryOnCapability,
  type StoreVirtualTryOnSettings,
} from "@/lib/stores";

const lowCreditThreshold = 20;

export default function StoreDashboardPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = params.storeId;
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [store, setStore] = useState<AdminStoreDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storeTryOnSettings, setStoreTryOnSettings] =
    useState<StoreVirtualTryOnSettings | null>(null);
  const [effectivePermissions, setEffectivePermissions] = useState<string[]>(
    [],
  );
  const [platformBypass, setPlatformBypass] = useState(false);
  const [resourcePermissions, setResourcePermissions] = useState<string[]>([]);
  const [canViewPayments, setCanViewPayments] = useState(false);
  const [canViewUsage, setCanViewUsage] = useState(false);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [creditDiagnostics, setCreditDiagnostics] =
    useState<StoreCreditDiagnostics | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingStoreTryOnSettings, setSavingStoreTryOnSettings] =
    useState(false);
  const [configurationDevice, setConfigurationDevice] =
    useState<KioskDevice | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [
        nextStore,
        nextEffectivePermissions,
        nextStoreTryOnSettings,
        nextPlatformAccess,
      ] = await Promise.all([
        getStore(accessToken, storeId),
        getEffectiveStorePermissions(accessToken, storeId),
        getStoreVirtualTryOnSettings(accessToken, storeId),
        getCurrentPlatformAccess(accessToken).catch(
          (): CurrentPlatformAccess => ({
            isSuperadmin: false,
            permissions: [],
          }),
        ),
      ]);
      const nextEffectivePermissionCodes = nextEffectivePermissions.permissions;
      setStore(nextStore);
      setStoreTryOnSettings(nextStoreTryOnSettings);
      setEffectivePermissions(nextEffectivePermissionCodes);
      setResourcePermissions(
        storeResourcePermissions(nextEffectivePermissions),
      );
      setPlatformBypass(nextEffectivePermissions.platformBypass);
      setCanViewPayments(nextEffectivePermissions.paymentAccess?.view === true);
      setIsSuperadmin(nextPlatformAccess.isSuperadmin);
      setCanViewUsage(
        nextPlatformAccess.isSuperadmin ||
          nextPlatformAccess.permissions.includes("USAGE_VIEW") ||
          ((nextEffectivePermissions.platformBypass ||
            nextEffectivePermissionCodes.includes("analytics.view")) &&
            nextEffectivePermissions.featureKeys.includes("ANALYTICS")),
      );
      setCreditDiagnostics(
        await getStoreCreditDiagnostics(accessToken, storeId).catch(() => null),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [accessToken, storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const kiosks = store?.kiosks.data ?? [];
  const can = useCallback(
    (permission: string) =>
      permission === "products.manage" || permission.startsWith("kiosks.")
        ? resourcePermissions.includes(permission)
        : effectivePermissions.includes(permission),
    [effectivePermissions, resourcePermissions],
  );
  const canPairKiosks = can("kiosks.pair");
  const canConfigureKiosks = can("kiosks.configure");
  const canUpdateStore = can("stores.update");
  const currentPricingPlan = store?.subscription?.subscription?.pricingPlan;
  const postpaid = store?.subscription?.postpaid;
  const availableCredits =
    creditDiagnostics?.availableCredits ??
    store?.subscription?.availableCredits ??
    null;
  const consumedCredits = creditDiagnostics?.totals.consumedCredits ?? null;
  const totalCredits =
    consumedCredits == null || availableCredits == null
      ? null
      : consumedCredits + availableCredits;
  const creditUsagePercent =
    totalCredits && consumedCredits != null
      ? Math.round((consumedCredits / totalCredits) * 100)
      : 0;
  const creditHealth = creditHealthFor(availableCredits);
  const location = store ? storeLocation(store) : "";
  const activeKioskShare =
    store && store.totalKiosks > 0
      ? Math.round((store.activeKiosks / store.totalKiosks) * 100)
      : 0;
  const garmentPreviewControlDisabled =
    !canUpdateStore ||
    savingStoreTryOnSettings ||
    !storeTryOnSettings?.garmentTryOnEnabled ||
    !storeTryOnSettings?.platformGarmentPreviewEnabled ||
    !storeTryOnSettings.storeHasGarmentPreviewPermission;

  if (!store || store.id !== storeId) {
    return (
      <AdminUiScope>
        <PageContainer width="wide">
          <PageHeader
            title="Store"
            actions={
              <Button render={<Link href="/app/stores" />} variant="outline">
                <ArrowLeftIcon aria-hidden="true" />
                Stores
              </Button>
            }
          />
          {loading ? (
            <LoadingState label="Loading Store details" />
          ) : (
            <ErrorState
              title="Store details unavailable"
              description={error ?? "This Store could not be loaded."}
              action={{ label: "Retry", onClick: () => void load() }}
            />
          )}
        </PageContainer>
      </AdminUiScope>
    );
  }

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Store Dashboard"
          title={store?.name ?? "Store"}
          description={
            store
              ? location || "Store operations and kiosk runtime settings."
              : "Store operations and kiosk runtime settings."
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button render={<Link href="/app/stores" />} variant="outline">
                <ArrowLeftIcon aria-hidden="true" />
                Stores
              </Button>
              <Button
                variant="outline"
                disabled={loading}
                onClick={() => void load()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
              {resourcePermissions.includes("stores.view") ? (
                <Button
                  render={<Link href={`/app/stores/${storeId}/products`} />}
                  variant="outline"
                >
                  <PackageIcon aria-hidden="true" />
                  Products
                </Button>
              ) : null}
              <Button
                render={<Link href={`/app/stores/${storeId}/shopping`} />}
                variant="outline"
              >
                Orders &amp; Tax
              </Button>
              {canViewPayments && (
                <Button
                  render={<Link href={`/app/stores/${storeId}/payments`} />}
                  variant="outline"
                >
                  Payments
                </Button>
              )}
              {canPairKiosks ? (
                <Button
                  onClick={() => setPairOpen(true)}
                  disabled={!store || !canPairKiosks}
                >
                  <PlusIcon aria-hidden="true" />
                  Pair Kiosk
                </Button>
              ) : null}
            </div>
          }
          status={
            store ? (
              <StatusBadge status={store.status} label={store.status} />
            ) : null
          }
        />

        {error ? (
          <PageSection>
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <ShieldAlertIcon size={18} aria-hidden="true" />
              {error}
            </div>
          </PageSection>
        ) : null}
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Refreshing Store details…
          </p>
        ) : null}

        <PageSection>
          <div className="selfx-store-metrics grid grid-cols-2 gap-4 xl:grid-cols-5">
            {can("kiosks.view") ? (
              <>
                <MetricCard
                  label="Total Kiosks"
                  value={store?.totalKiosks ?? 0}
                  icon={<MonitorIcon size={18} aria-hidden="true" />}
                  caption="Paired devices"
                />
                <MetricCard
                  label="Active Kiosks"
                  value={store?.activeKiosks ?? 0}
                  icon={<ActivityIcon size={18} aria-hidden="true" />}
                  caption={`${activeKioskShare}% fleet active`}
                />
                <MetricCard
                  label="Last Activity"
                  value={
                    <span className="text-sm font-medium">
                      {formatDate(store?.lastActivityAt ?? null)}
                    </span>
                  }
                  icon={<Clock3Icon size={18} aria-hidden="true" />}
                  caption="Most recent kiosk signal"
                />
              </>
            ) : null}
            <MetricCard
              label="Try-On Credits"
              value={postpaid?.billableCredits ?? availableCredits ?? 0}
              icon={<CoinsIcon size={18} aria-hidden="true" />}
              caption={
                postpaid
                  ? "Successful credits this cycle · no limit"
                  : creditStatusCaption(creditHealth, currentPricingPlan?.name)
              }
            />
            {can("kiosks.configure") ? (
              <MetricCard
                label="Configuration"
                value={kiosks.length}
                icon={<SettingsIcon size={18} aria-hidden="true" />}
                caption="Kiosks ready to manage"
              />
            ) : null}
          </div>
        </PageSection>

        <PageSection>
          {postpaid ? (
            <PostpaidBillingSummary summary={postpaid} />
          ) : (
            <div className="selfx-store-plan border-y py-5">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border bg-muted/35 p-2 text-primary">
                  <CreditCardIcon size={18} aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Plan usage</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Store-wide credits are shared by Shopify, kiosks and public
                    Try-On channels.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <PlanInfoTile
                  label="Current plan"
                  value={currentPricingPlan?.name ?? "Trial"}
                  caption={
                    <>
                      Period ends{" "}
                      {formatDate(
                        store?.subscription?.subscription?.currentPeriodEnd ??
                          null,
                      )}
                    </>
                  }
                />
                <PlanInfoTile
                  label="Total allocation"
                  value={totalCredits == null ? "-" : String(totalCredits)}
                  caption="Credits granted to this Store"
                />
                <PlanInfoTile
                  label="Consumed"
                  value={
                    consumedCredits == null ? "-" : String(consumedCredits)
                  }
                  caption="Try-On credits used"
                />
                <PlanInfoTile
                  label="Remaining"
                  value={
                    availableCredits == null ? "-" : String(availableCredits)
                  }
                  caption="Available across all channels"
                />
              </div>

              {totalCredits != null ? (
                <div className="mt-5 border-t pt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">Credit consumption</span>
                    <span className="text-muted-foreground">
                      {consumedCredits} of {totalCredits} used,{" "}
                      {availableCredits} remaining
                    </span>
                  </div>
                  <Progress
                    value={creditUsagePercent}
                    tone={creditHealth === "EMPTY" ? "danger" : "default"}
                    aria-label="Credit consumption"
                  />
                </div>
              ) : null}

              <CreditStatusNotice health={creditHealth} />
            </div>
          )}
        </PageSection>

        {store?.id === storeId && accessToken && canViewUsage ? (
          <StoreTryOnUsage
            key={storeId}
            accessToken={accessToken}
            storeId={storeId}
            currentPeriodStart={
              store.subscription?.subscription?.currentPeriodStart
            }
            currentPeriodEnd={
              store.subscription?.subscription?.currentPeriodEnd
            }
          />
        ) : null}

        <PageSection>
          <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.55fr)]">
            {can("kiosks.view") ? (
              <TableContainer
                title="Store Kiosks"
                description="Kiosks assigned to this Store. Configuration remains attached to each kiosk device."
              >
                <Table aria-label="Store kiosks">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Device</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Platform</TableHead>
                      <TableHead>Config</TableHead>
                      <TableHead>Last Seen</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={6}>
                          Loading Store kiosks...
                        </TableCell>
                      </TableRow>
                    ) : kiosks.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6}>
                          <div className="flex items-center gap-3 py-8 text-muted-foreground">
                            <MonitorIcon size={20} aria-hidden="true" />
                            No kiosks are paired to this Store yet.
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      kiosks.map((device) => (
                        <TableRow key={device.id}>
                          <TableCell>
                            <div className="font-medium">
                              {device.displayName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {device.id}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              status={device.status}
                              label={device.status}
                            />
                          </TableCell>
                          <TableCell>
                            {device.platform ?? "Unknown"}
                            {device.appVersion ? ` / ${device.appVersion}` : ""}
                          </TableCell>
                          <TableCell>
                            v{device.latestConfigurationVersion}
                          </TableCell>
                          <TableCell>{formatDate(device.lastSeenAt)}</TableCell>
                          <TableCell className="text-right">
                            {canConfigureKiosks ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setConfigurationDevice(device)}
                              >
                                <SettingsIcon aria-hidden="true" />
                                Manage
                              </Button>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                -
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : null}

            <div className="selfx-store-settings min-w-0 border-t pt-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
              {store ? (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold">
                          Store Settings
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Store profile and runtime preferences.
                        </p>
                      </div>
                      <StatusBadge status={store.status} label={store.status} />
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <StoreInfoRow
                      icon={<MapPinIcon size={16} aria-hidden="true" />}
                      label="Store URL"
                      value={`/${store.slug}`}
                    />
                    <StoreInfoRow
                      icon={<MailIcon size={16} aria-hidden="true" />}
                      label="Contact"
                      value={store.contactEmail ?? "-"}
                    />
                    <StoreInfoRow
                      icon={<PhoneIcon size={16} aria-hidden="true" />}
                      label="Phone"
                      value={store.contactPhone ?? "-"}
                    />
                    <StoreInfoRow
                      icon={<GlobeIcon size={16} aria-hidden="true" />}
                      label="Website"
                      value={store.website ?? "-"}
                    />
                    <StoreInfoRow
                      icon={<Clock3Icon size={16} aria-hidden="true" />}
                      label="Timezone"
                      value={store.timezone}
                    />
                  </div>

                  {storeTryOnSettings ? (
                    <div className="space-y-3">
                      <div className="border-t pt-4">
                        <div className="mb-3">
                          <div className="text-sm font-semibold">
                            Try-On Capabilities
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Choose which customer Try-On flows this Store
                            offers.
                          </p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <TryOnCapabilityToggle
                            label="Garment Try-On"
                            caption="Clothing catalog and garment generation."
                            checked={storeTryOnSettings.garmentTryOnEnabled}
                            disabled={
                              !canUpdateStore || savingStoreTryOnSettings
                            }
                            onChange={(checked) =>
                              void updateStoreTryOnCapability(
                                "GARMENT_TRY_ON",
                                checked,
                              )
                            }
                          />
                          <TryOnCapabilityToggle
                            label="Jewellery Try-On"
                            caption="Rings, bracelets, necklaces and earrings."
                            checked={storeTryOnSettings.jewelleryTryOnEnabled}
                            disabled={
                              !canUpdateStore || savingStoreTryOnSettings
                            }
                            onChange={(checked) =>
                              void updateStoreTryOnCapability(
                                "JEWELLERY_TRY_ON",
                                checked,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="border-t pt-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold">
                              Captured Garment Preview
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Show the extracted garment preview after a garment
                              is photographed.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            aria-label="Captured Garment Preview"
                            className="mt-1 size-4"
                            checked={
                              storeTryOnSettings.storeGarmentPreviewEnabled &&
                              storeTryOnSettings.garmentTryOnEnabled
                            }
                            disabled={garmentPreviewControlDisabled}
                            onChange={(event) =>
                              void updateStoreGarmentPreview(
                                event.target.checked,
                              )
                            }
                          />
                        </div>
                        <div className="mt-3 text-xs text-muted-foreground">
                          Effective:{" "}
                          {storeTryOnSettings.effectiveGarmentPreviewEnabled
                            ? "On"
                            : "Off"}
                          {!storeTryOnSettings.garmentTryOnEnabled
                            ? " - garment Try-On is off"
                            : !storeTryOnSettings.platformGarmentPreviewEnabled
                              ? " - disabled globally"
                              : !storeTryOnSettings.storeHasGarmentPreviewPermission
                                ? " - feature not granted"
                                : ""}
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {canUpdateStore ? (
                      <Button
                        variant="outline"
                        onClick={() => setEditOpen(true)}
                      >
                        Edit Store
                      </Button>
                    ) : null}
                    {platformBypass && store.status === "ACTIVE" ? (
                      <ConfirmDialog
                        size="compact"
                        title="Deactivate Store?"
                        description="The Store remains stored and kiosk records/configuration are not deleted. Inactive Stores cannot receive new kiosk assignments."
                        confirmLabel="Deactivate"
                        destructive
                        onConfirm={() => void changeStoreStatus("INACTIVE")}
                        trigger={
                          <Button variant="destructive">Deactivate</Button>
                        }
                      />
                    ) : platformBypass ? (
                      <Button onClick={() => void changeStoreStatus("ACTIVE")}>
                        Reactivate
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </PageSection>

        <PairStoreKioskDialog
          open={pairOpen}
          disabled={store?.status !== "ACTIVE"}
          onOpenChange={setPairOpen}
          onSubmit={async (input) => {
            if (!accessToken || !store) {
              return;
            }
            await pairStoreKiosk(accessToken, store.id, input);
            setPairOpen(false);
            await load();
          }}
        />

        {store ? (
          <EditStoreDialog
            open={editOpen}
            store={store}
            accessToken={accessToken}
            canManageAdmins={isSuperadmin}
            onOpenChange={setEditOpen}
            onSubmit={async (input) => {
              if (!accessToken) {
                return;
              }
              await updateStore(accessToken, store.id, input);
              setEditOpen(false);
              await load();
            }}
          />
        ) : null}

        <StoreKioskConfigurationDialog
          device={configurationDevice}
          accessToken={accessToken}
          storeId={storeId}
          onOpenChange={(open) => {
            if (!open) {
              setConfigurationDevice(null);
            }
          }}
          onSaved={(configuration) => {
            setStore((current) =>
              current
                ? {
                    ...current,
                    kiosks: {
                      data: current.kiosks.data.map((device) =>
                        device.id === configurationDevice?.id
                          ? {
                              ...device,
                              latestConfigurationVersion: configuration.version,
                            }
                          : device,
                      ),
                    },
                  }
                : current,
            );
          }}
        />
      </PageContainer>
    </AdminUiScope>
  );

  async function changeStoreStatus(nextStatus: "ACTIVE" | "INACTIVE") {
    if (!accessToken || !store) {
      return;
    }
    setError(null);
    try {
      const updated =
        nextStatus === "ACTIVE"
          ? await activateStore(accessToken, store.id)
          : await deactivateStore(accessToken, store.id);
      setStore((current) => (current ? { ...current, ...updated } : current));
    } catch (caught) {
      setError(messageFor(caught));
    }
  }

  async function updateStoreGarmentPreview(enabled: boolean) {
    if (!accessToken || !store) {
      return;
    }
    setSavingStoreTryOnSettings(true);
    setError(null);
    try {
      setStoreTryOnSettings(
        await updateStoreVirtualTryOnSettings(accessToken, store.id, {
          garmentPreviewEnabled: enabled,
        }),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSavingStoreTryOnSettings(false);
    }
  }

  async function updateStoreTryOnCapability(
    capability: StoreTryOnCapability,
    enabled: boolean,
  ) {
    if (!accessToken || !store || !storeTryOnSettings) {
      return;
    }
    const current = storeTryOnSettings.enabledTryOnCapabilities;
    const next = enabled
      ? [...new Set([...current, capability])]
      : current.filter((item) => item !== capability);
    if (next.length === 0) {
      setError("At least one Try-On capability must stay enabled.");
      return;
    }

    setSavingStoreTryOnSettings(true);
    setError(null);
    try {
      setStoreTryOnSettings(
        await updateStoreVirtualTryOnSettings(accessToken, store.id, {
          enabledTryOnCapabilities: next,
        }),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSavingStoreTryOnSettings(false);
    }
  }
}

function StoreKioskConfigurationDialog({
  device,
  accessToken,
  storeId,
  onOpenChange,
  onSaved,
}: {
  device: KioskDevice | null;
  accessToken: string | null;
  storeId: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (configuration: KioskConfiguration) => void;
}) {
  const open = device !== null;
  const [configuration, setConfiguration] = useState<KioskConfiguration | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [assets, setAssets] = useState<EditablePresentationAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!device || !accessToken) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await getStoreKioskConfiguration(
        accessToken,
        storeId,
        device.id,
      );
      setConfiguration(next);
      setTitle(next.display.title ?? "");
      setCtaLabel(next.display.ctaLabel);
      setAssets(next.display.assets.map(editableAssetFromConfiguration));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [accessToken, device, storeId]);

  useEffect(() => {
    if (open) {
      void load();
    } else {
      setConfiguration(null);
      setAssets([]);
      setError(null);
    }
  }, [load, open]);

  async function save() {
    if (!device || !accessToken || !configuration) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateStoreKioskConfiguration(
        accessToken,
        storeId,
        device.id,
        configurationUpdateInput(configuration, {
          title: title.trim() || null,
          ctaLabel: ctaLabel.trim() || "Start Try-On",
          assets,
        }),
      );
      setConfiguration(updated);
      setAssets(updated.display.assets.map(editableAssetFromConfiguration));
      onSaved(updated);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function uploadAsset(slotId: string, file: File) {
    if (!device || !accessToken || !configuration) {
      return;
    }
    const index = assets.findIndex((asset) => asset.localId === slotId);
    const slot = assets[index];
    if (index < 0 || !slot) {
      return;
    }
    const contentType = normalizedPresentationContentType(file, slot.kind);
    if (!contentType) {
      setError(
        slot.kind === "video"
          ? "Upload an MP4 video."
          : "Upload a JPG, PNG or WebP wallpaper.",
      );
      return;
    }
    let durationSeconds: number | undefined;
    try {
      durationSeconds =
        slot.kind === "video" ? await videoDurationSeconds(file) : undefined;
    } catch {
      setError("Video duration could not be read.");
      return;
    }
    if (
      durationSeconds !== undefined &&
      durationSeconds > configuration.assetUpload.maxVideoDurationSeconds
    ) {
      setError("Presentation videos must be 60 seconds or shorter.");
      return;
    }
    const maxBytes =
      slot.kind === "video"
        ? configuration.assetUpload.maxVideoBytes
        : configuration.assetUpload.maxImageBytes;
    if (file.size > maxBytes) {
      setError(
        slot.kind === "video"
          ? `Video uploads are limited to ${formatBytes(maxBytes)}.`
          : `Wallpaper uploads are limited to ${formatBytes(maxBytes)}.`,
      );
      return;
    }

    setAssets((current) =>
      current.map((asset) =>
        asset.localId === slotId
          ? { ...asset, uploadStatus: "uploading" }
          : asset,
      ),
    );
    setError(null);
    try {
      const intent = await createStoreKioskConfigurationAssetUploadIntent(
        accessToken,
        storeId,
        device.id,
        {
          contentType,
          sizeBytes: file.size,
          ...(durationSeconds ? { durationSeconds } : {}),
          fileName: file.name,
        },
      );
      const upload = await fetch(intent.uploadUrl, {
        method: intent.method,
        headers: intent.headers,
        body: file,
      });
      if (!upload.ok) {
        throw new Error("upload failed");
      }
      setAssets((current) =>
        current.map((asset) =>
          asset.localId === slotId
            ? {
                ...asset,
                type: intent.type,
                label: intent.label,
                assetRef: intent.assetRef,
                contentType,
                sizeBytes: file.size,
                durationSeconds: durationSeconds ?? null,
                bundledAssetKey: undefined,
                url: undefined,
                uploadStatus: "ready",
              }
            : asset,
        ),
      );
    } catch (caught) {
      setAssets((current) =>
        current.map((asset) =>
          asset.localId === slotId ? { ...asset, uploadStatus: "idle" } : asset,
        ),
      );
      setError(messageFor(caught));
    }
  }

  function addSlot(kind: PresentationAssetKind) {
    const count = assets.filter((asset) => asset.kind === kind).length;
    const max = kind === "video" ? maxVideoSlots : maxWallpaperSlots;
    if (count >= max) {
      setError(
        kind === "video"
          ? `A kiosk can use up to ${maxVideoSlots} video slots.`
          : `A kiosk can use up to ${maxWallpaperSlots} wallpaper slots.`,
      );
      return;
    }
    setAssets((current) => [
      ...current,
      emptyPresentationAsset(kind, `${kind}-${Date.now()}`),
    ]);
  }

  function removeSlot(slotId: string) {
    if (assets.length <= 1) {
      setError("At least one presentation asset is required.");
      return;
    }
    setAssets((current) => current.filter((asset) => asset.localId !== slotId));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (
          !saving &&
          !assets.some((asset) => asset.uploadStatus === "uploading")
        )
          onOpenChange(next);
      }}
    >
      <DialogContent
        size="wide"
        closeDisabled={
          saving || assets.some((asset) => asset.uploadStatus === "uploading")
        }
      >
        <DialogHeader>
          <DialogTitle>Store Kiosk Configuration</DialogTitle>
          <DialogDescription>
            {device
              ? `${device.displayName} runtime settings for this Store.`
              : "Runtime settings for this Store."}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          ) : null}
          {loading ? (
            <div className="py-8 text-sm text-muted-foreground">
              Loading Store kiosk configuration...
            </div>
          ) : configuration ? (
            <fieldset disabled={saving} className="min-w-0 space-y-4">
              <DetailRow
                label="Current Version"
                value={`v${configuration.version}`}
              />
              <DetailRow
                label="Presentation Assets"
                value={String(configuration.display.assets.length)}
              />
              <label className="flex flex-col gap-2 text-sm">
                <span>Display Title</span>
                <Input
                  value={title}
                  maxLength={120}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-2 text-sm">
                <span>CTA Label</span>
                <Input
                  value={ctaLabel}
                  maxLength={40}
                  onChange={(event) => setCtaLabel(event.target.value)}
                />
              </label>
              <div className="space-y-3 rounded-lg border bg-muted/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">
                      Start Screen Playlist
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Uploaded media is cached by the kiosk and refreshed only
                      when this configuration changes.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addSlot("video")}
                      disabled={videoSlotCount(assets) >= maxVideoSlots}
                    >
                      <VideoIcon aria-hidden="true" />
                      Add Video
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addSlot("wallpaper")}
                      disabled={wallpaperSlotCount(assets) >= maxWallpaperSlots}
                    >
                      <ImageIcon aria-hidden="true" />
                      Add Wallpaper
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3">
                  {assets.map((asset, index) => (
                    <PresentationAssetSlot
                      key={asset.localId}
                      asset={asset}
                      index={index}
                      onUpload={(file) => void uploadAsset(asset.localId, file)}
                      onRemove={() => removeSlot(asset.localId)}
                    />
                  ))}
                </div>
                <div className="text-xs text-muted-foreground">
                  Videos: {videoSlotCount(assets)}/{maxVideoSlots} - Wallpapers:{" "}
                  {wallpaperSlotCount(assets)}/{maxWallpaperSlots} - Max video
                  length: {configuration.assetUpload.maxVideoDurationSeconds}s
                </div>
              </div>
            </fieldset>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={
              saving ||
              assets.some((asset) => asset.uploadStatus === "uploading")
            }
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            aria-busy={saving}
            disabled={
              loading ||
              saving ||
              !configuration ||
              assets.some((asset) => !presentationAssetIsReady(asset))
            }
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircleIcon
                aria-hidden="true"
                className="selfx-dialog-spinner"
              />
            ) : null}
            {saving ? "Saving…" : "Save Configuration"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MetricCard({
  label,
  value,
  icon,
  caption,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  caption: ReactNode;
}) {
  return (
    <div className="selfx-store-metric min-w-0 border-b pb-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="mt-2 break-words text-2xl font-semibold">{value}</div>
        </div>
        <div className="grid size-9 place-items-center rounded-lg border bg-muted/40 text-primary">
          {icon}
        </div>
      </div>
      <div className="mt-3 text-xs text-muted-foreground">{caption}</div>
    </div>
  );
}

function PlanInfoTile({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption: ReactNode;
}) {
  return (
    <div className="min-w-0 border-l pl-4">
      <div className="text-xs font-medium uppercase text-muted-foreground">
        {label}
      </div>
      <div className="mt-2 text-base font-semibold">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{caption}</div>
    </div>
  );
}

type CreditHealth = "UNKNOWN" | "HEALTHY" | "LOW" | "EMPTY";

function CreditStatusNotice({ health }: { health: CreditHealth }) {
  if (health === "HEALTHY" || health === "UNKNOWN") {
    return null;
  }
  const empty = health === "EMPTY";
  return (
    <div
      className={[
        "mt-5 rounded-lg border p-4",
        empty
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-amber-300 bg-amber-50 text-amber-950",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <AlertTriangleIcon className="mt-0.5 size-5" aria-hidden="true" />
        <div>
          <div className="font-semibold">
            {empty ? "Try-On is paused" : "Try-On credits are low"}
          </div>
          <p className="mt-1 text-sm">
            {empty
              ? "This Store has no Try-On credits remaining. Review its current plan before the next Try-On session."
              : `This Store has ${lowCreditThreshold} or fewer Try-On credits remaining.`}
          </p>
        </div>
      </div>
    </div>
  );
}

function StoreInfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg border bg-background/70 p-3 text-sm">
      <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted/50 text-muted-foreground">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase text-muted-foreground">
          {label}
        </div>
        <div className="mt-1 break-words font-medium">{value}</div>
      </div>
    </div>
  );
}

function TryOnCapabilityToggle({
  label,
  caption,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  caption: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-background p-3 text-sm transition-colors hover:bg-muted/40">
      <input
        type="checkbox"
        className="mt-1 size-4"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {caption}
        </span>
      </span>
    </label>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 break-words">{value}</div>
    </div>
  );
}

type PresentationAssetKind = "video" | "wallpaper";

type EditablePresentationAsset = {
  localId: string;
  kind: PresentationAssetKind;
  type: KioskConfigurationAssetType;
  label: string;
  url?: string;
  bundledAssetKey?: string;
  assetRef?: string;
  contentType?: string;
  sizeBytes?: number;
  durationSeconds?: number | null;
  uploadStatus: "idle" | "uploading" | "ready";
};

const maxVideoSlots = 5;
const maxWallpaperSlots = 5;

function PresentationAssetSlot({
  asset,
  index,
  onUpload,
  onRemove,
}: {
  asset: EditablePresentationAsset;
  index: number;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const isVideo = asset.kind === "video";
  const ready = presentationAssetIsReady(asset);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border bg-background p-3 text-sm">
      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted/50 text-primary">
        {isVideo ? (
          <VideoIcon size={17} aria-hidden="true" />
        ) : (
          <ImageIcon size={17} aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-medium">
          {isVideo ? "Video" : "Wallpaper"} {index + 1}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {asset.label}
          {asset.durationSeconds ? ` - ${asset.durationSeconds}s` : ""}
          {asset.sizeBytes ? ` - ${formatBytes(asset.sizeBytes)}` : ""}
        </div>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted/50">
        <UploadIcon size={15} aria-hidden="true" />
        {asset.uploadStatus === "uploading" ? "Uploading" : "Upload"}
        <input
          type="file"
          className="sr-only"
          disabled={asset.uploadStatus === "uploading"}
          accept={isVideo ? "video/mp4" : "image/jpeg,image/png,image/webp"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.currentTarget.value = "";
            if (file) {
              onUpload(file);
            }
          }}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRemove}
        disabled={asset.uploadStatus === "uploading"}
      >
        <Trash2Icon aria-hidden="true" />
        Remove
      </Button>
      {!ready ? (
        <div className="basis-full text-xs text-muted-foreground">
          Upload media for this slot before saving.
        </div>
      ) : null}
    </div>
  );
}

function PairStoreKioskDialog({
  open,
  disabled,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: {
    pairingCode: string;
    displayName: string;
  }) => Promise<void>;
}) {
  const [pairingCode, setPairingCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const canonicalCode = pairingCode.replace(/\s/g, "");
    if (!/^\d{6}$/.test(canonicalCode)) {
      setError("Pairing code expired or invalid.");
      return;
    }
    if (!displayName.trim()) {
      setError("Device name is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ pairingCode: canonicalCode, displayName });
      setPairingCode("");
      setDisplayName("");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent size="compact" closeDisabled={submitting}>
        <DialogHeader>
          <DialogTitle>Pair Kiosk</DialogTitle>
          <DialogDescription>
            Enter the six-digit code shown on the physical kiosk. This kiosk
            will be assigned to this Store automatically.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}
          {disabled ? (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              Inactive Stores cannot receive new kiosk assignments.
            </div>
          ) : null}
          <div className="space-y-4">
            <label className="flex flex-col gap-2 text-sm">
              <span>Pairing Code</span>
              <Input
                value={pairingCode}
                disabled={submitting}
                inputMode="numeric"
                placeholder="482731"
                maxLength={7}
                onChange={(event) => setPairingCode(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span>Device Name</span>
              <Input
                value={displayName}
                disabled={submitting}
                maxLength={160}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            aria-busy={submitting}
            disabled={disabled || submitting || !displayName.trim()}
            onClick={() => void submit()}
          >
            {submitting ? (
              <LoaderCircleIcon
                aria-hidden="true"
                className="selfx-dialog-spinner"
              />
            ) : null}
            {submitting ? "Pairing…" : "Pair"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditStoreDialog({
  open,
  store,
  accessToken,
  canManageAdmins,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  store: AdminStoreDetail;
  accessToken: string | null;
  canManageAdmins: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: StoreInput) => Promise<void>;
}) {
  const [name, setName] = useState(store.name);
  const [contactEmail, setContactEmail] = useState(store.contactEmail ?? "");
  const [contactPhone, setContactPhone] = useState(store.contactPhone ?? "");
  const [website, setWebsite] = useState(store.website ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);

  async function submit() {
    if (!name.trim()) {
      setError("Store name is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(
        cleanStoreInput({
          name,
          contactEmail,
          contactPhone,
          website,
          timezone: store.timezone,
        }),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting && !accountBusy) onOpenChange(next);
      }}
    >
      <DialogContent size="standard" closeDisabled={submitting || accountBusy}>
        <DialogHeader>
          <DialogTitle>Edit Store</DialogTitle>
          <DialogDescription>Update Store details.</DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}
          <div className="space-y-4">
            <label className="flex flex-col gap-2 text-sm">
              <span>Store Name *</span>
              <Input
                value={name}
                disabled={submitting || accountBusy}
                maxLength={200}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span>Contact Email</span>
              <Input
                value={contactEmail}
                disabled={submitting || accountBusy}
                maxLength={254}
                onChange={(event) => setContactEmail(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span>Contact Phone</span>
              <Input
                value={contactPhone}
                disabled={submitting || accountBusy}
                maxLength={40}
                onChange={(event) => setContactPhone(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span>Website</span>
              <Input
                value={website}
                disabled={submitting || accountBusy}
                maxLength={2048}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
            {open && canManageAdmins && accessToken ? (
              <StoreAdminAccounts
                token={accessToken}
                storeId={store.id}
                storeName={store.name}
                contactEmail={store.contactEmail ?? ""}
                disabled={submitting}
                onBusyChange={setAccountBusy}
              />
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={submitting || accountBusy}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            aria-busy={submitting}
            disabled={submitting || accountBusy}
            onClick={() => void submit()}
          >
            {submitting ? (
              <LoaderCircleIcon
                aria-hidden="true"
                className="selfx-dialog-spinner"
              />
            ) : null}
            {submitting ? "Saving…" : "Save Store"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function configurationUpdateInput(
  configuration: KioskConfiguration,
  overrides: {
    title: string | null;
    ctaLabel: string;
    assets: EditablePresentationAsset[];
  },
): KioskConfigurationUpdateInput {
  return {
    display: {
      idleMode: configuration.display.idleMode,
      slideDurationSeconds: configuration.display.slideDurationSeconds,
      title: overrides.title,
      subtitle: configuration.display.subtitle,
      ctaLabel: overrides.ctaLabel,
      assets: overrides.assets.map((asset) => ({
        type: asset.type as KioskConfigurationAssetType,
        label: asset.label,
        ...(asset.url ? { url: asset.url } : {}),
        ...(asset.bundledAssetKey
          ? { bundledAssetKey: asset.bundledAssetKey }
          : {}),
        ...(asset.assetRef ? { assetRef: asset.assetRef } : {}),
        ...(asset.contentType ? { contentType: asset.contentType } : {}),
        ...(asset.sizeBytes ? { sizeBytes: asset.sizeBytes } : {}),
        ...(asset.durationSeconds
          ? { durationSeconds: asset.durationSeconds }
          : {}),
      })),
    },
    capture: {
      countdownSeconds: configuration.capture.countdownSeconds,
      soundEnabled: configuration.capture.soundEnabled,
      soundProfile: configuration.capture.soundProfile,
      guidanceAudioEnabled: configuration.capture.guidanceAudioEnabled,
    },
    experience: {
      enabledGarmentIntents: configuration.experience.enabledGarmentIntents,
      multiGarmentSelectionEnabled:
        configuration.experience.multiGarmentSelectionEnabled ?? true,
      maxTryOnPicks: configuration.experience.maxTryOnPicks ?? 5,
      sessionIdleTimeoutSeconds:
        configuration.experience.sessionIdleTimeoutSeconds,
    },
  };
}

function editableAssetFromConfiguration(
  asset: KioskConfiguration["display"]["assets"][number],
): EditablePresentationAsset {
  return {
    localId: asset.id,
    kind: presentationAssetKind(asset),
    type: asset.type,
    label: asset.label,
    url: asset.url ?? undefined,
    bundledAssetKey: asset.bundledAssetKey ?? undefined,
    assetRef: asset.assetRef ?? undefined,
    contentType: asset.contentType ?? undefined,
    sizeBytes: asset.sizeBytes ?? undefined,
    durationSeconds: asset.durationSeconds,
    uploadStatus: "ready",
  };
}

function emptyPresentationAsset(
  kind: PresentationAssetKind,
  localId: string,
): EditablePresentationAsset {
  return {
    localId,
    kind,
    type: "UPLOADED_IMAGE",
    label: kind === "video" ? "New video slot" : "New wallpaper slot",
    contentType: kind === "video" ? "video/mp4" : undefined,
    uploadStatus: "idle",
  };
}

function presentationAssetKind(
  asset: Pick<
    KioskConfiguration["display"]["assets"][number],
    "bundledAssetKey" | "contentType"
  >,
): PresentationAssetKind {
  return asset.contentType === "video/mp4" ||
    asset.bundledAssetKey === "selfx-default-kiosk-video"
    ? "video"
    : "wallpaper";
}

function presentationAssetIsReady(asset: EditablePresentationAsset): boolean {
  if (asset.uploadStatus === "uploading") {
    return false;
  }
  if (asset.type === "BUNDLED_IMAGE") {
    return Boolean(asset.bundledAssetKey);
  }
  if (asset.type === "UPLOADED_IMAGE") {
    return Boolean(asset.assetRef && asset.contentType && asset.sizeBytes);
  }
  return Boolean(asset.url);
}

function videoSlotCount(assets: EditablePresentationAsset[]): number {
  return assets.filter((asset) => asset.kind === "video").length;
}

function wallpaperSlotCount(assets: EditablePresentationAsset[]): number {
  return assets.filter((asset) => asset.kind === "wallpaper").length;
}

function normalizedPresentationContentType(
  file: File,
  kind: PresentationAssetKind,
): string | null {
  const contentType = file.type.toLowerCase().split(";")[0]?.trim();
  if (kind === "video") {
    return contentType === "video/mp4" ||
      file.name.toLowerCase().endsWith(".mp4")
      ? "video/mp4"
      : null;
  }
  if (
    contentType === "image/jpeg" ||
    contentType === "image/png" ||
    contentType === "image/webp"
  ) {
    return contentType;
  }
  return null;
}

function videoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      const duration = Math.ceil(video.duration);
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("Video duration could not be read."));
        return;
      }
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Video duration could not be read."));
    };
    video.src = objectUrl;
  });
}

function formatBytes(value: number): string {
  if (value >= 1024 * 1024) {
    return `${Math.round(value / (1024 * 1024))} MB`;
  }
  return `${Math.round(value / 1024)} KB`;
}

function cleanStoreInput(input: StoreInput): StoreInput {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) =>
      typeof value === "string" ? value.trim() !== "" : value !== undefined,
    ),
  ) as StoreInput;
}

function storeLocation(store: AdminStoreDetail): string {
  return [store.city, store.stateRegion, store.country]
    .filter(Boolean)
    .join(", ");
}

function formatDate(value: string | null) {
  return value ? <RegionalDateTime value={value} /> : "-";
}

function creditHealthFor(availableCredits: number | null): CreditHealth {
  if (availableCredits == null) {
    return "UNKNOWN";
  }
  if (availableCredits <= 0) {
    return "EMPTY";
  }
  if (availableCredits <= lowCreditThreshold) {
    return "LOW";
  }
  return "HEALTHY";
}

function creditStatusCaption(
  health: CreditHealth,
  planName: string | undefined,
): string {
  if (health === "EMPTY") {
    return "Try-On paused";
  }
  if (health === "LOW") {
    return "Low credits";
  }
  return planName ? `${planName} plan` : "Trial or unassigned";
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  return "The Store request could not be completed.";
}
