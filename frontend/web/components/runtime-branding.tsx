"use client";
import { useEffect, useState, type ReactNode } from "react";
import { SelfxBrandingProvider, useSelfxBranding } from "@selfx/ui";
import { selfxApi } from "@/lib/api";
export type Branding = {
  logoUrl: string | null;
  platformLogoUrl: string | null;
  storeLogoUrl: string | null;
  customLogo: boolean;
  version: string;
};
export function RuntimeBranding({
  storeId,
  children,
}: {
  storeId?: string | null;
  children: ReactNode;
}) {
  const parent = useSelfxBranding();
  const [value, setValue] = useState<{ scope: string; data: Branding } | null>(
    null,
  );
  const scope = storeId ?? "platform";
  useEffect(() => {
    let active = true,
      request = 0;
    const refresh = () => {
      const token = ++request;
      void selfxApi<Branding>(
        `/api/v1/branding${storeId ? "?storeId=" + encodeURIComponent(storeId) : ""}`,
        { cache: "no-store" },
      )
        .then((data) => {
          if (active && token === request) setValue({ scope, data });
        })
        .catch(() => {
          if (active && token === request) setValue(null);
        });
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("selfx:branding-changed", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("selfx:branding-changed", refresh);
    };
  }, [scope, storeId]);
  const data = value?.scope === scope ? value.data : null;
  const logoUrl = storeId
    ? (data?.storeLogoUrl ?? parent.logoUrl)
    : (data?.logoUrl ?? parent.logoUrl);
  return (
    <SelfxBrandingProvider
      value={{ logoUrl, fallbackLogoUrl: storeId ? parent.logoUrl : null }}
    >
      {children}
    </SelfxBrandingProvider>
  );
}
