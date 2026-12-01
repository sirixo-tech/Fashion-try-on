"use client";

import { useState, type ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Button } from "../components/button";
import { AdminUiScope } from "../theme/admin-ui-scope";

import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";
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
}) {
  const [mobileOpened, setMobileOpened] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const mobileSidebar = (
    <AppSidebar
      items={navItems}
      activePath={activePath}
      user={user}
      onLogout={onLogout}
      onNavigate={() => setMobileOpened(false)}
      onNavigateTo={onNavigateTo}
      dashboardSwitch={dashboardSwitch}
    />
  );
  const desktopSidebar = (
    <AppSidebar
      items={navItems}
      activePath={activePath}
      user={user}
      collapsed={desktopCollapsed}
      onToggleCollapsed={() => setDesktopCollapsed((collapsed) => !collapsed)}
      onLogout={onLogout}
      onNavigateTo={onNavigateTo}
      dashboardSwitch={dashboardSwitch}
    />
  );
  const mobileChrome = (
    <>
      <AppHeader
        branded={appearance === "admin"}
        mobileOpened={mobileOpened}
        onToggleMobile={() => setMobileOpened((opened) => !opened)}
      />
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
    </>
  );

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
            "sticky top-0 hidden h-dvh shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:block",
            desktopCollapsed
              ? appearance === "admin"
                ? "w-18"
                : "w-20"
              : appearance === "admin"
                ? "w-68"
                : "w-64",
          )}
        >
          {appearance === "admin" ? (
            <AdminUiScope chrome>{desktopSidebar}</AdminUiScope>
          ) : (
            desktopSidebar
          )}
        </aside>
        <div
          className="min-w-0 flex-1"
          id="selfx-workspace-content"
          tabIndex={-1}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
