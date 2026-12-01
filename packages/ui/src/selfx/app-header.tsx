"use client";

import { MenuIcon } from "lucide-react";

import { Button } from "@selfx/ui/components/button";
import { SelfxLogo } from "./selfx-logo";

export function AppHeader({
  mobileOpened,
  onToggleMobile,
  branded = false,
}: {
  mobileOpened: boolean;
  onToggleMobile: () => void;
  branded?: boolean;
}) {
  return (
    <header
      data-slot="app-header"
      className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleMobile}
        aria-label={mobileOpened ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileOpened}
      >
        <MenuIcon aria-hidden="true" />
      </Button>
      {branded ? <SelfxLogo /> : null}
    </header>
  );
}
