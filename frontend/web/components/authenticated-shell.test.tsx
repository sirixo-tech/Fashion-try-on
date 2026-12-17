import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthenticatedShell } from "@/components/authenticated-shell";

const mocks = vi.hoisted(() => ({
  pathname: "/app/analytics",
  getStoreAccess: vi.fn(),
  getPlatformAccess: vi.fn(),
  endImpersonation: vi.fn(),
  showToast: vi.fn(),
  pageMounted: vi.fn(),
  router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock("@/components/runtime-branding",()=>({RuntimeBranding:({children}:{children:ReactNode})=><>{children}</>}));
vi.mock("@/components/selfx-brand-logo",()=>({SelfxBrandLogo:()=> <span>Logo</span>}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => mocks.router,
}));
vi.mock("@/lib/session", () => ({
  useSession: () => ({
    status: "authenticated",
    accessToken: "test-token",
    user: { id: "merchant", hasPlatformAccess: false },
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));
vi.mock("@/lib/current-store", async (original) => ({
  ...(await original<typeof import("@/lib/current-store")>()),
  getCurrentMerchantStoreAccess: mocks.getStoreAccess,
}));
vi.mock("@/lib/access-control", () => ({
  getCurrentPlatformAccess: mocks.getPlatformAccess,
}));
vi.mock("@/lib/stores", () => ({
  endStoreImpersonation: mocks.endImpersonation,
}));
vi.mock("@selfx/ui", () => ({
  AppShell: ({
    children,
    dashboardSwitch,
    headerAction,
    fullscreen,
    navItems,
  }: {
    children: ReactNode;
    dashboardSwitch?: { type: string; onChange: (type: string) => void };
    headerAction?: ReactNode;
    fullscreen?: boolean;
    navItems: Array<{
      label: string;
      href?: string;
      children?: Array<{ label: string; href?: string }>;
    }>;
  }) => (
    <main
      data-testid="app-shell"
      data-fullscreen={fullscreen}
      data-online-store-link={
        navItems.find((item) => item.label === "Online Store")?.href
      }
      data-online-store-submenu={
        navItems.find((item) => item.label === "Online Store")?.children
          ?.length ?? 0
      }
      data-top-level-products={
        navItems.filter((item) => item.label === "Products").length
      }
      data-online-store-products-link={
        navItems
          .find((item) => item.label === "Online Store")
          ?.children?.find((item) => item.label === "Products")?.href
      }
      data-general-settings-link={
        navItems
          .find((item) => item.label === "Settings")
          ?.children?.find((item) => item.label === "General Settings")?.href
      }
      data-online-store-settings-link={
        navItems
          .find((item) => item.label === "Online Store")
          ?.children?.find((item) => item.label === "Settings")?.href
      }
    >
      <header>{headerAction}</header>
      {dashboardSwitch ? (
        <button
          onClick={() =>
            dashboardSwitch.onChange(
              dashboardSwitch.type === "business" ? "mobile" : "business",
            )
          }
        >
          Toggle {dashboardSwitch.type}
        </button>
      ) : null}
      {children}
    </main>
  ),
  Button: ({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  LoadingState: ({ label }: { label: string }) => <p>{label}</p>,
  ErrorState: ({ title }: { title: string }) => <p>{title}</p>,
  useToast: () => ({ showToast: mocks.showToast }),
}));

const storeContext = {
  store: { id: "store-1", name: "Test Store", status: "ACTIVE" },
  permissions: {
    permissions: ["analytics.view", "stores.view", "users.view"],
    featureKeys: ["ANALYTICS"],
    platformBypass: false,
    storeLocationLimit: 3,
  },
  impersonation: null,
};

function MerchantPage() {
  mocks.pageMounted();
  return <p>Merchant page</p>;
}

describe("merchant-only shell routes", () => {
  it("retains the draft during a focus recheck and removes it when Store access is revoked", async () => {
    mocks.pathname = "/app/products/garments/new";
    render(
      <AuthenticatedShell>
        <input aria-label="Draft" />
      </AuthenticatedShell>,
    );
    const draft = await screen.findByRole("textbox");
    fireEvent.change(draft, { target: { value: "Unsaved garment" } });
    fireEvent.focus(window);
    expect(screen.getByRole("textbox")).toBe(draft);
    mocks.getStoreAccess.mockResolvedValue({
      ...storeContext,
      permissions: { ...storeContext.permissions, permissions: [] },
    });
    fireEvent.focus(window);
    expect(await screen.findByText("Store access required")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
  it("only offers mobile switching to a platform usage viewer and resets through the Business route", async () => {
    mocks.pathname = "/app/dashboard";
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: false,
      permissions: ["USAGE_VIEW"],
    });
    const result = render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    fireEvent.click(await screen.findByText("Toggle business"));
    expect(mocks.router.push).toHaveBeenCalledWith("/app/dashboard/mobile");
    mocks.pathname = "/app/dashboard/mobile";
    result.rerender(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    fireEvent.click(await screen.findByText("Toggle mobile"));
    expect(mocks.router.push).toHaveBeenCalledWith("/app/dashboard");
  });
  it("blocks direct mobile access for Store users", async () => {
    mocks.pathname = "/app/dashboard/mobile";
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(
      await screen.findByText("Mobile Dashboard access required"),
    ).toBeTruthy();
    expect(mocks.pageMounted).not.toHaveBeenCalled();
  });
  it("hides platform mobile analytics during Store impersonation", async () => {
    mocks.pathname = "/app/dashboard/mobile";
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    mocks.getStoreAccess.mockResolvedValue({
      ...storeContext,
      impersonation: {
        id: "impersonation",
        targetStoreName: "Store",
        expiresAt: "2026-10-25T18:00:00Z",
      },
    });
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Impersonating Store")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "End impersonation" }),
    ).toBeTruthy();
    expect(screen.queryByText("Toggle mobile")).toBeNull();
    expect(mocks.pageMounted).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pathname = "/app/analytics";
    mocks.getStoreAccess.mockResolvedValue(storeContext);
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: false,
      permissions: [],
    });
  });

  afterEach(cleanup);

  it.each([
    "/app/analytics",
    "/app/locations",
    "/app/staff",
    "/app/products/garments",
    "/app/products/jewellery",
    "/app/online-store",
    "/app/online-store/homepage",
    "/app/online-store/settings",
    "/app/store-settings",
    "/app/online-store/products",
    "/app/online-store/products/garments",
    "/app/online-store/products/jewellery",
    "/app/online-store/products/garments/new",
    "/app/online-store/products/jewellery/new",
    "/app/online-store/preview",
    "/app/online-store/view",
    "/app/kiosks",
    "/app/kiosks/device/edit",
  ])("does not mount %s in platform mode", async (pathname) => {
    mocks.pathname = pathname;
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Store access required")).toBeTruthy();
    expect(mocks.pageMounted).not.toHaveBeenCalled();
  });

  it("waits for Store access before mounting a merchant page", () => {
    mocks.getStoreAccess.mockReturnValue(new Promise(() => {}));
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(screen.getByText("Checking Store access")).toBeTruthy();
    expect(mocks.pageMounted).not.toHaveBeenCalled();
  });

  it("allows an authorized Store user", async () => {
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Merchant page")).toBeTruthy();
  });

  it("keeps one General Settings link in the dashboard shell", async () => {
    mocks.pathname = "/app/store-settings";
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Merchant page")).toBeTruthy();
    const shell = screen.getByTestId("app-shell");
    expect(shell.getAttribute("data-fullscreen")).toBe("false");
    expect(shell.getAttribute("data-online-store-link")).toBeNull();
    expect(shell.getAttribute("data-online-store-submenu")).toBe("5");
    expect(shell.getAttribute("data-general-settings-link")).toBe("/app/store-settings");
    expect(shell.getAttribute("data-online-store-settings-link")).toBeNull();
    expect(shell.getAttribute("data-top-level-products")).toBe("0");
    expect(shell.getAttribute("data-online-store-products-link")).toBe(
      "/app/online-store/products",
    );
  });

  it("opens the saved storefront without dashboard chrome", async () => {
    mocks.pathname = "/app/online-store/view";
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Merchant page")).toBeTruthy();
    expect(
      screen.getByTestId("app-shell").getAttribute("data-fullscreen"),
    ).toBe("true");
  });

  it("uses the target Store permissions during controlled impersonation", async () => {
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    mocks.getStoreAccess.mockResolvedValue({
      ...storeContext,
      impersonation: {
        id: "impersonation-1",
        targetStoreName: "Test Store",
        expiresAt: "2026-09-17T18:00:00Z",
      },
    });
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Merchant page")).toBeTruthy();
    expect(screen.getByText("Impersonating Test Store")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "End impersonation" }),
    ).toBeTruthy();
  });

  it("ends impersonation from the shared header and confirms it with a toast", async () => {
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    mocks.getStoreAccess.mockResolvedValue({
      ...storeContext,
      impersonation: {
        id: "impersonation-1",
        targetStoreName: "Test Store",
        expiresAt: "2026-09-17T18:00:00Z",
      },
    });

    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "End impersonation" }),
    );

    await waitFor(() =>
      expect(mocks.endImpersonation).toHaveBeenCalledWith(
        "test-token",
        "impersonation-1",
      ),
    );
    expect(mocks.showToast).toHaveBeenCalledWith({
      title: "Impersonation ended",
      description: "You left Test Store.",
      variant: "success",
    });
    expect(mocks.router.replace).toHaveBeenCalledWith("/app/stores");
  });

  it("does not bypass the target Store plan during impersonation", async () => {
    mocks.getPlatformAccess.mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    mocks.getStoreAccess.mockResolvedValue({
      ...storeContext,
      permissions: {
        ...storeContext.permissions,
        featureKeys: [],
        platformBypass: true,
      },
      impersonation: {
        id: "impersonation-1",
        targetStoreName: "Test Store",
        expiresAt: "2026-09-17T18:00:00Z",
      },
    });
    render(
      <AuthenticatedShell>
        <MerchantPage />
      </AuthenticatedShell>,
    );
    expect(await screen.findByText("Store access required")).toBeTruthy();
    expect(mocks.pageMounted).not.toHaveBeenCalled();
  });
});
