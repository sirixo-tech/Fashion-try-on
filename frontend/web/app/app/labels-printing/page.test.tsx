import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import LabelsPrintingPage from "./page";
import { getCurrentMerchantStore } from "@/lib/current-store";
import {
  getStoreProductLabelSettings,
  updateStoreProductLabelSettings,
  type StoreProductLabelSettings,
} from "@/lib/stores";

vi.mock("@/lib/session", () => ({
  useSession: () => ({
    status: "authenticated",
    accessToken: "identity",
    user: { id: "user-1" },
  }),
}));
vi.mock("@/lib/current-store", () => ({
  getCurrentMerchantStore: vi.fn(),
}));
vi.mock("@/lib/stores", async (original) => ({
  ...(await original<typeof import("@/lib/stores")>()),
  getStoreProductLabelSettings: vi.fn(),
  updateStoreProductLabelSettings: vi.fn(),
}));

const settings = (): StoreProductLabelSettings => ({
  labelSize: "50X60",
  showDivider: false,
  customText: null,
  barcodePrefix: "100123",
  blocks: [
    { id: "STORE_NAME", visible: true, align: "LEFT", emphasis: "BOLD" },
    { id: "PRODUCT_NAME", visible: true, align: "LEFT", emphasis: "BOLD" },
    { id: "PRICE", visible: true, align: "LEFT", emphasis: "LARGE" },
    { id: "BARCODE", visible: true, align: "CENTER", emphasis: "NORMAL" },
    {
      id: "BARCODE_NUMBER",
      visible: true,
      align: "CENTER",
      emphasis: "NORMAL",
    },
    {
      id: "CUSTOM_TEXT",
      visible: false,
      align: "LEFT",
      emphasis: "NORMAL",
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.mocked(getCurrentMerchantStore).mockResolvedValue({
    id: "store-1",
    name: "Demo Store",
  } as never);
  vi.mocked(getStoreProductLabelSettings).mockResolvedValue(settings());
  vi.mocked(updateStoreProductLabelSettings).mockImplementation(
    async (_token, _storeId, input) => ({
      ...input,
      barcodePrefix: "100123",
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("previews and saves Store-scoped label configuration", async () => {
  render(<LabelsPrintingPage />);

  expect(
    await screen.findByRole("heading", { name: "Labels & Printing" }),
  ).toBeTruthy();
  expect(screen.getByText("100123")).toBeTruthy();
  expect(screen.getByText("2 100123 000012")).toBeTruthy();

  fireEvent.click(screen.getByRole("switch", { name: "Show Store name" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() =>
    expect(updateStoreProductLabelSettings).toHaveBeenCalledWith(
      "identity",
      "store-1",
      expect.objectContaining({
        blocks: expect.arrayContaining([
          expect.objectContaining({ id: "STORE_NAME", visible: false }),
        ]),
      }),
    ),
  );
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "Label settings saved.",
  );
});
