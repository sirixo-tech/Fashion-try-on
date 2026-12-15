"use client";
import { useState } from "react";
import { useSelfxBranding } from "./branding";
import { SparklesIcon } from "lucide-react";

export function SelfxLogo({ compact = false }: { compact?: boolean }) {
  const brand = useSelfxBranding();
  const [failed, setFailed] = useState<string[]>([]);
  const src = [brand.logoUrl, brand.fallbackLogoUrl].find(
    (url) => url && !failed.includes(url),
  );
  if (src)
    return (
      <img
        src={src}
        alt="Logo"
        className={
          compact ? "size-10 object-contain" : "h-12 max-w-48 object-contain"
        }
        onError={() => setFailed((previous) => [...previous.slice(-3), src])}
      />
    );
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <SparklesIcon size={17} aria-hidden="true" />
      </div>
      {!compact ? (
        <div className="leading-none">
          <p className="text-sm font-bold text-foreground">SelfX</p>
          <p className="text-xs font-medium text-muted-foreground">
            Virtual Try-On
          </p>
        </div>
      ) : null}
    </div>
  );
}
