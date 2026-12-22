"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ActivityIcon,
  BarChart3Icon,
  BlocksIcon,
  Code2Icon,
  DownloadIcon,
  ExternalLinkIcon,
  FilesIcon,
  CreditCardIcon,
  FlaskConicalIcon,
  FlagIcon,
  GemIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ImagesIcon,
  LockKeyholeIcon,
  LogOutIcon,
  MailIcon,
  MenuIcon,
  MapPinIcon,
  MonitorIcon,
  PackageIcon,
  PanelTopIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  SettingsIcon,
  SparklesIcon,
  ShieldIcon,
  StoreIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react";

import {
  AppShell,
  Button,
  ErrorState,
  LoadingState,
  useToast,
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
import {RuntimeBranding} from "@/components/runtime-branding";
import { SidebarClock } from "@/components/sidebar-clock";
import styles from "@/components/navigation-progress.module.css";
import {
  endStoreImpersonation,
  type EffectiveStorePermissions,
  type StoreImpersonationSession,
} from "@/lib/stores";

const navItems: SelfxNavItem[] = [
  { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/app/stores", label: "Stores", icon: StoreIcon },
  {
    label: "Online Store",
    icon: PanelTopIcon,
    children: [
      {
        href: "/app/online-store/view",
        label: "Visit Online Store",
        icon: ExternalLinkIcon,
        target: "_blank",
      },
      {
        href: "/app/online-store/products",
        label: "Products",
        icon: PackageIcon,
      },
      {
        href: "/app/online-store/collections",
        label: "Collections",
        icon: LayersIcon,
      },
      {
        href: "/app/online-store/pages",
        label: "Pages",
        icon: FilesIcon,
      },
      {
        href: "/app/online-store/navigation",
        label: "Navigation",
        icon: MenuIcon,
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
      {
        href: "/app/try-on-lab/funny-images",
        label: "Funny Image Lab",
        icon: SparklesIcon,
      },
      {
        href: "/app/try-on-lab/live",
        label: "Live Try-On Lab",
        icon: VideoIcon,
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
    label: "Content Management",
    icon: ImagesIcon,
    children: [
      {
        href: "/app/platform/photo-booth-library",
        label: "Photo Booth Library",
        icon: SparklesIcon,
      },
      {
        href: "/app/platform/content-reports",
        label: "Content Reports",
        icon: FlagIcon,
      },
    ],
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
  const { showToast } = useToast();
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
  const [navigationPending, setNavigationPending] = useState(false);
  const navigationTimer = useRef<number | null>(null);

  const beginNavigation = useCallback(() => {
    if (navigationTimer.current !== null) {
      window.clearTimeout(navigationTimer.current);
    }
    navigationTimer.current = window.setTimeout(() => {
      setNavigationPending(true);
    }, 120);
  }, []);

  useEffect(() => {
    if (navigationTimer.current !== null) {
      window.clearTimeout(navigationTimer.current);
      navigationTimer.current = null;
    }
    setNavigationPending(false);
  }, [pathname]);

  useEffect(() => {
    function handleNavigationClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (
        anchor.target ||
        anchor.hasAttribute("download") ||
        anchor.origin !== window.location.origin
      ) {
        return;
      }
      const nextUrl = new URL(anchor.href);
      if (nextUrl.pathname === window.location.pathname) {
        return;
      }
      beginNavigation();
    }

    function handlePopState() {
      if (window.location.pathname !== pathname) beginNavigation();
    }

    document.addEventListener("click", handleNavigationClick, true);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("selfx:navigation-start", beginNavigation);
    return () => {
      document.removeEventListener("click", handleNavigationClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("selfx:navigation-start", beginNavigation);
      if (navigationTimer.current !== null) {
        window.clearTimeout(navigationTimer.current);
        navigationTimer.current = null;
      }
    };
  }, [beginNavigation, pathname]);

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
    window.addEventListener("selfx:store-changed", refreshImpersonationContext);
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
      window.removeEventListener(
        "selfx:store-changed",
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
  const regionalSettingsHref = canSeeHref(
    "/app/store-settings",
    resolvedNavigationAccess,
  )
    ? "/app/store-settings"
    : canSeeHref("/app/settings", resolvedNavigationAccess)
      ? "/app/settings"
      : "/app/account";

  if (session.status === "loading") {
    return <WorkspaceLoading description="Restoring your session…" />;
  }

  if (session.status === "unauthenticated") {
    return <WorkspaceLoading description="Opening sign in…" />;
  }

  const shellUser = impersonation
    ? {
        ...session.user,
        displayName: impersonation.targetStoreName,
        email: "",
        hasPlatformAccess: false,
        contextLabel:
          impersonation.effectiveRoleCode === "store-admin"
            ? "Store Admin"
            : "Staff",
      }
    : session.user;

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
      showToast({
        title: "Impersonation ended",
        description: `You left ${impersonation.targetStoreName}.`,
        variant: "success",
      });
      beginNavigation();
      router.replace("/app/stores");
    } catch {
      setStoreAccessError(true);
    } finally {
      setEndingImpersonation(false);
    }
  }

  return (
    <RuntimeBranding storeId={(!session.user?.hasPlatformAccess || impersonation) ? currentStore?.id : null}><AppShell
      appearance="admin"
      fullscreen={
        pathname === "/app/online-store/view" ||
        pathname === "/app/online-store/preview"
      }
      dashboardSwitch={
        canSwitchDashboard
          ? {
              type: mobileDashboard ? "mobile" : "business",
              onChange: (type) => {
                beginNavigation();
                router.push(
                  type === "mobile"
                    ? "/app/dashboard/mobile"
                    : "/app/dashboard",
                );
              },
            }
          : undefined
      }
      navItems={filteredNavItems}
      activePath={activePathFor(pathname)}
      title={pageTitle}
      headerAction={
        <div className="flex min-w-0 items-center gap-2">
          {impersonation ? (
            <>
              <span
                className="max-w-24 truncate text-[11px] font-medium text-amber-800 sm:max-w-48 sm:text-xs"
                title={`Impersonating ${impersonation.targetStoreName}`}
              >
                Impersonating {impersonation.targetStoreName}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="End impersonation"
                title="End impersonation"
                className="gap-1.5 border-amber-300 px-2.5 text-amber-900 hover:bg-amber-50 sm:px-3"
                disabled={endingImpersonation}
                onClick={() => void endActiveImpersonation()}
              >
                <LogOutIcon aria-hidden="true" />
                <span className="hidden sm:inline">
                  {endingImpersonation ? "Ending…" : "End impersonation"}
                </span>
              </Button>
            </>
          ) : pathname === "/app/stores" ? (
            <Button
              size="sm"
              aria-label="Add Store"
              className="gap-1.5 px-2.5 sm:gap-2 sm:px-4"
              onClick={() => {
                beginNavigation();
                router.push("/app/stores/create");
              }}
            >
              <PlusIcon aria-hidden="true" />
              <span className="hidden sm:inline">Add Store</span>
            </Button>
          ) : null}
        </div>
      }
      brand={
        <SelfxBrandLogo
          priority
          className="h-10 w-auto max-w-[12rem] object-contain"
        />
      }
      compactBrand={<SelfxBrandLogo className="size-10 object-contain" />}
      sidebarFooter={
        <SidebarClock
          regional={currentStore?.regional}
          settingsHref={regionalSettingsHref}
        />
      }
      organizations={currentStore ? [currentStore] : []}
      activeOrganizationId={currentStore?.id ?? null}
      user={shellUser}
      onNavigateTo={(href) => {
        beginNavigation();
        router.push(href);
      }}
      onLogout={() => {
        void session.logout().then(() => router.push("/login"));
      }}
    >
      {navigationPending ? (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-primary/15"
          role="progressbar"
          aria-label="Loading page"
          aria-valuetext="Loading"
        >
          <div className={`h-full w-1/3 bg-primary ${styles.indicator}`} />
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
    </AppShell></RuntimeBranding>
  );
}

function activePathFor(pathname: string): string {
  if (pathname === "/app/dashboard/mobile") return "/app/dashboard";
  if (
    pathname === "/app/online-store" ||
    pathname === "/app/online-store/homepage" ||
    pathname === "/app/online-store/settings"
  )
    return "/app/store-settings";
  if (pathname === "/app/try-on-lab") {
    return "/app/try-on-lab/garments";
  }
  if (pathname === "/app/products") {
    return "/app/online-store/products";
  }
  return pathname;
}

function titleForPath(pathname: string, items: SelfxNavItem[]): string {
  const specialTitles: Record<string, string> = {
    "/app/dashboard/mobile": "Mobile Dashboard",
    "/app/stores/create": "Add Store",
    "/app/products/garments/new": "Add Garment",
    "/app/products/jewellery/new": "Add Jewellery",
    "/app/online-store/products/garments/new": "Add Garment",
    "/app/online-store/products/jewellery/new": "Add Jewellery",
    "/app/online-store/view": "Online Store",
    "/app/online-store/preview": "Online Store",
    "/app/online-store/pages/about": "About us",
    "/app/online-store/pages/contact": "Contact us",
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
