"use client";
import { useEffect, useState, type ReactNode } from "react";
import { SelfxBrandingProvider, useSelfxBranding } from "@selfx/ui";
import { selfxApi } from "@/lib/api";
export type Branding = {
  logoUrl: string | null;
  platformLogoUrl: string | null;
  storeLogoUrl: string | null;
  customLogo: boolean;
  faviconUrl: string | null;
  platformFaviconUrl: string | null;
  storeFaviconUrl: string | null;
  customFavicon: boolean;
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
  useEffect(() => {
    const apply = () => {
      if (storeId && !data) return;
      let link = document.querySelector<HTMLLinkElement>('link[data-selfx-runtime-favicon]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        link.dataset.selfxRuntimeFavicon = "true";
        document.head.appendChild(link);
      }
      if (!storeId && link.dataset.selfxFaviconScope === "store") return;
      link.dataset.selfxFaviconScope = storeId ? "store" : "platform";
      link.href = data?.faviconUrl ?? "/brand/selfx-favicon-32.png";
    };
    apply();
    if (!storeId) window.addEventListener("selfx:favicon-release", apply);
    return () => {
      if (!storeId) {
        window.removeEventListener("selfx:favicon-release", apply);
      } else {
        const link = document.querySelector<HTMLLinkElement>('link[data-selfx-runtime-favicon]');
        if (link?.dataset.selfxFaviconScope === "store") {
          link.dataset.selfxFaviconScope = "platform";
          window.dispatchEvent(new Event("selfx:favicon-release"));
        }
      }
    };
  }, [storeId, data]);
  return (
    <SelfxBrandingProvider
      value={{ logoUrl, fallbackLogoUrl: storeId ? parent.logoUrl : null }}
    >
      {children}
    </SelfxBrandingProvider>
  );
}
