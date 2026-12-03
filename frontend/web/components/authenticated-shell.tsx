"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  ActivityIcon,
  BarChart3Icon,
  BlocksIcon,
  Code2Icon,
  DownloadIcon,
  CreditCardIcon,
  FlaskConicalIcon,
  FlagIcon,
  GemIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LockKeyholeIcon,
  MapPinIcon,
  MonitorIcon,
  MailIcon,
  PackageIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  SettingsIcon,
  ShieldIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";

import {
  AppShell,
  Button,
  ErrorState,
  LoadingState,
  type SelfxNavItem,
} from "@selfx/ui";

import {
  getCurrentPlatformAccess,
  type CurrentPlatformAccess,
} from "@/lib/access-control";
import {
  filterNavigationItems,
  canSeeHref,
  isMerchantOnlyRoute,
  navigationAccess,
} from "@/lib/navigation-access";
import {
  getCurrentMerchantStoreAccess,
  type CurrentStore,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import { StoreRegionalDisplay } from "@/lib/regional-settings";
import { safeLoginNextPath } from "@/lib/login-next";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { SelfxBrandLogo } from "@/components/selfx-brand-logo";
import { SidebarClock } from "@/components/sidebar-clock";
import {
  endStoreImpersonation,
  type EffectiveStorePermissions,
  type StoreImpersonationSession,
} from "@/lib/stores";

const navItems: SelfxNavItem[] = [
  { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/app/stores", label: "Stores", icon: StoreIcon },
  {
    label: "Products",
    icon: PackageIcon,
    children: [
      {
        href: "/app/products/garments",
        label: "Garments",
        icon: PackageIcon,
      },
      {
        href: "/app/products/jewellery",
        label: "Jewellery",
        icon: GemIcon,
      },
    ],
  },
  { href: "/app/kiosks", label: "Kiosks", icon: MonitorIcon },
  {
    label: "Try-On Lab",
    icon: FlaskConicalIcon,
    children: [
      {
        href: "/app/try-on-lab/garments",
        label: "Garment Lab",
        icon: PackageIcon,
      },
      {
        href: "/app/try-on-lab/jewellery",
        label: "Jewellery Lab",
        icon: GemIcon,
      },
    ],
  },
  {
    label: "Integrations",
    icon: BlocksIcon,
    children: [
      { href: "/app/integrations/shopify", label: "Shopify", icon: StoreIcon },
      {
        href: "/app/integrations/woocommerce",
        label: "WooCommerce",
        icon: BlocksIcon,
      },
      {
        href: "/app/integrations/store-qr",
        label: "Store QR",
        icon: QrCodeIcon,
      },
    ],
  },
  {
    label: "Team & Locations",
    icon: UsersIcon,
    children: [
      { href: "/app/locations", label: "Locations", icon: MapPinIcon },
      { href: "/app/staff", label: "Staff", icon: UsersIcon },
    ],
  },
  { href: "/app/platform/pricing", label: "Plans", icon: CreditCardIcon },
  {
    href: "/app/platform/mobile-plans",
    label: "Mobile Plans",
    icon: CreditCardIcon,
  },
  {
    label: "User Management",
    icon: LockKeyholeIcon,
    children: [
      {
        href: "/app/permissions",
        label: "Permissions",
        icon: ShieldIcon,
      },
      { href: "/app/roles", label: "Roles", icon: LockKeyholeIcon },
      { href: "/app/users", label: "Users", icon: UsersIcon },
    ],
  },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3Icon },
  {
    href: "/app/platform/content-reports",
    label: "Content Reports",
    icon: FlagIcon,
  },
  { href: "/app/activity", label: "Activity", icon: ActivityIcon },
  { href: "/app/developer", label: "Developer / API", icon: Code2Icon },
  { href: "/app/billing", label: "Usage & Billing", icon: CreditCardIcon },
  {
    href: "/app/apps-downloads",
    label: "Apps & Downloads",
    icon: DownloadIcon,
  },
  {
    label: "Settings",
    icon: SettingsIcon,
    children: [
      {
        href: "/app/store-settings",
        label: "General Settings",
        icon: SettingsIcon,
      },
      {
        href: "/app/labels-printing",
        label: "Labels & Printing",
        icon: PrinterIcon,
      },
      {
        href: "/app/payments",
        label: "Payment Settings",
        icon: CreditCardIcon,
      },
    ],
  },
  {
    label: "Platform Settings",
    icon: SettingsIcon,
    children: [
      { href: "/app/settings", label: "General Settings", icon: SettingsIcon },
      {
        href: "/app/platform/mail-settings",
        label: "Mail Settings",
        icon: MailIcon,
      },
      {
        href: "/app/platform/pricing/features",
        label: "Plan features",
        icon: LayersIcon,
      },
      { href: "/app/platform", label: "Platform Admin", icon: ShieldIcon },
      {
        href: "/app/platform/payment-gateways",
        label: "Payment Gateways",
        icon: CreditCardIcon,
      },
      {
        href: "/app/platform/mobile-payments",
        label: "Mobile Payments",
        icon: CreditCardIcon,
      },
    ],
  },
];

export function AuthenticatedShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const [currentStore, setCurrentStore] = useState<CurrentStore | null>(null);
  const [contextOwner, setContextOwner] = useState<string | null>(null);
  const actorId = session.user?.id ?? null;
  const storeContextLoaded = actorId !== null && contextOwner === actorId;
  const [impersonation, setImpersonation] =
    useState<StoreImpersonationSession | null>(null);
  const [endingImpersonation, setEndingImpersonation] = useState(false);
  const [contextReloadKey, setContextReloadKey] = useState(0);
  const [organizationError, setOrganizationError] = useState(false);
  const [platformAccess, setPlatformAccess] =
    useState<CurrentPlatformAccess | null>(null);
  const [storeAccess, setStoreAccess] =
    useState<EffectiveStorePermissions | null>(null);
  const [platformAccessError, setPlatformAccessError] = useState(false);
  const [storeAccessError, setStoreAccessError] = useState(false);

  useEffect(() => {
    if (session.status !== "authenticated") {
      setContextOwner(null);
      setCurrentStore(null);
      setImpersonation(null);
      setPlatformAccess(null);
      setStoreAccess(null);
      setPlatformAccessError(false);
      setStoreAccessError(false);
      return;
    }

    let cancelled = false;

    getCurrentMerchantStoreAccess(session.accessToken)
      .then((access) => {
        if (cancelled) {
          return;
        }

        setOrganizationError(false);
        setStoreAccessError(false);
        setCurrentStore(access.store);
        setStoreAccess(access.permissions);
        setImpersonation(access.impersonation);
        setContextOwner(actorId);
      })
      .catch(() => {
        if (!cancelled) {
          setOrganizationError(true);
          setContextOwner(actorId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [contextReloadKey, session.accessToken, session.status, actorId]);

  useEffect(() => {
    function refreshImpersonationContext() {
      setContextOwner(null);
      setContextReloadKey((current) => current + 1);
    }
    function recheckAccess() {
      setContextReloadKey((current) => current + 1);
    }

    window.addEventListener(
      "selfx:impersonation-changed",
      refreshImpersonationContext,
    );
    window.addEventListener(
      "selfx:permissions-changed",
      refreshImpersonationContext,
    );
    window.addEventListener("focus", recheckAccess);
    window.addEventListener("selfx:store-regional-saved", recheckAccess);
    return () => {
      window.removeEventListener(
        "selfx:impersonation-changed",
        refreshImpersonationContext,
      );
      window.removeEventListener(
        "selfx:permissions-changed",
        refreshImpersonationContext,
      );
      window.removeEventListener("focus", recheckAccess);
      window.removeEventListener("selfx:store-regional-saved", recheckAccess);
    };
  }, []);

  useEffect(() => {
    if (session.status !== "authenticated") {
      return;
    }

    let cancelled = false;
    setPlatformAccessError(false);

    getCurrentPlatformAccess(session.accessToken)
      .then((nextAccess) => {
        if (!cancelled) {
          setPlatformAccess(nextAccess);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPlatformAccessError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [contextReloadKey, session.accessToken, session.status]);

  useEffect(() => {
    if (session.status !== "unauthenticated") {
      return;
    }
    router.replace(loginUrlForCurrentPage());
  }, [pathname, router, session.status]);

  const resolvedNavigationAccess = navigationAccess({
    sessionHasPlatformAccess: impersonation
      ? false
      : (session.user?.hasPlatformAccess ?? false),
    platformAccess: impersonation ? null : platformAccess,
    storeAccess,
    hasActiveStore: currentStore !== null,
  });
  const filteredNavItems = filterNavigationItems(
    navItems,
    resolvedNavigationAccess,
  );
  const merchantRoute = isMerchantOnlyRoute(pathname);
  const merchantContextPending =
    merchantRoute && (!storeContextLoaded || !platformAccess);
  const merchantRouteAllowed =
    !merchantRoute || canSeeHref(pathname, resolvedNavigationAccess);
  const pageTitle = titleForPath(pathname, navItems);
  const mobileDashboard = pathname === "/app/dashboard/mobile";
  const canSwitchDashboard =
    storeContextLoaded &&
    !organizationError &&
    !impersonation &&
    !!platformAccess &&
    (platformAccess.isSuperadmin ||
      platformAccess.permissions.includes("USAGE_VIEW"));

  if (session.status === "loading") {
    return <WorkspaceLoading description="Restoring your session…" />;
  }

  if (session.status === "unauthenticated") {
    return <WorkspaceLoading description="Opening sign in…" />;
  }

  async function endActiveImpersonation() {
    if (session.status !== "authenticated" || !impersonation) {
      return;
    }

    setEndingImpersonation(true);
    setStoreAccessError(false);
    try {
      await endStoreImpersonation(session.accessToken, impersonation.id);
      setImpersonation(null);
      window.dispatchEvent(new Event("selfx:impersonation-changed"));
      router.replace("/app/stores");
    } catch {
      setStoreAccessError(true);
    } finally {
      setEndingImpersonation(false);
    }
  }

  return (
    <AppShell
      appearance="admin"
      dashboardSwitch={
        canSwitchDashboard
          ? {
              type: mobileDashboard ? "mobile" : "business",
              onChange: (type) =>
                router.push(
                  type === "mobile"
                    ? "/app/dashboard/mobile"
                    : "/app/dashboard",
                ),
            }
          : undefined
      }
      navItems={filteredNavItems}
      activePath={activePathFor(pathname)}
      title={pageTitle}
      headerAction={
        pathname === "/app/stores" ? (
          <Button
            size="sm"
            aria-label="Add Store"
            className="gap-1.5 px-2.5 sm:gap-2 sm:px-4"
            onClick={() => router.push("/app/stores/create")}
          >
            <PlusIcon aria-hidden="true" />
            <span className="hidden sm:inline">Add Store</span>
          </Button>
        ) : null
      }
      brand={
        <SelfxBrandLogo
          priority
          className="h-10 w-auto max-w-[12rem] object-contain"
        />
      }
      compactBrand={
        <Image
          src="/brand/selfx-favicon-32.png"
          alt="SelfX"
          width={36}
          height={36}
          className="size-9 object-contain"
        />
      }
      sidebarFooter={<SidebarClock regional={currentStore?.regional} />}
      organizations={currentStore ? [currentStore] : []}
      activeOrganizationId={currentStore?.id ?? null}
      user={session.user}
      onNavigateTo={(href) => router.push(href)}
      onLogout={() => {
        void session.logout().then(() => router.push("/login"));
      }}
    >
      {impersonation ? (
        <div className="border-b border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-950">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="font-semibold">
              You are impersonating · {impersonation.targetStoreName}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={endingImpersonation}
              onClick={() => void endActiveImpersonation()}
            >
              End impersonation
            </Button>
          </div>
        </div>
      ) : null}
      {organizationError || platformAccessError || storeAccessError ? (
        <div className="flex min-h-[calc(100dvh-3.75rem)] items-center justify-center p-4">
          <ErrorState
            title="Access context unavailable"
            description="The shell could not load your current Store and permission context from SelfX."
            action={{ label: "Retry", onClick: () => void session.refresh() }}
          />
        </div>
      ) : mobileDashboard && !canSwitchDashboard ? (
        <ErrorState
          title="Mobile Dashboard access required"
          description="Platform usage permission is required to view mobile customer metrics."
          action={{
            label: "Open Dashboard",
            onClick: () => router.push("/app/dashboard"),
          }}
        />
      ) : merchantContextPending ? (
        <LoadingState label="Checking Store access" />
      ) : !merchantRouteAllowed ? (
        <ErrorState
          title="Store access required"
          description="This page requires a Store workspace with the appropriate plan and permissions."
          action={{
            label: "Open dashboard",
            onClick: () => router.push("/app/dashboard"),
          }}
        />
      ) : (
        <StoreRegionalDisplay
          key={JSON.stringify([
            actorId,
            currentStore?.id,
            impersonation?.id,
            ...[
              ...(storeAccess?.resourcePermissions ??
                storeAccess?.permissions ??
                []),
            ].sort(),
          ])}
          regional={
            pathname !== "/app/account" &&
            pathname !== "/app/store-settings" &&
            (!session.user?.hasPlatformAccess || impersonation)
              ? currentStore?.regional
              : undefined
          }
        >
          {children}
        </StoreRegionalDisplay>
      )}
    </AppShell>
  );
}

function activePathFor(pathname: string): string {
  if (pathname === "/app/dashboard/mobile") return "/app/dashboard";
  if (pathname === "/app/try-on-lab") {
    return "/app/try-on-lab/garments";
  }
  if (pathname === "/app/products") {
    return "/app/products/garments";
  }
  return pathname;
}

function titleForPath(pathname: string, items: SelfxNavItem[]): string {
  const specialTitles: Record<string, string> = {
    "/app/dashboard/mobile": "Mobile Dashboard",
    "/app/stores/create": "Add Store",
    "/app/products/garments/new": "Add Garment",
    "/app/products/jewellery/new": "Add Jewellery",
  };
  if (specialTitles[pathname]) return specialTitles[pathname];

  const matches: Array<{ href: string; label: string }> = [];
  function visit(item: SelfxNavItem) {
    if (
      item.href &&
      (pathname === item.href || pathname.startsWith(`${item.href}/`))
    ) {
      matches.push({ href: item.href, label: item.label });
    }
    item.children?.forEach(visit);
  }
  items.forEach(visit);
  matches.sort((left, right) => right.href.length - left.href.length);
  return matches[0]?.label ?? "SelfX";
}

function loginUrlForCurrentPage(): string {
  const next = safeLoginNextPath(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );
  return `/login?next=${encodeURIComponent(next)}`;
}
