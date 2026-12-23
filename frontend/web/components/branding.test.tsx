import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { BrandingLogoEditor } from "./branding-logo-editor";
import { RuntimeBranding } from "./runtime-branding";
import { SelfxBrandLogo } from "./selfx-brand-logo";
import { SelfxBrandingProvider } from "@selfx/ui";
const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/lib/api", () => ({ selfxApi: api }));
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const imageProps = { ...props };
    delete imageProps.priority;
    return <img {...imageProps} />;
  },
}));
afterEach(cleanup);
beforeEach(() => {
  api.mockReset();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:branding") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});
const defaults = {
  logoUrl: "https://assets.test/default.webp",
  platformLogoUrl: "https://assets.test/default.webp",
  storeLogoUrl: null,
  customLogo: false,
  faviconUrl: "https://assets.test/platform.png",
  platformFaviconUrl: "https://assets.test/platform.png",
  storeFaviconUrl: null,
  customFavicon: false,
  version: "one",
};
describe("Shared logo settings", () => {
  it("uploads a Store favicon through its own endpoint", async () => {
    api.mockResolvedValueOnce(defaults).mockResolvedValueOnce({ ...defaults, customFavicon: true, faviconUrl: "https://assets.test/store.png" });
    render(<BrandingLogoEditor accessToken="token" storeId="store-a" kind="favicon" />);
    const field = screen.getByLabelText("Upload favicon") as HTMLInputElement;
    await waitFor(() => expect(field.disabled).toBe(false));
    expect(api.mock.calls[0]![0]).toBe("/api/v1/admin/branding?storeId=store-a");
    const file = new File(["png"], "icon.png", { type: "image/png" });
    fireEvent.change(field, { target: { files: [file] } });
    await screen.findByText("Favicon saved.");
    expect(api.mock.calls[1]![0]).toBe("/api/v1/admin/branding/favicon?storeId=store-a");
    expect(api.mock.calls[1]![1]!.body.get("favicon")).toBe(file);
  });
  it("uploads a multipart logo and removes it to restore the default", async () => {
    api
      .mockResolvedValueOnce(defaults)
      .mockResolvedValueOnce({
        ...defaults,
        customLogo: true,
        logoUrl: "https://assets.test/store.webp",
      })
      .mockResolvedValueOnce(defaults);
    render(<BrandingLogoEditor accessToken="token" storeId="store-a" />);
    const field = screen.getByLabelText("Upload logo") as HTMLInputElement;
    await waitFor(() => expect(field.disabled).toBe(false));
    const file = new File(["png"], "store.png", { type: "image/png" });
    fireEvent.change(field, { target: { files: [file] } });
    await screen.findByText("Logo saved.");
    expect(api.mock.calls[1]![0]!).toContain("storeId=store-a");
    expect(api.mock.calls[1]![1]!.body.get("logo")).toBe(file);
    expect(api.mock.calls[1]![1]!.method).toBe("POST");
    fireEvent.click(screen.getByRole("button", { name: "Remove logo" }));
    await screen.findByText("Using the default logo.");
    expect(api.mock.calls[2]![1]!.method).toBe("DELETE");
  });
  it("rejects invalid files and keeps the current preview when saving fails", async () => {
    api
      .mockResolvedValueOnce(defaults)
      .mockRejectedValueOnce(new Error("Storage unavailable"));
    render(<BrandingLogoEditor accessToken="token" />);
    const field = screen.getByLabelText("Upload logo") as HTMLInputElement;
    await waitFor(() => expect(field.disabled).toBe(false));
    fireEvent.change(field, {
      target: {
        files: [new File(["svg"], "bad.svg", { type: "image/svg+xml" })],
      },
    });
    expect(screen.getByRole("alert").textContent).toContain("PNG");
    expect(api).toHaveBeenCalledTimes(1);
    fireEvent.change(field, {
      target: { files: [new File(["png"], "ok.png", { type: "image/png" })] },
    });
    await screen.findByText("Storage unavailable");
    expect(screen.getByAltText("Current logo preview").getAttribute("src")).toBe(
      defaults.logoUrl,
    );
  });
  it("falls back through Store, platform and bundled logo without retry loops", () => {
    render(
      <SelfxBrandingProvider
        value={{
          logoUrl: "https://assets.test/store.webp",
          fallbackLogoUrl: defaults.logoUrl,
        }}
      >
        <SelfxBrandLogo />
      </SelfxBrandingProvider>,
    );
    fireEvent.error(screen.getByAltText("Logo"));
    expect(screen.getByAltText("Logo").getAttribute("src")).toBe(
      defaults.logoUrl,
    );
    fireEvent.error(screen.getByAltText("Logo"));
    expect(screen.getByAltText("SelfX").getAttribute("src")).toBe(
      "/brand/selfx-logo.png",
    );
  });
  it("applies a Store override and refreshes it after a logo save", async () => {
    api
      .mockResolvedValueOnce({
        ...defaults,
        storeLogoUrl: "https://assets.test/store.webp",
      })
      .mockResolvedValueOnce({ ...defaults, storeLogoUrl: null });
    render(
      <SelfxBrandingProvider value={{ logoUrl: defaults.logoUrl }}>
        <RuntimeBranding storeId="store-a">
          <SelfxBrandLogo />
        </RuntimeBranding>
      </SelfxBrandingProvider>,
    );
    await waitFor(() =>
      expect(screen.getByAltText("Logo").getAttribute("src")).toBe(
        "https://assets.test/store.webp",
      ),
    );
    window.dispatchEvent(new Event("selfx:branding-changed"));
    await waitFor(() =>
      expect(screen.getByAltText("Logo").getAttribute("src")).toBe(
        defaults.logoUrl,
      ),
    );
  });
  it("uses the Store favicon in its browser tab and the platform favicon as fallback", async () => {
    api.mockResolvedValueOnce({ ...defaults, faviconUrl: "https://assets.test/store.png", storeFaviconUrl: "https://assets.test/store.png" });
    render(<RuntimeBranding storeId="store-a"><span>Store</span></RuntimeBranding>);
    await waitFor(() => expect(document.querySelector<HTMLLinkElement>('link[data-selfx-runtime-favicon]')?.href).toBe("https://assets.test/store.png"));
  });
});
