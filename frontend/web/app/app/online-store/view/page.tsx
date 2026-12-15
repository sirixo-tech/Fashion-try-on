import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { HomepagePreviewClient } from "../preview/preview-client";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OnlineStoreViewPage() {
  return <Suspense fallback={<WorkspaceLoading description="Opening your Store…" />}><HomepagePreviewClient /></Suspense>;
}
