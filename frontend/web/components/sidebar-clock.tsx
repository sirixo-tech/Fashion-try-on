"use client";

import { useEffect, useState } from "react";
import { Clock3Icon } from "lucide-react";

import type { RegionalSettings } from "@/lib/regional-settings";
import { formatRegionalDate } from "@/lib/regional-settings";

export function SidebarClock({ regional }: { regional?: RegionalSettings }) {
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
    <div className="selfx-sidebar-clock">
      <Clock3Icon aria-hidden="true" className="selfx-sidebar-clock-icon" />
      <div className="selfx-sidebar-clock-copy">
        <span className="selfx-sidebar-clock-label">Local time</span>
        <strong>{now ? formatRegionalDate(now, settings, "time") : "—:—"}</strong>
        <span>{now ? formatRegionalDate(now, settings, "date") : "—"}</span>
        <span className="selfx-sidebar-clock-zone">{settings.timezone}</span>
      </div>
    </div>
  );
}
