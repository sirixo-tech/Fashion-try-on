"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCardIcon,
  MapPinIcon,
  PencilIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
} from "lucide-react";

import {
  AdminUiScope,
  Button,
  Input,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";

import {
  getCurrentPlatformAccess,
  type CurrentPlatformAccess,
} from "@/lib/access-control";
import { SafeApiError } from "@/lib/api";
import {
  getCurrentMerchantStore,
  getCurrentMerchantStoreAccess,
  hasCurrentStorePermission,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import {
  getEffectiveStorePermissions,
  getStore,
  listStores,
  type AdminStore,
  type AdminStoreDetail,
  type EffectiveStorePermissions,
} from "@/lib/stores";

type StoreOption = { id: string; name: string };
type LocationRow = {
  id: string;
  name: string;
  contact: string;
  address: string;
  timezone: string;
  kiosks: number;
  status: "ACTIVE" | "INACTIVE";
  defaultLocation: boolean;
};

export default function LocationsPage() {
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [platformAccess, setPlatformAccess] =
    useState<CurrentPlatformAccess | null>(null);
  const [storeAccess, setStoreAccess] =
    useState<EffectiveStorePermissions | null>(null);
  const [storeOptions, setStoreOptions] = useState<StoreOption[]>([]);
  const [storeId, setStoreId] = useState("");
  const [store, setStore] = useState<AdminStoreDetail | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const platformPermissions = platformAccess?.permissions ?? [];
  const canChooseStoreScope = Boolean(
    platformAccess?.isSuperadmin || platformPermissions.includes("STORES_VIEW"),
  );
  const canViewLocations = Boolean(
    store &&
    planAllowsTeamLocations(
      store.subscription.subscription?.pricingPlan?.storeLocationLimit,
    ) &&
    (platformAccess?.isSuperadmin ||
      platformPermissions.includes("STORES_VIEW") ||
      hasCurrentStorePermission(storeAccess, ["stores.view"])),
  );
  const locationLimit =
    store?.subscription.subscription?.pricingPlan?.storeLocationLimit ?? null;
  const teamLocationsUnlocked =
    store === null ? false : planAllowsTeamLocations(locationLimit);
  const locations = useMemo(() => {
    if (!store || !teamLocationsUnlocked) {
      return [];
    }
    return [locationFromStore(store)];
  }, [store, teamLocationsUnlocked]);
  const filteredLocations = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) {
      return locations;
    }
    return locations.filter((location) =>
      [
        location.name,
        location.contact,
        location.address,
        location.timezone,
        location.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(cleanQuery),
    );
  }, [locations, query]);
  const limitReached =
    teamLocationsUnlocked &&
    locationLimit !== null &&
    locations.length >= locationLimit;
  const planUsage = !store
    ? "-"
    : teamLocationsUnlocked
      ? `${locations.length} / ${locationLimit ?? "Custom"}`
      : "Locked";
  const selectedStoreName = storeOptions.find(
    (item) => item.id === storeId,
  )?.name;

  useEffect(() => {
    if (!accessToken) {
      setPlatformAccess(null);
      setStoreOptions([]);
      setStoreId("");
      return;
    }

    const token = accessToken;
    let cancelled = false;

    async function loadContext() {
      setError(null);
      try {
        const context = await getCurrentMerchantStoreAccess(token);
        const nextAccess = context.impersonation
          ? { isSuperadmin: false, permissions: [] }
          : await getCurrentPlatformAccess(token);
        if (cancelled) {
          return;
        }
        setPlatformAccess(nextAccess);

        if (
          nextAccess.isSuperadmin ||
          nextAccess.permissions.includes("STORES_VIEW")
        ) {
          const stores = await listStores(token, { pageSize: 100 });
          if (!cancelled) {
            const options = stores.data.map(storeOptionFromAdminStore);
            setStoreOptions(options);
            setStoreId((current) => current || options[0]?.id || "");
          }
          return;
        }

        const currentStore = await getCurrentMerchantStore(token);
        if (!cancelled) {
          const options = currentStore
            ? [{ id: currentStore.id, name: currentStore.name }]
            : [];
          setStoreOptions(options);
          setStoreId((current) => current || options[0]?.id || "");
        }
      } catch (caught) {
        if (!cancelled) {
          setError(messageFor(caught));
          setPlatformAccess({ isSuperadmin: false, permissions: [] });
        }
      }
    }

    void loadContext();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !storeId) {
      setStoreAccess(null);
      return;
    }

    const token = accessToken;
    const selectedStoreId = storeId;
    let cancelled = false;

    getEffectiveStorePermissions(token, selectedStoreId)
      .then((nextAccess) => {
        if (!cancelled) {
          setStoreAccess(nextAccess);
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setStoreAccess(null);
          setError(messageFor(caught));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, storeId]);

  const loadStore = useCallback(async () => {
    if (!accessToken || !storeId) {
      setStore(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setStore(await getStore(accessToken, storeId));
    } catch (caught) {
      setError(messageFor(caught));
      setStore(null);
    } finally {
      setLoading(false);
    }
  }, [accessToken, storeId]);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Team & locations"
          title="Locations"
          description={
            store
              ? `Review ${store.name} location details and plan allowance.`
              : "Review Store location details and plan allowance."
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button render={<Link href="/app/billing" />} variant="outline">
                <CreditCardIcon aria-hidden="true" />
                View plans
              </Button>
              <Button
                variant="outline"
                disabled={loading}
                onClick={() => void loadStore()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
            </div>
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

        <PageSection>
          <div className="flex w-full flex-wrap items-end gap-4">
            <label className="relative min-w-0 flex-1 basis-64">
              <span className="sr-only">Search locations</span>
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="pl-9"
                placeholder="Search name, address or contact"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {canChooseStoreScope && storeOptions.length > 1 ? (
              <label className="grid min-w-0 basis-64 gap-2 text-sm font-medium">
                Store
                <SelectMenu
                  ariaLabel="Store"
                  value={storeId}
                  options={storeOptions.map((option) => ({
                    value: option.id,
                    label: option.name,
                  }))}
                  onChange={setStoreId}
                />
              </label>
            ) : null}
            {query ? (
              <Button variant="ghost" onClick={() => setQuery("")}>
                Clear
              </Button>
            ) : null}
          </div>
        </PageSection>

        {!loading && store && !teamLocationsUnlocked ? (
          <LockedTeamLocationsNotice />
        ) : (
          <>
            {store && canViewLocations && !loading ? (
              <PageSection>
                <p className="text-sm text-muted-foreground">
                  {selectedStoreName ?? store.name} · {planUsage} locations ·{" "}
                  {store.subscription.subscription?.pricingPlan?.name ??
                    "Trial"}{" "}
                  · {store.totalKiosks} kiosks ({store.activeKiosks} active)
                </p>
              </PageSection>
            ) : null}

            {limitReached ? (
              <PageSection>
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
                  <div className="font-semibold">Location limit reached</div>
                  <p className="mt-1 text-sm">
                    Your plan allows {locationLimit} location
                    {locationLimit === 1 ? "" : "s"}. View plans to add more
                    branches.
                  </p>
                  <Button
                    className="mt-4"
                    render={<Link href="/app/billing" />}
                    variant="outline"
                    size="sm"
                  >
                    <CreditCardIcon aria-hidden="true" />
                    View plans
                  </Button>
                </div>
              </PageSection>
            ) : null}

            <PageSection>
              <TableContainer>
                <Table aria-label="Store locations">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Location</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Timezone</TableHead>
                      <TableHead>Kiosks</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7}>Loading locations...</TableCell>
                      </TableRow>
                    ) : error ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          Locations could not be loaded. Use Refresh to try
                          again.
                        </TableCell>
                      </TableRow>
                    ) : !storeId ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          Select a Store to view locations.
                        </TableCell>
                      </TableRow>
                    ) : !canViewLocations ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          You do not have permission to view Store locations.
                        </TableCell>
                      </TableRow>
                    ) : filteredLocations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          {locations.length === 0
                            ? "No locations are available yet."
                            : "No locations match your search."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredLocations.map((location) => (
                        <TableRow key={location.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                                <MapPinIcon size={18} aria-hidden="true" />
                              </div>
                              <div>
                                <div className="font-medium">
                                  {location.name}
                                </div>
                                {location.defaultLocation ? (
                                  <div className="text-xs text-muted-foreground">
                                    Default location
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{location.contact}</TableCell>
                          <TableCell>{location.address}</TableCell>
                          <TableCell>{location.timezone}</TableCell>
                          <TableCell>{location.kiosks}</TableCell>
                          <TableCell>
                            <StatusBadge
                              status={location.status}
                              label={location.status}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              render={<Link href={`/app/stores/${storeId}`} />}
                              variant="outline"
                              size="sm"
                            >
                              <PencilIcon aria-hidden="true" />
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              {store && canViewLocations && !loading ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  The primary location uses this Store’s profile details.
                </p>
              ) : null}
            </PageSection>
          </>
        )}
      </PageContainer>
    </AdminUiScope>
  );
}

function LockedTeamLocationsNotice() {
  return (
    <PageSection>
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <div className="font-semibold">Team and locations are locked</div>
        <p className="mt-1 text-sm">
          This Store plan only includes trial Try-On credits. Choose a plan with
          Store locations to manage branches and Store staff.
        </p>
        <Button
          className="mt-4"
          render={<Link href="/app/billing" />}
          variant="outline"
          size="sm"
        >
          <CreditCardIcon aria-hidden="true" />
          View plans
        </Button>
      </div>
    </PageSection>
  );
}

function storeOptionFromAdminStore(store: AdminStore): StoreOption {
  return { id: store.id, name: store.name };
}

function locationFromStore(store: AdminStoreDetail): LocationRow {
  return {
    id: `${store.id}:default`,
    name: "Main",
    contact: store.contactPhone || store.contactEmail || "-",
    address: storeAddress(store) || "-",
    timezone: store.timezone,
    kiosks: store.totalKiosks,
    status: store.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
    defaultLocation: true,
  };
}

function storeAddress(store: AdminStoreDetail): string {
  return [
    store.address,
    store.city,
    store.stateRegion,
    store.postalCode,
    store.country,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  if (caught instanceof Error) {
    return caught.message;
  }
  return "Locations could not be loaded.";
}

function planAllowsTeamLocations(limit: number | null | undefined): boolean {
  return limit === null || (typeof limit === "number" && limit > 0);
}
