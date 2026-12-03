"use client";

import { MenuIcon, MoonIcon, SunIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@selfx/ui/components/button";
import { SelfxLogo } from "./selfx-logo";
import { AccountMenu } from "./account-menu";
import type { SelfxUserSummary } from "./types";
import { useSelfxTheme } from "../theme/selfx-ui-provider";

export function AppHeader({
  mobileOpened,
  onToggleMobile,
  branded = false,
  admin = false,
  title,
  action,
  user,
  onLogout,
  onNavigateTo,
}: {
  mobileOpened: boolean;
  onToggleMobile: () => void;
  branded?: boolean;
  admin?: boolean;
  title?: string;
  action?: ReactNode;
  user?: SelfxUserSummary | null;
  onLogout?: () => void;
  onNavigateTo?: (href: string) => void;
}) {
  const { theme, toggleTheme } = useSelfxTheme();
  const ThemeIcon = theme === "dark" ? SunIcon : MoonIcon;

  return (
    <header
      data-slot="app-header"
      className={
        admin
          ? "sticky top-3 z-40 mx-3 flex min-h-14 items-center gap-2 rounded-xl border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:gap-3 sm:px-6"
          : "sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
      }
    >
      <Button
        variant="ghost"
        size="icon"
        className={admin ? "md:hidden" : undefined}
        onClick={onToggleMobile}
        aria-label={mobileOpened ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileOpened}
      >
        <MenuIcon aria-hidden="true" />
      </Button>
      {admin ? (
        <>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-sans text-base font-semibold text-foreground sm:text-lg">
              {title ?? "SelfX"}
            </h1>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            onClick={toggleTheme}
            className="shrink-0 rounded-full"
          >
            <ThemeIcon aria-hidden="true" />
          </Button>
          <AccountMenu
            user={user}
            onLogout={onLogout}
            onNavigateTo={onNavigateTo}
            showThemeAction={false}
          />
        </>
      ) : branded ? (
        <SelfxLogo />
      ) : null}
    </header>
  );
}
