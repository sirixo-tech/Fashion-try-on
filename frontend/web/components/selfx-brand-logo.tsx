"use client";
import { useState } from "react";
import { useSelfxBranding } from "@selfx/ui";
import Image from "next/image";

export function SelfxBrandLogo({
  className,
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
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
        className={className}
        onError={() => setFailed((previous) => [...previous.slice(-3), src])}
      />
    );
  return (
    <Image
      src="/brand/selfx-logo.png"
      alt="SelfX"
      width={278}
      height={105}
      priority={priority}
      className={className}
    />
  );
}
