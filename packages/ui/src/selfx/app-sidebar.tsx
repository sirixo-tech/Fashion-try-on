"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  ChevronRightIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
} from "lucide-react";

import { Button } from "@selfx/ui/components/button";
import { SelfxLogo } from "./selfx-logo";
import { Switch } from "../components/switch";
import { ControlTooltip } from "../components/tooltip";
import { DashboardTypeName, type DashboardSwitch } from "./dashboard-type-name";
import { cn } from "@selfx/ui/lib/utils";
import type { SelfxNavItem } from "./types";

export function AppSidebar({
  items,
  activePath,
  collapsed = false,
  footer,
  accountMenu,
  brand,
  compactBrand,
  onNavigate,
  onNavigateTo,
  onToggleCollapsed,
  dashboardSwitch,
}: {
  items: SelfxNavItem[];
  activePath?: string;
  collapsed?: boolean;
  footer?: ReactNode;
  accountMenu?: ReactNode;
  brand?: ReactNode;
  compactBrand?: ReactNode;
  onNavigate?: () => void;
  onNavigateTo?: (href: string) => void;
  onToggleCollapsed?: () => void;
  dashboardSwitch?: DashboardSwitch;
}) {
  const initiallyOpen = useMemo(
    () => items.find((item) =>
      item.children?.some((child) => isActive(child, activePath)),
    )?.label ?? null,
    [activePath, items],
  );
  const [openGroup, setOpenGroup] = useState<string | null>(initiallyOpen);
  const navRef = useRef<HTMLElement>(null);
  const groupRefs = useRef(new Map<string, HTMLDivElement>());
  const groupToReveal = useRef<string | null>(null);
  const navId = useId();
  useEffect(() => {
    setOpenGroup(initiallyOpen);
  }, [initiallyOpen]);

  useEffect(() => {
    const label = groupToReveal.current;
    const nav = navRef.current;
    const group = label ? groupRefs.current.get(label) : null;
    if (!nav || !group) return;
    groupToReveal.current = null;
    requestAnimationFrame(() => {
      const navBounds = nav.getBoundingClientRect();
      const groupBounds = group.getBoundingClientRect();
      const delta = groupBounds.height >= navBounds.height
        ? groupBounds.top - navBounds.top
        : groupBounds.bottom > navBounds.bottom
          ? groupBounds.bottom - navBounds.bottom
          : groupBounds.top < navBounds.top
            ? groupBounds.top - navBounds.top
            : 0;
      if (delta) nav.scrollBy({ top: delta, behavior: "smooth" });
    });
  }, [openGroup]);

  function toggleGroup(label: string) {
    groupToReveal.current = openGroup === label ? null : label;
    setOpenGroup((current) => current === label ? null : label);
  }

  return (
    <div
      data-slot="app-sidebar"
      className="flex h-full flex-col bg-sidebar text-sidebar-foreground"
    >
      <div
        className={cn(
          "flex items-center py-4",
          collapsed
            ? "flex-col justify-center gap-2 px-2"
            : "justify-between gap-2 px-4",
        )}
      >
        {collapsed
          ? (compactBrand ?? <SelfxLogo compact />)
          : (brand ?? <SelfxLogo />)}
        {onToggleCollapsed ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="hidden shrink-0 md:inline-flex"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? (
              <PanelLeftOpenIcon aria-hidden="true" />
            ) : (
              <PanelLeftCloseIcon aria-hidden="true" />
            )}
          </Button>
        ) : null}
      </div>
      <nav
        ref={navRef}
        className={cn(
          "flex-1 space-y-1 overflow-y-auto pb-4",
          collapsed ? "px-2" : "px-2.5",
        )}
        aria-label="Primary"
      >
        {items.map((item, index) => {
          const hasChildren = Boolean(item.children?.length);
          const active = isActive(item, activePath);
          const open = openGroup === item.label;

          if (item.href === "/app/dashboard" && dashboardSwitch) {
            return (
              <div
                key={item.href}
                data-collapsed={collapsed}
                className={cn(
                  "selfx-dashboard-nav-row min-w-0 flex items-center rounded-lg",
                  active && "bg-sidebar-accent/40",
                  collapsed && "flex-col gap-0 pb-2",
                )}
              >
                <ControlTooltip content="Open Dashboard" side="right">
                  <a
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      navItemClass(active, collapsed),
                      "min-w-0 flex-1 gap-2 text-[14px] tracking-tight",
                      !collapsed && "pr-0",
                    )}
                    onClick={(event) => {
                      if (isPlainLeftClick(event) && onNavigateTo) {
                        event.preventDefault();
                        onNavigateTo(item.href!);
                        onNavigate?.();
                      }
                    }}
                  >
                    {item.icon ? (
                      <NavIcon icon={item.icon} active={active} />
                    ) : null}
                    <DashboardTypeName
                      type={dashboardSwitch.type}
                      className={cn(collapsed && "sr-only")}
                    />
                  </a>
                </ControlTooltip>
                <ControlTooltip
                  content={
                    dashboardSwitch.type === "mobile"
                      ? "Switch to Dashboard"
                      : "Switch to Mobile Dashboard"
                  }
                  side="right"
                >
                  <Switch
                    aria-label="Mobile dashboard"
                    checked={dashboardSwitch.type === "mobile"}
                    onCheckedChange={(checked) => {
                      dashboardSwitch.onChange(checked ? "mobile" : "business");
                      onNavigate?.();
                    }}
                    className="selfx-dashboard-switch"
                  />
                </ControlTooltip>
              </div>
            );
          }

          if (hasChildren) {
            return (
              <div
                key={item.label}
                ref={(node) => {
                  if (node) groupRefs.current.set(item.label, node);
                  else groupRefs.current.delete(item.label);
                }}
                className="space-y-1"
              >
                <NavButton
                  item={item}
                  active={active}
                  collapsed={collapsed}
                  expanded={open}
                  controls={`${navId}-${index}`}
                  onClick={() => {
                    if (collapsed && onToggleCollapsed) {
                      onToggleCollapsed();
                      groupToReveal.current = item.label;
                      setOpenGroup(item.label);
                    } else toggleGroup(item.label);
                  }}
                />
                {!collapsed && open ? (
                  <div
                    id={`${navId}-${index}`}
                    className="ml-4 space-y-1 border-l border-sidebar-border pl-3"
                  >
                    {item.children!.map((child) => (
                      <NavLink
                        key={child.href ?? child.label}
                        item={child}
                        active={isActive(child, activePath)}
                        collapsed={false}
                        onNavigate={onNavigate}
                        onNavigateTo={onNavigateTo}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          }

          return (
            <NavLink
              key={item.href ?? item.label}
              item={item}
              active={active}
              collapsed={collapsed}
              onNavigate={onNavigate}
              onNavigateTo={onNavigateTo}
            />
          );
        })}
      </nav>
      {footer || accountMenu ? (
        <div
          data-sidebar-footer="true"
          data-collapsed={collapsed}
          className={cn(
            "border-t border-sidebar-border",
            collapsed ? "p-2" : "p-3",
          )}
        >
          {accountMenu ? (
            <div className={footer ? "mb-3" : ""}>{accountMenu}</div>
          ) : null}
          {footer}
        </div>
      ) : null}
    </div>
  );
}

function NavButton({
  item,
  active,
  collapsed,
  expanded,
  onClick,
  controls,
}: {
  item: SelfxNavItem;
  active: boolean;
  collapsed: boolean;
  expanded: boolean;
  onClick: () => void;
  controls: string;
}) {
  const Icon = item.icon;
  return (
    <ControlTooltip
      content={
        collapsed
          ? item.label
          : `${expanded ? "Collapse" : "Expand"} ${item.label}`
      }
      side="right"
    >
      <button
        type="button"
        data-slot="sidebar-nav-item"
        data-active={active}
        aria-expanded={expanded}
        aria-controls={expanded && !collapsed ? controls : undefined}
        onClick={onClick}
        className={navItemClass(active, collapsed)}
      >
        {Icon ? <NavIcon icon={Icon} active={active} /> : null}
        <span className={cn("truncate", collapsed && "sr-only")}>
          {item.label}
        </span>
        {!collapsed ? (
          <ChevronRightIcon
            size={16}
            strokeWidth={1.9}
            aria-hidden="true"
            className={cn(
              "ml-auto text-sidebar-muted transition-transform",
              expanded && "rotate-90 text-primary",
            )}
          />
        ) : null}
      </button>
    </ControlTooltip>
  );
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
  onNavigateTo,
}: {
  item: SelfxNavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
  onNavigateTo?: (href: string) => void;
}) {
  const Icon = item.icon;
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (item.disabled || !item.href) {
      return;
    }

    if (isPlainLeftClick(event) && onNavigateTo && item.target !== "_blank") {
      event.preventDefault();
      onNavigateTo(item.href);
      onNavigate?.();
    }
  };

  return (
    <ControlTooltip
      content={collapsed || item.label.length > 13 ? item.label : undefined}
      side="right"
    >
      <a
        data-slot="sidebar-nav-item"
        href={item.disabled || !item.href ? undefined : item.href}
        target={item.target}
        rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
        aria-current={active ? "page" : undefined}
        aria-disabled={item.disabled ? true : undefined}
        onClick={handleClick}
        className={navItemClass(active, collapsed)}
      >
        {Icon ? <NavIcon icon={Icon} active={active} /> : null}
        <span className={cn("truncate", collapsed && "sr-only")}>
          {item.label}
        </span>
      </a>
    </ControlTooltip>
  );
}

function NavIcon({
  icon: Icon,
  active,
}: {
  icon: NonNullable<SelfxNavItem["icon"]>;
  active: boolean;
}) {
  return (
    <span
      className={cn(
        "flex size-5 items-center justify-center text-sidebar-muted",
        active && "text-primary",
      )}
    >
      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}

function navItemClass(active: boolean, collapsed: boolean): string {
  return cn(
    "group relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 font-sans text-[15px] font-medium leading-5 text-sidebar-muted transition-colors",
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    active &&
      "bg-[color-mix(in_srgb,var(--selfx-primary),white_88%)] text-sidebar-accent-foreground shadow-[0_1px_3px_rgba(15,23,42,0.14)] before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-primary dark:bg-[color-mix(in_srgb,var(--selfx-primary),black_76%)] dark:shadow-none",
    collapsed && "justify-center gap-0 px-0",
  );
}

function isActive(item: SelfxNavItem, activePath?: string): boolean {
  const selfActive = item.href
    ? activePath === item.href ||
      (item.href !== "/app/dashboard" && activePath?.startsWith(item.href))
    : false;
  return Boolean(
    selfActive || item.children?.some((child) => isActive(child, activePath)),
  );
}

function isPlainLeftClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
