"use client";
import { RegionalDateTime } from "@/lib/regional-settings";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIcon,
  BanIcon,
  BarChart3Icon,
  CheckCircleIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  LayersIcon,
  KeyRoundIcon,
  LinkIcon,
  LoaderCircleIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  Trash2Icon,
  WebhookIcon,
  XCircleIcon,
} from "lucide-react";

import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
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
  createDeveloperApiKey,
  createDeveloperApiWebhook,
  deleteDeveloperApiKey,
  disableDeveloperApiWebhook,
  getDeveloperApiUsageSummary,
  listDeveloperApiKeys,
  listDeveloperApiWebhookDeliveries,
  listDeveloperApiWebhooks,
  revokeDeveloperApiKey,
  updateDeveloperApiKeyScopes,
  updateDeveloperApiWebhook,
  type DeveloperApiCatalogSource,
  type DeveloperApiDailyUsage,
  type DeveloperApiKey,
  type DeveloperApiKeyEnvironment,
  type DeveloperApiKeyScope,
  type DeveloperApiUsageRangePreset,
  type DeveloperApiUsageSummary,
  type DeveloperApiWebhookDelivery,
  type DeveloperApiWebhookEndpoint,
  type DeveloperApiWebhookEvent,
} from "@/lib/developer-api";
import { useSession } from "@/lib/session";
import { DeveloperApiPlatformDashboard } from "@/components/developer-api-platform-dashboard";
import { listStores, type AdminStore } from "@/lib/stores";
import {
  getCurrentMerchantStoreAccess,
  type CurrentStoreAccess,
} from "@/lib/current-store";

const apiKeyScopes: Array<{
  value: DeveloperApiKeyScope;
  label: string;
  description: string;
}> = [
  {
    value: "tryon:create",
    label: "Create Try-On",
    description: "Create Public API Try-On requests when enabled.",
  },
  {
    value: "tryon:read",
    label: "Read Try-On",
    description: "Read Public API Try-On status and results.",
  },
  {
    value: "usage:read",
    label: "Read Usage",
    description: "Read approved Store usage summaries.",
  },
  {
    value: "webhooks:manage",
    label: "Manage Webhooks",
    description: "Manage webhook endpoints when webhooks are enabled.",
  },
];

const webhookEvents: Array<{
  value: DeveloperApiWebhookEvent;
  label: string;
}> = [
  { value: "try_on.completed", label: "Try-On completed" },
  { value: "try_on.failed", label: "Try-On failed" },
];

const catalogSources: Array<{
  value: DeveloperApiCatalogSource;
  label: string;
}> = [
  { value: "SELFX_CATALOG", label: "SelfX catalog" },
  { value: "STORE_CATALOG", label: "Store catalog" },
  { value: "SHOPIFY", label: "Shopify" },
  { value: "WOOCOMMERCE", label: "WooCommerce" },
  { value: "CUSTOM_API", label: "Custom API" },
  { value: "PUBLIC_API", label: "Public API" },
];

type StoreOption = { id: string; name: string };

type CreateKeyDraft = {
  name: string;
  environment: DeveloperApiKeyEnvironment;
  scopes: DeveloperApiKeyScope[];
};

type WebhookDraft = {
  id: string | null;
  url: string;
  subscribedEvents: DeveloperApiWebhookEvent[];
  enabled: boolean;
};

const defaultCreateDraft: CreateKeyDraft = {
  name: "",
  environment: "TEST",
  scopes: ["tryon:create", "tryon:read"],
};

const defaultWebhookDraft: WebhookDraft = {
  id: null,
  url: "",
  subscribedEvents: ["try_on.completed", "try_on.failed"],
  enabled: true,
};

