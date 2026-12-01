import type { ReactNode } from "react";

import { AuthenticatedShell } from "@/components/authenticated-shell";
import "@selfx/ui/admin.css";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedShell>{children}</AuthenticatedShell>;
}
