"use client";

import { useState, type ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Button } from "../components/button";
import { AdminUiScope } from "../theme/admin-ui-scope";

import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";
import { AccountMenu } from "./account-menu";
import type { DashboardSwitch } from "./dashboard-type-name";
import { Sheet, SheetContent, SheetTitle } from "@selfx/ui/components/sheet";
import { cn } from "@selfx/ui/lib/utils";
import type {
  SelfxNavItem,
  SelfxOrganizationOption,
  SelfxUserSummary,
} from "./types";

export function AppShell({
  children,
  navItems,
  activePath,
  appearance = "default",
  user,
  onLogout,
  onNavigateTo,
  dashboardSwitch,
  title,
  headerAction,
  sidebarFooter,
  brand,
  compactBrand,
  fullscreen = false,
}: {
  children: ReactNode;
  navItems: SelfxNavItem[];
  activePath?: string;
  appearance?: "default" | "capitalio" | "admin";
  organizations: SelfxOrganizationOption[];
  activeOrganizationId?: string | null;
  onSelectOrganization?: (organizationId: string) => void;
  user?: SelfxUserSummary | null;
  onLogout?: () => void;
  onNavigateTo?: (href: string) => void;
  dashboardSwitch?: DashboardSwitch;
  title?: string;
  headerAction?: ReactNode;
  sidebarFooter?: ReactNode;
  brand?: ReactNode;
  compactBrand?: ReactNode;
  fullscreen?: boolean;
}) {
  const [mobileOpened, setMobileOpened] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const sidebarProps = {
    items: navItems,
    activePath,
    footer: sidebarFooter,
    brand,
    compactBrand,
    onNavigateTo,
    dashboardSwitch,
  };
  const mobileAccountMenu = appearance === "admin" ? null : (
    <AccountMenu
      user={user}
      onLogout={onLogout}
      onNavigateTo={onNavigateTo}
    />
  );
  const mobileSidebar = (
    <AppSidebar
      {...sidebarProps}
      accountMenu={mobileAccountMenu}
      onNavigate={() => setMobileOpened(false)}
    />
  );
  const desktopSidebar = (
    <AppSidebar
      {...sidebarProps}
      accountMenu={
        appearance === "admin" ? null : (
          <AccountMenu
            user={user}
            onLogout={onLogout}
            onNavigateTo={onNavigateTo}
            collapsed={desktopCollapsed}
          />
        )
      }
      collapsed={desktopCollapsed}
      onToggleCollapsed={() => setDesktopCollapsed((collapsed) => !collapsed)}
    />
  );
  const mobileNavigation = (
    <Sheet open={mobileOpened} onOpenChange={setMobileOpened}>
      <SheetContent side="left" className="w-64 p-0" showCloseButton={false}>
        <SheetTitle className="sr-only">Primary navigation</SheetTitle>
        {appearance === "admin" ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-3"
            aria-label="Close navigation"
            onClick={() => setMobileOpened(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}
        {mobileSidebar}
      </SheetContent>
    </Sheet>
  );
  const mobileChrome = appearance === "admin" ? (
    mobileNavigation
  ) : (
    <>
      <AppHeader
        mobileOpened={mobileOpened}
        onToggleMobile={() => setMobileOpened((opened) => !opened)}
      />
      {mobileNavigation}
    </>
  );

  if (fullscreen) {
    return (
      <div className="min-h-dvh bg-background">
        <a className="selfx-admin-skip-link" href="#selfx-workspace-content">
          Skip to content
        </a>
        <main id="selfx-workspace-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "min-h-dvh bg-background",
        appearance === "capitalio" && "selfx-capitalio-shell",
        appearance === "admin" && "selfx-admin-shell",
        appearance === "admin" &&
          activePath?.startsWith("/app/dashboard") &&
          "selfx-capitalio-shell",
      )}
    >
      {appearance === "admin" ? (
        <a className="selfx-admin-skip-link" href="#selfx-workspace-content">
          Skip to content
        </a>
      ) : null}
      {appearance === "admin" ? (
        <AdminUiScope chrome>{mobileChrome}</AdminUiScope>
      ) : (
        mobileChrome
      )}
      <div className="flex">
        <aside
          className={cn(
            appearance === "admin"
              ? "sticky top-0 hidden h-dvh shrink-0 p-3 transition-[width] duration-200 md:block"
              : "sticky top-0 hidden h-dvh shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:block",
            desktopCollapsed
              ? appearance === "admin"
                ? "w-[5.5rem]"
                : "w-20"
              : appearance === "admin"
                ? "w-[22rem]"
                : "w-64",
          )}
        >
          {appearance === "admin" ? (
            <AdminUiScope chrome>
              <div className="h-full overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar shadow-sm">
                {desktopSidebar}
              </div>
            </AdminUiScope>
          ) : (
            desktopSidebar
          )}
        </aside>
        <div
          className="min-w-0 flex-1"
          id="selfx-workspace-content"
          tabIndex={-1}
        >
          {appearance === "admin" ? (
            <AdminUiScope chrome>
              <AppHeader
                admin
                title={title}
                action={headerAction}
                user={user}
                onLogout={onLogout}
                onNavigateTo={onNavigateTo}
                mobileOpened={mobileOpened}
                onToggleMobile={() => setMobileOpened((opened) => !opened)}
              />
            </AdminUiScope>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}
