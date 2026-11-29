"use client";

import { createContext, useContext, type ReactNode } from "react";

const AdminUiContext = createContext(false);

/** Opt-in admin appearance; context keeps portalled controls in the same theme. */
export function AdminUiScope({ children }: { children: ReactNode }) {
  return (
    <AdminUiContext.Provider value>
      <div data-selfx-admin-ui="" className="selfx-admin-ui-page">
        {children}
      </div>
    </AdminUiContext.Provider>
  );
}

export function useAdminUiScope() {
  return useContext(AdminUiContext) ? "" : undefined;
}
