"use client";

import {
  BadgeCheckIcon,
  BellIcon,
  ChevronDownIcon,
  CreditCardIcon,
  LogOutIcon,
  MoonIcon,
  SparklesIcon,
  SunIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@selfx/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@selfx/ui/components/dropdown-menu";
import { ControlTooltip } from "../components/tooltip";
import { useSelfxTheme } from "../theme/selfx-ui-provider";
import type { SelfxNavItem, SelfxUserSummary } from "./types";

export function AccountMenu({
  user,
  onLogout,
  onNavigateTo,
  collapsed = false,
  showThemeAction = true,
}: {
  user?: SelfxUserSummary | null;
  onLogout?: () => void;
  onNavigateTo?: (href: string) => void;
  collapsed?: boolean;
  showThemeAction?: boolean;
}) {
  const initials = user ? initialsFor(user) : "SX";
  const { theme, toggleTheme } = useSelfxTheme();
  const nextThemeLabel = theme === "dark" ? "Light mode" : "Dark mode";
  const ThemeIcon = theme === "dark" ? SunIcon : MoonIcon;
  const showStoreCommercialActions = user?.hasPlatformAccess === false;
  const userSecondaryLabel = user?.email || user?.contextLabel;

  return (
    <DropdownMenu>
      <ControlTooltip content="Open account menu" side="bottom">
        <DropdownMenuTrigger
          className={`flex min-h-11 min-w-11 cursor-pointer items-center rounded-xl border border-sidebar-border bg-background text-left text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-ring/35 ${collapsed ? "justify-center p-2" : "gap-2 px-2.5 sm:min-w-0 sm:gap-3 sm:px-3"}`}
          aria-label="Open account menu"
        >
          <Avatar>
            <AvatarFallback className="bg-primary font-sans text-sm font-semibold text-primary-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          {!collapsed ? (
            <span className="hidden min-w-0 text-left sm:block">
              <span className="block max-w-44 truncate font-sans text-sm font-medium leading-5">
                {user?.displayName ?? "SelfX user"}
              </span>
              {userSecondaryLabel ? (
                <span className="block max-w-44 truncate font-sans text-xs leading-4 text-sidebar-muted">
                  {userSecondaryLabel}
                </span>
              ) : null}
            </span>
          ) : null}
          {!collapsed ? (
            <ChevronDownIcon
              size={16}
              strokeWidth={1.9}
              aria-hidden="true"
              className="hidden shrink-0 text-sidebar-muted sm:block"
            />
          ) : null}
        </DropdownMenuTrigger>
      </ControlTooltip>
      <DropdownMenuContent
        aria-label="Account menu"
        side={collapsed ? "right" : "bottom"}
        align="end"
        sideOffset={8}
        className="w-72 rounded-xl border-sidebar-border bg-sidebar p-0 text-sidebar-foreground shadow-xl"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar size="lg">
                <AvatarFallback className="bg-primary font-sans text-sm font-semibold text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <span className="block truncate font-sans text-[15px] font-medium leading-5">
                  {user?.displayName ?? "SelfX user"}
                </span>
                {userSecondaryLabel ? (
                  <span className="block truncate font-sans text-[13px] font-normal leading-4 text-sidebar-muted">
                    {userSecondaryLabel}
                  </span>
                ) : null}
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {showStoreCommercialActions ? (
          <>
            <AccountMenuItem
              icon={SparklesIcon}
              label="Upgrade to Pro"
              disabled
            />
            <DropdownMenuSeparator />
          </>
        ) : null}
        <AccountMenuItem
          icon={BadgeCheckIcon}
          label="Account & Regional Settings"
          disabled={!onNavigateTo}
          onClick={() => onNavigateTo?.("/app/account")}
        />
        {showStoreCommercialActions ? (
          <AccountMenuItem icon={CreditCardIcon} label="Billing" disabled />
        ) : null}
        <AccountMenuItem icon={BellIcon} label="Notifications" disabled />
        {showThemeAction ? (
          <AccountMenuItem
            icon={ThemeIcon}
            label={nextThemeLabel}
            onClick={toggleTheme}
          />
        ) : null}
        <DropdownMenuSeparator />
        <AccountMenuItem icon={LogOutIcon} label="Log out" onClick={onLogout} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountMenuItem({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: NonNullable<SelfxNavItem["icon"]>;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <DropdownMenuItem
      variant={label === "Log out" ? "destructive" : "default"}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-11 gap-3 px-3 font-sans text-[15px] font-medium leading-5 text-sidebar-foreground focus:bg-[color-mix(in_srgb,var(--selfx-primary),white_90%)] focus:text-sidebar-accent-foreground dark:focus:bg-[color-mix(in_srgb,var(--selfx-primary),black_76%)] ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
      {label}
    </DropdownMenuItem>
  );
}

function initialsFor(user: SelfxUserSummary): string {
  const source = user.displayName || user.email;
  return source
    .split(/[.\s@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase())
    .join("");
}
