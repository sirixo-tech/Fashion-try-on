"use client";
import {
  formatRegionalDate,
  useRegionalSettings,
} from "@/lib/regional-settings";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2Icon,
  CreditCardIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SparklesIcon,
  StoreIcon,
  Trash2Icon,
  SearchIcon,
} from "lucide-react";

import {
  Badge,
  AdminUiScope,
  Button,
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  Input,
  StatusBadge,
  buttonVariants,
  useToast,
  ControlTooltip,
} from "@selfx/ui";

import { SafeApiError } from "@/lib/api";
import {
  getCurrentPlatformAccess,
  type CurrentPlatformAccess,
} from "@/lib/access-control";
import {
  listPlanFeatures,
  listPricingPlans,
  updatePricingPlan,
  type PlanFeature,
  type PricingPlan,
  type PricingPlanStatus,
} from "@/lib/pricing";
import { useSession } from "@/lib/session";

export default function PricingControlPage() {
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<PricingPlanStatus | "ALL">(
    "ALL",
  );
  const [features, setFeatures] = useState<PlanFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [changingPlanId, setChangingPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [platformAccess, setPlatformAccess] =
    useState<CurrentPlatformAccess | null>(null);
  const [accessLoading, setAccessLoading] = useState(true);
  const { showToast } = useToast();

  const canViewPricing = Boolean(
    platformAccess?.isSuperadmin ||
    platformAccess?.permissions.includes("PRICING_VIEW") ||
    platformAccess?.permissions.includes("PRICING_MANAGE"),
  );
  const canManagePricing = Boolean(
    platformAccess?.isSuperadmin ||
    platformAccess?.permissions.includes("PRICING_MANAGE"),
  );

  const loadPlans = useCallback(async () => {
    if (!accessToken || !canViewPricing) {
      setPlans([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [nextPlans, nextFeatures] = await Promise.all([
        listPricingPlans(accessToken),
        listPlanFeatures(accessToken),
      ]);
      setPlans(nextPlans);
      setFeatures(nextFeatures);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [accessToken, canViewPricing]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  useEffect(() => {
    if (!accessToken) {
      setPlatformAccess(null);
      setAccessLoading(false);
      return;
    }
    let cancelled = false;
    setAccessLoading(true);
    getCurrentPlatformAccess(accessToken)
      .then((access) => {
        if (!cancelled) {
          setPlatformAccess(access);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPlatformAccess({ isSuperadmin: false, permissions: [] });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAccessLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function changePlanStatus(
    plan: PricingPlan,
    status: PricingPlanStatus,
  ) {
    if (!accessToken || !canManagePricing || plan.status === status) {
      return;
    }
    setChangingPlanId(plan.id);
    setError(null);
    try {
      const archived = await updatePricingPlan(accessToken, plan.id, {
        status,
      });
      setPlans((current) =>
        current.map((item) => (item.id === archived.id ? archived : item)),
      );
      showToast({
        variant: "success",
        title: status === "ARCHIVED" ? "Plan archived" : "Plan reactivated",
        description: `${archived.name} ${status === "ARCHIVED" ? "archived" : "reactivated"} successfully.`,
      });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setChangingPlanId(null);
    }
  }

  const visiblePlans = plans.filter(
    (plan) =>
      (statusFilter === "ALL" || plan.status === statusFilter) &&
      (!query.trim() ||
        `${plan.name} ${plan.code}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );

  if (accessLoading) {
    return (
      <AdminUiScope>
        <PageContainer>
          <LoadingState label="Checking pricing access" />
        </PageContainer>
      </AdminUiScope>
    );
  }

  if (!canViewPricing) {
    return (
      <AdminUiScope>
        <div className="flex min-h-[calc(100dvh-3.75rem)] items-center justify-center p-4">
          <ErrorState
            title="Plans are platform-only"
            description="Only SelfX platform roles can view or manage pricing plans."
          />
        </div>
      </AdminUiScope>
    );
  }

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Platform"
          title="Plans"
          description="Central plan, credit and kiosk rental configuration."
          status={
            <Badge variant="secondary">
              {loading ? "Loading…" : `${plans.length} plans`}
            </Badge>
          }
          actions={
            <>
              <Link
                href="/app/platform/pricing/features"
                className={buttonVariants({ variant: "outline" })}
              >
                <SparklesIcon aria-hidden="true" />
                Feature labels
              </Link>
              <Button
                variant="outline"
                disabled={loading}
                onClick={() => void loadPlans()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
              {canManagePricing ? (
                <Link
                  href="/app/platform/pricing/new"
                  className={buttonVariants({ variant: "default" })}
                >
                  <PlusIcon aria-hidden="true" />
                  New plan
                </Link>
              ) : (
                <Button variant="secondary" disabled>
                  <PlusIcon aria-hidden="true" />
                  New plan
                </Button>
              )}
            </>
          }
        />

        {error ? (
          <PageSection>
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              {error}
            </div>
          </PageSection>
        ) : null}

        <PageSection>
          <div className="mb-5 flex w-full flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 basis-64">
              <span className="sr-only">Search plans</span>
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="pl-9"
                placeholder="Search plan name or code"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <SelectMenu
              ariaLabel="Plan status"
              value={statusFilter}
              options={[
                { value: "ALL", label: "All plans" },
                { value: "ACTIVE", label: "Active" },
                { value: "INACTIVE", label: "Inactive" },
                { value: "ARCHIVED", label: "Archived" },
              ]}
              className="w-full sm:w-48"
              onChange={setStatusFilter}
            />
            {query || statusFilter !== "ALL" ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("ALL");
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
          {loading ? (
            <LoadingState label="Loading pricing plans" />
          ) : error && plans.length === 0 ? (
            <ErrorState
              title="Plans unavailable"
              description="Use Refresh to try loading the plan list again."
            />
          ) : visiblePlans.length === 0 ? (
            <EmptyState
              title={
                plans.length === 0
                  ? "No pricing plans yet"
                  : "No matching plans"
              }
              description={
                plans.length === 0
                  ? "Create the first plan to control Try-On credits, trial credits, supported channels and kiosk rental limits."
                  : "Change your search or status filter to view existing plans."
              }
              action={
                canManagePricing
                  ? {
                      label: "New plan",
                      href: "/app/platform/pricing/new",
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visiblePlans.map((plan) => (
                <PricingPlanCard
                  key={plan.id}
                  plan={plan}
                  features={features}
                  canManage={canManagePricing}
                  archiving={changingPlanId === plan.id}
                  onArchive={() => void changePlanStatus(plan, "ARCHIVED")}
                  onReactivate={() => void changePlanStatus(plan, "ACTIVE")}
                />
              ))}
            </div>
          )}
        </PageSection>
      </PageContainer>
    </AdminUiScope>
  );
}

function PricingPlanCard({
  plan,
  features,
  canManage,
  archiving,
  onArchive,
  onReactivate,
}: {
  plan: PricingPlan;
  features: PlanFeature[];
  canManage: boolean;
  archiving: boolean;
  onArchive: () => void;
  onReactivate: () => void;
}) {
  const archived = plan.status === "ARCHIVED";
  const featureItems = featureItemsForKeys(plan.featureKeys, features);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const { settings: regionalSettings } = useRegionalSettings();
  const hiddenFeatureCount = Math.max(featureItems.length - 5, 0);
  const supportsLocations =
    plan.storeLocationLimit === null || plan.storeLocationLimit > 0;

  return (
    <>
      <Card className={archived ? "opacity-70" : undefined}>
        <CardHeader className="gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <CreditCardIcon aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="break-words text-lg">{plan.name}</CardTitle>
              <div className="truncate text-xs text-muted-foreground">
                {plan.code}
              </div>
            </div>
          </div>
          <CardAction>
            <StatusBadge status={plan.status} label={plan.status} />
          </CardAction>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <PlanMetric
              label={
                plan.billingMode === "POSTPAID_PAYG"
                  ? "Per credit · postpaid"
                  : "One-time credit pack"
              }
              value={money(
                plan.billingMode === "POSTPAID_PAYG"
                  ? (plan.creditUnitPriceCents ?? 0)
                  : plan.monthlyPriceCents,
                plan.currency,
              )}
            />
            <PlanMetric
              label="Credits"
              value={
                plan.billingMode === "POSTPAID_PAYG"
                  ? "No limit"
                  : number(plan.includedCredits)
              }
              meta={
                plan.billingMode === "POSTPAID_PAYG"
                  ? "Successful generations only"
                  : `${number(plan.trialCredits)} trial`
              }
            />
            {supportsLocations ? (
              <PlanMetric
                label="Locations"
                value={locationLimitLabel(plan.storeLocationLimit)}
              />
            ) : null}
          </div>

          <div className="border-t pt-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <SparklesIcon size={16} aria-hidden="true" />
              Channels
            </div>
            <div className="flex flex-wrap gap-2">
              {plan.channels.map((channel) => (
                <Badge key={channel} variant="secondary">
                  {channelLabel(channel)}
                </Badge>
              ))}
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Included features
            </div>
            {featureItems.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No features assigned yet.
              </div>
            ) : (
              <ul className="grid gap-2 text-sm">
                {featureItems.slice(0, 5).map((feature) => (
                  <FeatureListItem key={feature.key} feature={feature} />
                ))}
              </ul>
            )}
            {hiddenFeatureCount > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="mt-2 h-auto px-0 text-xs"
                onClick={() => setFeaturesOpen(true)}
              >
                +{hiddenFeatureCount} more
              </Button>
            ) : null}
          </div>
        </CardContent>

        <CardFooter className="justify-between gap-3">
          <ControlTooltip
            content={`Updated ${formatRegionalDate(plan.updatedAt, regionalSettings)}`}
          >
            <div
              className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
              tabIndex={0}
            >
              <StoreIcon size={15} aria-hidden="true" className="shrink-0" />
              <span className="truncate">
                {number(plan.assignedStoreCount)}{" "}
                {plan.assignedStoreCount === 1 ? "store" : "stores"}
              </span>
            </div>
          </ControlTooltip>
          <div className="flex shrink-0 items-center gap-2">
            <ControlTooltip content="Edit plan">
              <Link
                href={`/app/platform/pricing/${plan.id}/edit`}
                aria-label={`Edit ${plan.name}`}
                className={buttonVariants({
                  variant: "outline",
                  size: "icon-sm",
                })}
              >
                <PencilIcon aria-hidden="true" />
              </Link>
            </ControlTooltip>
            {archived ? (
              <ConfirmDialog
                size="compact"
                title="Reactivate plan?"
                description={`${plan.name} will become available for new Store assignments again.`}
                confirmLabel="Reactivate"
                onConfirm={onReactivate}
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canManage || archiving}
                  >
                    <RefreshCwIcon aria-hidden="true" /> Reactivate
                  </Button>
                }
              />
            ) : (
              <ConfirmDialog
                size="compact"
                title="Archive plan?"
                description={`${plan.name} will be hidden from available plan lists, but kept for reporting and historical subscriptions.`}
                confirmLabel="Archive"
                destructive
                onConfirm={onArchive}
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Archive ${plan.name}`}
                    title="Archive plan"
                    disabled={!canManage || archiving}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                }
              />
            )}
          </div>
        </CardFooter>
      </Card>

      <Dialog open={featuresOpen} onOpenChange={setFeaturesOpen}>
        <DialogContent size="standard">
          <DialogHeader>
            <DialogTitle>{plan.name} features</DialogTitle>
            <DialogDescription>
              {number(featureItems.length)} features included on this plan.
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            {featureItems.length === 0 ? (
              <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
                No features assigned yet.
              </div>
            ) : (
              <ul className="grid gap-2">
                {featureItems.map((feature) => (
                  <FeatureListItem
                    key={feature.key}
                    feature={feature}
                    spacious
                  />
                ))}
              </ul>
            )}
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFeaturesOpen(false)}
            >
              Close
            </Button>
            <Link
              href={`/app/platform/pricing/${plan.id}/edit`}
              className={buttonVariants({ variant: "default" })}
            >
              <PencilIcon aria-hidden="true" />
              Edit plan
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type PlanFeatureItem = {
  key: string;
  label: string;
  description: string | null;
};

function FeatureListItem({
  feature,
  spacious = false,
}: {
  feature: PlanFeatureItem;
  spacious?: boolean;
}) {
  return (
    <li
      className={
        spacious
          ? "flex items-start gap-3 rounded-lg border bg-muted/30 p-3 text-sm"
          : "flex items-start gap-2"
      }
    >
      <CheckCircle2Icon
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-emerald-600"
      />
      <span className="min-w-0">
        <span className="block">{feature.label}</span>
        {spacious && feature.description ? (
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
            {feature.description}
          </span>
        ) : null}
      </span>
    </li>
  );
}

function featureItemsForKeys(
  featureKeys: string[],
  features: PlanFeature[],
): PlanFeatureItem[] {
  const featureDetails = new Map(
    features.map((feature) => [
      feature.key,
      {
        label: feature.displayName,
        description: feature.description,
      },
    ]),
  );
  return featureKeys.map((key) => {
    const feature = featureDetails.get(key);
    return {
      key,
      label: feature?.label ?? key,
      description: feature?.description ?? null,
    };
  });
}

function PlanMetric({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta?: string;
}) {
  return (
    <div className="min-w-0 border-l pl-3">
      <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 break-words text-lg font-semibold">{value}</div>
      {meta ? (
        <div className="text-xs text-muted-foreground">{meta}</div>
      ) : null}
    </div>
  );
}

function channelLabel(channel: string): string {
  if (channel === "MOBILE") return "Mobile Store QR";
  return channel.replace("_", " ");
}

function money(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(value / 100);
}

function number(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(
    value,
  );
}

function locationLimitLabel(value: number | null): string {
  return value === null ? "Custom" : number(value);
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  if (caught instanceof Error) {
    return caught.message;
  }
  return "Pricing plans could not be loaded.";
}
