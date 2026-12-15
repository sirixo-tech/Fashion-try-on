"use client";
import { createContext, useContext, type ReactNode } from "react";
export type SelfxBranding = {
  logoUrl: string | null;
  fallbackLogoUrl?: string | null;
};
const Context = createContext<SelfxBranding>({ logoUrl: null });
export function SelfxBrandingProvider({
  value,
  children,
}: {
  value: SelfxBranding;
  children: ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSelfxBranding() {
  return useContext(Context);
}