export default function DeveloperPage() {
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [platformAccess, setPlatformAccess] =
    useState<CurrentPlatformAccess | null>(null);
  const [merchantStoreAccess, setMerchantStoreAccess] =
    useState<CurrentStoreAccess | null>(null);
  const [storeOptions, setStoreOptions] = useState<StoreOption[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [platformOverviewMode, setPlatformOverviewMode] = useState(true);
  const [activeTab, setActiveTab] = useState("usage");
  const [keys, setKeys] = useState<DeveloperApiKey[]>([]);
  const [usage, setUsage] = useState<DeveloperApiUsageSummary | null>(null);
  const [usageRange, setUsageRange] =
    useState<DeveloperApiUsageRangePreset>("7d");
  const [usageCatalogSource, setUsageCatalogSource] = useState<
    DeveloperApiCatalogSource | ""
  >("");
  const [usageProductQuery, setUsageProductQuery] = useState("");
  const [webhooks, setWebhooks] = useState<DeveloperApiWebhookEndpoint[]>([]);
  const [deliveries, setDeliveries] = useState<DeveloperApiWebhookDelivery[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadingConsole, setLoadingConsole] = useState(true);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [webhookOpen, setWebhookOpen] = useState(false);
  const [draft, setDraft] = useState<CreateKeyDraft>(defaultCreateDraft);
  const [webhookDraft, setWebhookDraft] =
    useState<WebhookDraft>(defaultWebhookDraft);
  const [createdSecret, setCreatedSecret] = useState<{
    name: string;
    secret: string;
  } | null>(null);
  const [scopeEditKey, setScopeEditKey] = useState<DeveloperApiKey | null>(
    null,
  );
  const [scopeDraft, setScopeDraft] = useState<DeveloperApiKeyScope[]>([]);
  const [webhookSecret, setWebhookSecret] = useState<{
    url: string;
    secret: string;
  } | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);
  const [webhookSecretCopied, setWebhookSecretCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPlatformDeveloperAccess = Boolean(
    platformAccess?.isSuperadmin ||
    platformAccess?.permissions.includes("DEVELOPER_API_VIEW") ||
    platformAccess?.permissions.includes("DEVELOPER_API_MANAGE"),
  );
  const canManagePlatformDeveloperApi = Boolean(
    platformAccess?.isSuperadmin ||
    platformAccess?.permissions.includes("DEVELOPER_API_MANAGE"),
  );
  const hasStoreDeveloperAccess = Boolean(
    merchantStoreAccess?.store &&
    merchantStoreAccess.permissions?.featureKeys.includes("PUBLIC_API") &&
    (merchantStoreAccess.permissions.permissions.includes(
      "developer_api.view",
    ) ||
      merchantStoreAccess.permissions.permissions.includes(
        "developer_api.manage",
      )),
  );
  const storeCanManageDeveloperApi = Boolean(
    hasStoreDeveloperAccess &&
    merchantStoreAccess?.permissions?.permissions.includes(
      "developer_api.manage",
    ),
  );
  const canManageSelectedDeveloperApi = hasPlatformDeveloperAccess
    ? canManagePlatformDeveloperApi
    : storeCanManageDeveloperApi;
  const canViewSelectedDeveloperApi =
    hasPlatformDeveloperAccess || hasStoreDeveloperAccess;
  const storeScoped = !hasPlatformDeveloperAccess;
  const selectedStoreName =
    storeOptions.find((store) => store.id === selectedStoreId)?.name ?? "";
  const canCreate =
    Boolean(selectedStoreId) && canManageSelectedDeveloperApi && !saving;
  const canManageWebhookForSelection =
    Boolean(selectedStoreId) && canManageSelectedDeveloperApi;

  const loadAccess = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setError(null);
    try {
      const [access, storeAccess] = await Promise.all([
        getCurrentPlatformAccess(accessToken),
        getCurrentMerchantStoreAccess(accessToken),
      ]);
      setPlatformAccess(access);
      setMerchantStoreAccess(storeAccess);
      if (
        access.isSuperadmin ||
        access.permissions.includes("DEVELOPER_API_VIEW") ||
        access.permissions.includes("DEVELOPER_API_MANAGE")
      ) {
        const response = await listStores(accessToken, { pageSize: 100 });
        setStoreOptions(response.data.map(storeOptionFromAdminStore));
        return;
      }

      if (storeAccess.store) {
        setSelectedStoreId(storeAccess.store.id);
        setStoreOptions([
          { id: storeAccess.store.id, name: storeAccess.store.name },
        ]);
      } else {
        setSelectedStoreId("");
        setStoreOptions([]);
      }
    } catch (caught) {
      setError(messageFor(caught));
      setPlatformAccess({ isSuperadmin: false, permissions: [] });
      setStoreOptions([]);
    }
  }, [accessToken]);

  const loadKeys = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    if (hasPlatformDeveloperAccess && platformOverviewMode) {
      setKeys([]);
      setLoading(false);
      return;
    }
    if (
      !hasPlatformDeveloperAccess &&
      (!selectedStoreId || !canViewSelectedDeveloperApi)
    ) {
      setKeys([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await listDeveloperApiKeys(accessToken, {
        storeId: selectedStoreId || undefined,
        pageSize: 50,
        storeScoped,
      });
      setKeys(response.data);
    } catch (caught) {
      setError(messageFor(caught));
      setKeys([]);
    } finally {
      setLoading(false);
    }
  }, [
    accessToken,
    canViewSelectedDeveloperApi,
    hasPlatformDeveloperAccess,
    platformOverviewMode,
    storeScoped,
    selectedStoreId,
  ]);

  const loadConsole = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    if (hasPlatformDeveloperAccess && platformOverviewMode) {
      setUsage(null);
      setWebhooks([]);
      setDeliveries([]);
      setLoadingConsole(false);
      return;
    }
    if (
      !hasPlatformDeveloperAccess &&
      (!selectedStoreId || !canViewSelectedDeveloperApi)
    ) {
      setUsage(null);
      setWebhooks([]);
      setDeliveries([]);
      setLoadingConsole(false);
      return;
    }
    setLoadingConsole(true);
    setError(null);
    try {
      const storeId = selectedStoreId || undefined;
      const [usageResponse, webhookResponse, deliveryResponse] =
        await Promise.all([
          getDeveloperApiUsageSummary(accessToken, {
            storeId,
            storeScoped,
            range: usageRange,
            limit: 8,
            catalogSource: usageCatalogSource || undefined,
            productQuery: usageProductQuery.trim() || undefined,
          }),
          listDeveloperApiWebhooks(accessToken, { storeId, storeScoped }),
          listDeveloperApiWebhookDeliveries(accessToken, {
            storeId,
            limit: 20,
            storeScoped,
          }),
        ]);
      setUsage(usageResponse);
      setWebhooks(webhookResponse.data);
      setDeliveries(deliveryResponse.data);
    } catch (caught) {
      setError(messageFor(caught));
      setUsage(null);
      setWebhooks([]);
      setDeliveries([]);
    } finally {
      setLoadingConsole(false);
    }
  }, [
    accessToken,
    canViewSelectedDeveloperApi,
    hasPlatformDeveloperAccess,
    platformOverviewMode,
    selectedStoreId,
    storeScoped,
    usageCatalogSource,
    usageProductQuery,
    usageRange,
  ]);

  useEffect(() => {
    void loadAccess();
  }, [loadAccess]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  useEffect(() => {
    void loadConsole();
  }, [loadConsole]);

  const activeKeys = useMemo(
    () => keys.filter((key) => key.status === "ACTIVE").length,
    [keys],
  );

  async function refreshAll() {
    await Promise.all([loadKeys(), loadConsole()]);
  }

  async function createKey() {
    if (!accessToken || !selectedStoreId || !canManageSelectedDeveloperApi) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await createDeveloperApiKey(
        accessToken,
        {
          storeId: selectedStoreId,
          name: draft.name,
          environment: draft.environment,
          scopes: draft.scopes,
        },
        storeScoped,
      );
      setKeys((current) => [response.apiKey, ...current]);
      setCreatedSecret({
        name: response.apiKey.name,
        secret: response.secret,
      });
      setSecretCopied(false);
      setDraft(defaultCreateDraft);
      setCreateOpen(false);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function revokeKey(keyId: string) {
    if (!accessToken || !canManageSelectedDeveloperApi) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const revoked = await revokeDeveloperApiKey(
        accessToken,
        keyId,
        storeScoped,
      );
      setKeys((current) =>
        current.map((key) => (key.id === revoked.id ? revoked : key)),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  function openScopeEditor(key: DeveloperApiKey) {
    setScopeEditKey(key);
    setScopeDraft([...key.scopes]);
  }

  function toggleScopeEdit(scope: DeveloperApiKeyScope) {
    setScopeDraft((current) =>
      current.includes(scope)
        ? current.filter((entry) => entry !== scope)
        : [...current, scope],
    );
  }

  async function saveKeyScopes() {
    if (
      !accessToken ||
      !scopeEditKey ||
      !canManageSelectedDeveloperApi ||
      scopeDraft.length === 0
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateDeveloperApiKeyScopes(
        accessToken,
        scopeEditKey.id,
        scopeDraft,
        storeScoped,
      );
      setKeys((current) =>
        current.map((key) => (key.id === updated.id ? updated : key)),
      );
      setScopeEditKey(null);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function deleteKey(keyId: string) {
    if (!accessToken || !canManageSelectedDeveloperApi) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await deleteDeveloperApiKey(accessToken, keyId, storeScoped);
      setKeys((current) => current.filter((key) => key.id !== keyId));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function saveWebhook() {
    if (!accessToken || !canManageWebhookForSelection) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (webhookDraft.id) {
        const updated = await updateDeveloperApiWebhook(
          accessToken,
          webhookDraft.id,
          {
            url: webhookDraft.url,
            subscribedEvents: webhookDraft.subscribedEvents,
            enabled: webhookDraft.enabled,
          },
          storeScoped,
        );
        setWebhooks((current) =>
          current.map((endpoint) =>
            endpoint.id === updated.id ? updated : endpoint,
          ),
        );
      } else {
        const created = await createDeveloperApiWebhook(
          accessToken,
          {
            storeId: selectedStoreId,
            url: webhookDraft.url,
            subscribedEvents: webhookDraft.subscribedEvents,
          },
          storeScoped,
        );
        setWebhooks((current) => [created, ...current]);
        setWebhookSecret({ url: created.url, secret: created.secret });
        setWebhookSecretCopied(false);
      }
      setWebhookDraft(defaultWebhookDraft);
      setWebhookOpen(false);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function setWebhookEnabled(
    endpoint: DeveloperApiWebhookEndpoint,
    enabled: boolean,
  ) {
    if (!accessToken || !canManageSelectedDeveloperApi) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = enabled
        ? await updateDeveloperApiWebhook(
            accessToken,
            endpoint.id,
            {
              enabled: true,
            },
            storeScoped,
          )
        : await disableDeveloperApiWebhook(
            accessToken,
            endpoint.id,
            storeScoped,
          ).then(() => ({ ...endpoint, status: "DISABLED" as const }));
      setWebhooks((current) =>
        current.map((item) => (item.id === endpoint.id ? updated : item)),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function copySecret() {
    if (!createdSecret) {
      return;
    }
    await navigator.clipboard.writeText(createdSecret.secret);
    setSecretCopied(true);
  }

  async function copyWebhookSecret() {
    if (!webhookSecret) {
      return;
    }
    await navigator.clipboard.writeText(webhookSecret.secret);
    setWebhookSecretCopied(true);
  }

  function openWebhookDialog(endpoint?: DeveloperApiWebhookEndpoint) {
    setWebhookDraft(
      endpoint
        ? {
            id: endpoint.id,
            url: endpoint.url,
            subscribedEvents: endpoint.subscribedEvents,
            enabled: endpoint.status === "ACTIVE",
          }
        : defaultWebhookDraft,
    );
    setWebhookOpen(true);
  }

  function toggleScope(scope: DeveloperApiKeyScope) {
    setDraft((current) => {
      const selected = current.scopes.includes(scope);
      const scopes = selected
        ? current.scopes.filter((entry) => entry !== scope)
        : [...current.scopes, scope];
      return { ...current, scopes };
    });
  }

  function toggleWebhookEvent(event: DeveloperApiWebhookEvent) {
    setWebhookDraft((current) => {
      const selected = current.subscribedEvents.includes(event);
      const subscribedEvents = selected
        ? current.subscribedEvents.filter((entry) => entry !== event)
        : [...current.subscribedEvents, event];
      return { ...current, subscribedEvents };
    });
  }

  if (
    platformAccess &&
    !hasPlatformDeveloperAccess &&
    !hasStoreDeveloperAccess
  ) {
    return (
      <PageContainer>
        <PageHeader
          title="Developer / API"
          description="Your Store needs the Public API plan feature and a Developer API view or manage permission to access this page."
        />
      </PageContainer>
    );
  }

  if (hasPlatformDeveloperAccess && platformOverviewMode) {
    return (
      <DeveloperApiPlatformDashboard
        accessToken={accessToken}
        onSelectStore={(storeId) => {
          setSelectedStoreId(storeId);
          setPlatformOverviewMode(false);
        }}
      />
    );
  }

  return (
    <PageContainer width="wide">
      <PageHeader
        eyebrow="Developer"
        title="Developer / API"
        description={
          hasPlatformDeveloperAccess
            ? `Detailed API keys, usage and webhooks for ${selectedStoreName || "all accessible Stores"}.`
            : `Manage API keys, track Public API usage and configure webhooks for ${selectedStoreName || "your Store"}.`
        }
        actions={
          hasPlatformDeveloperAccess ? (
            <Button
              variant="outline"
              onClick={() => setPlatformOverviewMode(true)}
            >
              Platform overview
            </Button>
          ) : null
        }
      />

      {error ? (
        <PageSection>
          <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <ShieldAlertIcon size={18} aria-hidden="true" />
            {error}
          </div>
        </PageSection>
      ) : null}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (typeof value === "string") setActiveTab(value);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b">
          <TabsList
            aria-label="Developer API sections"
            className="gap-1 border-0 p-0"
          >
            <TabsTrigger
              value="usage"
              className="min-h-12 gap-2 rounded-none border-b-[3px] border-transparent px-4 text-base data-active:border-primary data-active:bg-transparent data-active:text-foreground data-active:hover:bg-transparent"
            >
              <ActivityIcon size={17} aria-hidden="true" /> Usage
            </TabsTrigger>
            <TabsTrigger
              value="keys"
              className="min-h-12 gap-2 rounded-none border-b-[3px] border-transparent px-4 text-base data-active:border-primary data-active:bg-transparent data-active:text-foreground data-active:hover:bg-transparent"
            >
              <KeyRoundIcon size={17} aria-hidden="true" /> API Keys
            </TabsTrigger>
            <TabsTrigger
              value="webhooks"
              className="min-h-12 gap-2 rounded-none border-b-[3px] border-transparent px-4 text-base data-active:border-primary data-active:bg-transparent data-active:text-foreground data-active:hover:bg-transparent"
            >
              <WebhookIcon size={17} aria-hidden="true" /> Webhooks
            </TabsTrigger>
          </TabsList>
          <div className="flex flex-wrap items-center gap-3 pb-2">
            {hasPlatformDeveloperAccess ? (
              <SelectMenu
                ariaLabel="Store"
                value={selectedStoreId}
                options={[
                  { value: "", label: "All Stores" },
                  ...storeOptions.map((store) => ({
                    value: store.id,
                    label: store.name,
                  })),
                ]}
                onChange={(storeId) => {
                  setSelectedStoreId(storeId);
                  setActiveTab("usage");
                }}
              />
            ) : !canManageSelectedDeveloperApi ? (
              <Badge variant="outline" className="gap-1.5">
                <EyeIcon size={14} aria-hidden="true" /> Read only
              </Badge>
            ) : null}
            <Button variant="outline" onClick={() => void refreshAll()}>
              <RefreshCwIcon aria-hidden="true" /> Refresh
            </Button>
          </div>
        </div>

        <TabsContent value="usage" className="space-y-4">
          <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[minmax(12rem,0.8fr)_minmax(13rem,0.8fr)_minmax(16rem,1.2fr)]">
            <label className="flex min-w-0 flex-col gap-2 text-sm">
              <span className="font-medium">Usage range</span>
              <SelectMenu
                ariaLabel="Usage range"
                value={usageRange}
                options={[
                  { value: "today", label: "Today" },
                  { value: "7d", label: "Last 7 days" },
                  { value: "30d", label: "Last 30 days" },
                  { value: "90d", label: "Last 90 days" },
                ]}
                onChange={setUsageRange}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2 text-sm">
              <span className="font-medium">Catalog source</span>
              <SelectMenu
                ariaLabel="Catalog source"
                value={usageCatalogSource}
                options={[
                  { value: "", label: "All sources" },
                  ...catalogSources,
                ]}
                onChange={setUsageCatalogSource}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2 text-sm md:col-span-2 xl:col-span-1">
              <span className="font-medium">Product search</span>
              <div className="relative">
                <LayersIcon
                  size={16}
                  className="pointer-events-none absolute left-3 top-3 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  className="pl-9"
                  value={usageProductQuery}
                  onChange={(event) => setUsageProductQuery(event.target.value)}
                  placeholder="Name, SKU or external ID"
                />
              </div>
            </label>
          </div>

          {loadingConsole ? (
            <div className="flex items-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
              <LoaderCircleIcon
                size={17}
                className="animate-spin"
                aria-hidden="true"
              />
              Loading usage...
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                <SummaryTile
                  label="Runs"
                  value={usage?.totals.runsCreated ?? 0}
                  icon={<PlayIcon />}
                />
                <SummaryTile
                  label="Completed"
                  value={usage?.totals.completedRuns ?? 0}
                  icon={<CheckCircleIcon />}
                />
                <SummaryTile
                  label="Processing"
                  value={usage?.totals.processingRuns ?? 0}
                  icon={<LoaderCircleIcon />}
                />
                <SummaryTile
                  label="Failed"
                  value={usage?.totals.failedRuns ?? 0}
                  icon={<XCircleIcon />}
                />
                <SummaryTile
                  label="Generated"
                  value={usage?.totals.generatedLooks ?? 0}
                  icon={<ActivityIcon />}
                />
                <SummaryTile
                  label="Downloads"
                  value={usage?.totals.downloadsCompleted ?? 0}
                  icon={<DownloadIcon />}
                />
              </div>
              <DailyUsageChart rows={usage?.dailyUsage ?? []} />
              <div className="grid gap-4 xl:grid-cols-2">
                <TableContainer
                  title="Catalog sources"
                  description="Try-On activity grouped by catalog source."
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Source</TableHead>
                        <TableHead>Runs</TableHead>
                        <TableHead>Generated</TableHead>
                        <TableHead>Downloads</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {usage?.catalogSourceUsage.length ? (
                        usage.catalogSourceUsage.map((row) => (
                          <TableRow key={row.catalogSource ?? "UNSPECIFIED"}>
                            <TableCell className="font-medium">
                              {formatCatalogSource(row.catalogSource)}
                            </TableCell>
                            <TableCell>{row.runsCreated}</TableCell>
                            <TableCell>{row.generatedLooks}</TableCell>
                            <TableCell>{row.downloadsCompleted}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4}>
                            <EmptyState
                              icon={<LayersIcon />}
                              title="No catalog source activity for this range."
                            />
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
                <TableContainer
                  title="Product references"
                  description="Products used in Public API Try-On runs."
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Runs</TableHead>
                        <TableHead>Downloads</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {usage?.productUsage.length ? (
                        usage.productUsage.map((row) => (
                          <TableRow
                            key={`${row.selfxProductId ?? ""}:${row.externalProductId ?? ""}:${row.externalVariantId ?? ""}:${row.sku ?? ""}:${row.productName ?? ""}`}
                          >
                            <TableCell>
                              <div className="font-medium">
                                {formatProductReference(row)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatProductSubtext(row)}
                              </div>
                            </TableCell>
                            <TableCell>
                              {formatCatalogSource(row.catalogSource ?? null)}
                            </TableCell>
                            <TableCell>{row.runsCreated}</TableCell>
                            <TableCell>{row.downloadsCompleted}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4}>
                            <EmptyState
                              icon={<LinkIcon />}
                              title="No product references for this range."
                            />
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="keys" className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(20rem,1.5fr)]">
            <SummaryTile
              label="Total keys"
              value={keys.length}
              icon={<KeyRoundIcon />}
            />
            <SummaryTile
              label="Active"
              value={activeKeys}
              icon={<ShieldCheckIcon />}
            />
            <div className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldAlertIcon size={21} aria-hidden="true" />
              </span>
              <span>
                Use separate keys per integration and revoke unused keys. Full
                secrets are shown only at creation.
              </span>
            </div>
          </div>
          <TableContainer
            title="API Keys"
            description={
              selectedStoreName
                ? `Keys for ${selectedStoreName}.`
                : "Keys across all accessible Stores."
            }
            actions={
              canManageSelectedDeveloperApi ? (
                <Button
                  disabled={!canCreate}
                  onClick={() => setCreateOpen(true)}
                  title={
                    selectedStoreId
                      ? undefined
                      : "Choose one Store before creating an API key."
                  }
                >
                  <PlusIcon aria-hidden="true" /> Create API Key
                </Button>
              ) : null
            }
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Prefix</TableHead>
                  <TableHead>Environment</TableHead>
                  <TableHead>Scopes</TableHead>
                  <TableHead>Last Used</TableHead>
                  <TableHead>Status</TableHead>
                  {canManageSelectedDeveloperApi ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={canManageSelectedDeveloperApi ? 7 : 6}>
                      <EmptyState
                        icon={<LoaderCircleIcon className="animate-spin" />}
                        title="Loading API keys..."
                      />
                    </TableCell>
                  </TableRow>
                ) : keys.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canManageSelectedDeveloperApi ? 7 : 6}>
                      <EmptyState
                        icon={<KeyRoundIcon />}
                        title="No Developer API keys have been created yet."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  keys.map((key) => (
                    <TableRow key={key.id}>
                      <TableCell>
                        <div className="font-medium">{key.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {key.storeName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="rounded-md border bg-muted/40 px-2 py-1 text-xs">
                          {key.keyPrefix}...
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            key.environment === "LIVE"
                              ? "border-orange-200 bg-orange-50 text-orange-700"
                              : "border-blue-200 bg-blue-50 text-blue-700"
                          }
                        >
                          {key.environment.toLowerCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-72 flex-wrap gap-1.5">
                          {key.scopes.map((scope) => (
                            <Badge key={scope} variant="secondary">
                              {scope}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(key.lastUsedAt)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={key.status} />
                      </TableCell>
                      {canManageSelectedDeveloperApi ? (
                        <TableCell className="text-right">
                          {key.status === "ACTIVE" ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={saving}
                                onClick={() => openScopeEditor(key)}
                              >
                                <PencilIcon aria-hidden="true" /> Edit scopes
                              </Button>
                              <ConfirmDialog
                                title="Revoke API key?"
                                description={`Revoke ${key.name}? Existing integrations using this key will stop working.`}
                                confirmLabel="Revoke"
                                destructive
                                onConfirm={() => void revokeKey(key.id)}
                                trigger={
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={saving}
                                  >
                                    <BanIcon aria-hidden="true" /> Revoke
                                  </Button>
                                }
                              />
                            </div>
                          ) : (
                            <ConfirmDialog
                              title="Delete revoked API key?"
                              description={`Delete ${key.name} from the API key list? Its credential will be permanently unusable, while usage and audit history remain.`}
                              confirmLabel="Delete key"
                              destructive
                              onConfirm={() => void deleteKey(key.id)}
                              trigger={
                                <Button
                                  variant="outline"
                                  size="icon"
                                  disabled={saving}
                                  aria-label={`Delete revoked API key ${key.name}`}
                                  title="Delete revoked key"
                                >
                                  <Trash2Icon aria-hidden="true" />
                                </Button>
                              }
                            />
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </TabsContent>

        <TabsContent value="webhooks" className="space-y-4">
          <TableContainer
            title="Webhooks"
            description="Send signed events when Public API Try-On runs complete or fail."
            actions={
              canManageSelectedDeveloperApi ? (
                <Button
                  disabled={!canManageWebhookForSelection || saving}
                  onClick={() => openWebhookDialog()}
                  title={
                    selectedStoreId
                      ? undefined
                      : "Choose one Store before creating a webhook."
                  }
                >
                  <WebhookIcon aria-hidden="true" /> Add webhook
                </Button>
              ) : null
            }
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Latest delivery</TableHead>
                  <TableHead>Status</TableHead>
                  {canManageSelectedDeveloperApi ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingConsole ? (
                  <TableRow>
                    <TableCell colSpan={canManageSelectedDeveloperApi ? 5 : 4}>
                      <EmptyState
                        icon={<LoaderCircleIcon className="animate-spin" />}
                        title="Loading webhooks..."
                      />
                    </TableCell>
                  </TableRow>
                ) : webhooks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canManageSelectedDeveloperApi ? 5 : 4}>
                      <EmptyState
                        icon={<WebhookIcon />}
                        title="No webhook endpoints have been configured yet."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  webhooks.map((endpoint) => (
                    <TableRow key={endpoint.id}>
                      <TableCell>
                        <div className="max-w-lg truncate font-medium">
                          {endpoint.url}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {endpoint.storeName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-72 flex-wrap gap-1.5">
                          {endpoint.subscribedEvents.map((event) => (
                            <Badge key={event} variant="secondary">
                              {formatWebhookEvent(event)}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {endpoint.latestDelivery ? (
                          <>
                            {endpoint.latestDelivery.status.toLowerCase()} at{" "}
                            {formatDateTime(endpoint.latestDelivery.createdAt)}
                          </>
                        ) : (
                          "No deliveries yet"
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={endpoint.status} />
                      </TableCell>
                      {canManageSelectedDeveloperApi ? (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={saving}
                              onClick={() => openWebhookDialog(endpoint)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={saving}
                              onClick={() =>
                                void setWebhookEnabled(
                                  endpoint,
                                  endpoint.status !== "ACTIVE",
                                )
                              }
                            >
                              {endpoint.status === "ACTIVE"
                                ? "Disable"
                                : "Enable"}
                            </Button>
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TableContainer
            title="Recent deliveries"
            description="Latest webhook attempts for the selected Store."
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingConsole ? (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <EmptyState
                        icon={<LoaderCircleIcon className="animate-spin" />}
                        title="Loading deliveries..."
                      />
                    </TableCell>
                  </TableRow>
                ) : deliveries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <EmptyState
                        icon={<ActivityIcon />}
                        title="No deliveries yet."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  deliveries.map((delivery) => (
                    <TableRow key={delivery.id}>
                      <TableCell>
                        <div className="font-medium">
                          {formatWebhookEvent(delivery.eventType)}
                        </div>
                        <div className="max-w-56 truncate text-xs text-muted-foreground">
                          {delivery.endpointUrl}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {delivery.status.toLowerCase()}
                          {delivery.httpStatus ? ` ${delivery.httpStatus}` : ""}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(delivery.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(scopeEditKey)}
        onOpenChange={(open) => {
          if (!open) setScopeEditKey(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit API key scopes</DialogTitle>
            <DialogDescription>
              Update permissions for {scopeEditKey?.name}. The same key stays in
              place; removed permissions stop working immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {apiKeyScopes.map((scope) => (
              <label
                key={scope.value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
              >
                <input
                  type="checkbox"
                  checked={scopeDraft.includes(scope.value)}
                  onChange={() => toggleScopeEdit(scope.value)}
                  className="mt-1 size-4"
                />
                <span>
                  <span className="block font-medium">{scope.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {scope.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScopeEditKey(null)}>
              Cancel
            </Button>
            <Button
              disabled={saving || scopeDraft.length === 0}
              onClick={() => void saveKeyScopes()}
            >
              Save scopes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>
              Create a scoped key for {selectedStoreName || "this Store"}. The
              secret will be visible only once.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="flex flex-col gap-2 text-sm">
              <span>Name</span>
              <Input
                value={draft.name}
                maxLength={120}
                placeholder="Website integration"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </label>
            <div className="flex flex-col gap-2 text-sm">
              <Label>Environment</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["TEST", "LIVE"] as const).map((environment) => (
                  <Button
                    key={environment}
                    type="button"
                    variant={
                      draft.environment === environment ? "default" : "outline"
                    }
                    onClick={() =>
                      setDraft((current) => ({ ...current, environment }))
                    }
                  >
                    {environment === "TEST" ? "Test" : "Live"}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              <Label>Scopes</Label>
              <div className="grid gap-2">
                {apiKeyScopes.map((scope) => (
                  <label
                    key={scope.value}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
                  >
                    <input
                      type="checkbox"
                      checked={draft.scopes.includes(scope.value)}
                      onChange={() => toggleScope(scope.value)}
                      className="mt-1 size-4"
                    />
                    <span>
                      <span className="block font-medium">{scope.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {scope.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || !draft.name.trim() || draft.scopes.length < 1}
              onClick={() => void createKey()}
            >
              <KeyRoundIcon aria-hidden="true" />
              Create Key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={webhookOpen} onOpenChange={setWebhookOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {webhookDraft.id ? "Edit Webhook" : "Add Webhook"}
            </DialogTitle>
            <DialogDescription>
              SelfX will send signed HTTPS events for{" "}
              {selectedStoreName || "this Store"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="flex flex-col gap-2 text-sm">
              <span>Endpoint URL</span>
              <Input
                value={webhookDraft.url}
                maxLength={2048}
                placeholder="https://example.com/selfx/webhooks"
                onChange={(event) =>
                  setWebhookDraft((current) => ({
                    ...current,
                    url: event.target.value,
                  }))
                }
              />
            </label>
            <div className="flex flex-col gap-2 text-sm">
              <Label>Events</Label>
              <div className="grid gap-2">
                {webhookEvents.map((event) => (
                  <label
                    key={event.value}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border p-3"
                  >
                    <input
                      type="checkbox"
                      checked={webhookDraft.subscribedEvents.includes(
                        event.value,
                      )}
                      onChange={() => toggleWebhookEvent(event.value)}
                      className="size-4"
                    />
                    <span className="font-medium">{event.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {webhookDraft.id ? (
              <label className="flex cursor-pointer items-center justify-between rounded-lg border p-3 text-sm">
                <span>
                  <span className="block font-medium">Endpoint active</span>
                  <span className="block text-xs text-muted-foreground">
                    Disabled endpoints keep their history but receive no events.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={webhookDraft.enabled}
                  onChange={(event) =>
                    setWebhookDraft((current) => ({
                      ...current,
                      enabled: event.target.checked,
                    }))
                  }
                  className="size-4"
                />
              </label>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setWebhookDraft(defaultWebhookDraft);
                setWebhookOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={
                saving ||
                !webhookDraft.url.trim() ||
                webhookDraft.subscribedEvents.length < 1
              }
              onClick={() => void saveWebhook()}
            >
              <LinkIcon aria-hidden="true" />
              {webhookDraft.id ? "Save Webhook" : "Add Webhook"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(createdSecret)}
        onOpenChange={(open) => {
          if (!open) {
            setCreatedSecret(null);
            setSecretCopied(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy API Secret</DialogTitle>
            <DialogDescription>
              This secret for {createdSecret?.name} is shown only once. Store it
              securely before closing.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3">
            <code className="block break-all text-sm">
              {createdSecret?.secret}
            </code>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatedSecret(null)}>
              Done
            </Button>
            <Button onClick={() => void copySecret()}>
              {secretCopied ? (
                <CheckCircleIcon aria-hidden="true" />
              ) : (
                <CopyIcon aria-hidden="true" />
              )}
              {secretCopied ? "Copied" : "Copy Secret"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(webhookSecret)}
        onOpenChange={(open) => {
          if (!open) {
            setWebhookSecret(null);
            setWebhookSecretCopied(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy Webhook Secret</DialogTitle>
            <DialogDescription>
              This signing secret for {webhookSecret?.url} is shown only once.
              Use it to verify SelfX webhook signatures.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3">
            <code className="block break-all text-sm">
              {webhookSecret?.secret}
            </code>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWebhookSecret(null)}>
              Done
            </Button>
            <Button onClick={() => void copyWebhookSecret()}>
              {webhookSecretCopied ? (
                <CheckCircleIcon aria-hidden="true" />
              ) : (
                <CopyIcon aria-hidden="true" />
              )}
              {webhookSecretCopied ? "Copied" : "Copy Secret"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function SummaryTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-[18px]"
        >
          {icon ?? <BarChart3Icon aria-hidden="true" />}
        </span>
        <span>{label}</span>
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}

function EmptyState({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex min-h-24 flex-col items-center justify-center gap-2 py-4 text-center text-sm text-muted-foreground">
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5"
      >
        {icon}
      </span>
      <span>{title}</span>
    </div>
  );
}

function DailyUsageChart({ rows }: { rows: DeveloperApiDailyUsage[] }) {
  const max = Math.max(1, ...rows.map((row) => row.runsCreated));
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold">Daily API activity</h3>
        <p className="text-xs text-muted-foreground">
          Try-On requests by day. The range and product filters above apply.
        </p>
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <div className="flex h-32 min-w-[480px] items-end gap-1 border-b px-1">
            {rows.map((row) => (
              <div
                key={row.date}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                title={`${row.date}: ${row.runsCreated} requests, ${row.generatedLooks} generated`}
              >
                <div
                  className="w-full rounded-t bg-primary/80 group-hover:bg-primary"
                  style={{
                    height: row.runsCreated
                      ? Math.max(4, Math.round((row.runsCreated / max) * 104))
                      : 0,
                  }}
                />
                <span className="mt-2 h-4 truncate text-center text-[9px] text-muted-foreground">
                  {rows.length <= 10 || row.date.endsWith("-01")
                    ? new Intl.DateTimeFormat(undefined, {
                        month: "numeric",
                        day: "numeric",
                        timeZone: "UTC",
                      }).format(new Date(`${row.date}T00:00:00Z`))
                    : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-sm text-muted-foreground">
          No API activity in this period.
        </div>
      )}
    </div>
  );
}

function storeOptionFromAdminStore(store: AdminStore): StoreOption {
  return { id: store.id, name: store.name };
}

function formatWebhookEvent(value: string): string {
  if (value === "try_on.completed") {
    return "Completed";
  }
  if (value === "try_on.failed") {
    return "Failed";
  }
  return value;
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "Never";
  }
  return <RegionalDateTime value={value} />;
}

function formatCatalogSource(value: DeveloperApiCatalogSource | null): string {
  return (
    catalogSources.find((source) => source.value === value)?.label ??
    "Unspecified"
  );
}

function formatProductReference(
  row: NonNullable<DeveloperApiUsageSummary["productUsage"][number]>,
): string {
  return (
    row.productName ??
    row.sku ??
    row.externalVariantId ??
    row.externalProductId ??
    row.selfxProductId ??
    "Product reference"
  );
}

function formatProductSubtext(
  row: NonNullable<DeveloperApiUsageSummary["productUsage"][number]>,
): string {
  const parts = [
    row.sku ? `SKU ${row.sku}` : null,
    row.externalVariantId ??
      row.externalProductId ??
      row.selfxProductId ??
      null,
    row.price && row.currency ? `${row.currency} ${row.price}` : null,
  ].filter(Boolean);
  return parts.join(" · ") || "No additional reference";
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  return "Developer API settings could not be loaded.";
}
