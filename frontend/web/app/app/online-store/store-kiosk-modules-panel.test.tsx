import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { selfxApi } from "@/lib/api";
import StoreKioskModulesPanel from "./store-kiosk-modules-panel";

vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));

beforeEach(() => vi.stubGlobal("PointerEvent", MouseEvent));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("limits the Store to two eligible modules and saves the new choice", async () => {
  vi.mocked(selfxApi).mockImplementation(async (_url, options) => ({
    selectedModules: options?.method === "PUT" ? ["JEWELLERY", "FUNNY_IMAGES"] : ["GARMENTS", "JEWELLERY"],
    eligibleModules: ["GARMENTS", "JEWELLERY", "FUNNY_IMAGES"],
    maximumSelectable: 2,
  }) as never);
  render(<StoreKioskModulesPanel storeId="store-1" accessToken="token" canEdit />);

  const garments = await screen.findByRole("checkbox", { name: "Garments" });
  const funny = screen.getByRole("checkbox", { name: "Funny Images" });
  expect(funny.hasAttribute("data-disabled")).toBe(true);
  expect(screen.getByRole("checkbox", { name: "Live Try-On" }).hasAttribute("data-disabled")).toBe(true);

  fireEvent.click(garments);
  expect(funny.hasAttribute("data-disabled")).toBe(false);
  fireEvent.click(funny);
  fireEvent.click(screen.getByRole("button", { name: "Save modules" }));

  await waitFor(() => {
    expect(selfxApi).toHaveBeenCalledWith(
      "/api/v1/admin/stores/store-1/kiosk-modules",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ selectedModules: ["JEWELLERY", "FUNNY_IMAGES"] }),
      }),
    );
  });
  expect(await screen.findByText(/Kiosk module selection saved/)).toBeTruthy();
});

it("offers Live Try-On when the Store's plan includes it", async () => {
  vi.mocked(selfxApi).mockResolvedValue({
    selectedModules: ["GARMENTS", "JEWELLERY"],
    eligibleModules: ["GARMENTS", "JEWELLERY", "LIVE_TRY_ON"],
    maximumSelectable: 2,
  } as never);
  render(<StoreKioskModulesPanel storeId="store-1" accessToken="token" canEdit />);

  const live = await screen.findByRole("checkbox", { name: "Live Try-On" });
  fireEvent.click(screen.getByRole("checkbox", { name: "Garments" }));
  expect(live.hasAttribute("data-disabled")).toBe(false);
  expect(screen.getByText("Live garment preview on Android kiosks")).toBeTruthy();
});
