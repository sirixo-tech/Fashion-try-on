"use client";

import { useEffect, useState } from "react";
import { ArrowRightIcon, Clock3Icon } from "lucide-react";
import Link from "next/link";

import type { RegionalSettings } from "@/lib/regional-settings";
import { formatRegionalDate } from "@/lib/regional-settings";

export function SidebarClock({
  regional,
  settingsHref,
}: {
  regional?: RegionalSettings;
  settingsHref: string;
}) {
  const [now, setNow] = useState<Date | null>(null);
  const settings: RegionalSettings = {
    timezone: regional?.timezone ?? "Asia/Kolkata",
    dateFormat: regional?.dateFormat ?? "AUTO",
    timeFormat: regional?.timeFormat ?? "AUTO",
  };

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Link
      aria-label="Open General Settings"
      className="selfx-sidebar-clock"
      href={settingsHref}
      title="Open General Settings"
    >
      <Clock3Icon aria-hidden="true" className="selfx-sidebar-clock-icon" />
      <div className="selfx-sidebar-clock-copy">
        <strong>{now ? formatRegionalDate(now, settings, "time") : "—:—"}</strong>
        <span>{now ? formatRegionalDate(now, settings, "date") : "—"}</span>
        <span className="selfx-sidebar-clock-zone">{settings.timezone}</span>
      </div>
      <ArrowRightIcon
        aria-hidden="true"
        className="selfx-sidebar-clock-arrow"
      />
    </Link>
  );
}
