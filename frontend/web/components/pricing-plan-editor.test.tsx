import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { SelfxUiProvider } from "@selfx/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PricingPlanEditor } from "./pricing-plan-editor";
import {
  createPricingPlan,
  listPlanFeatures,
  listPricingPlans,
} from "@/lib/pricing";
import { getCurrentPlatformAccess } from "@/lib/access-control";
import { getPlatformVirtualTryOnSettings } from "@/lib/platform-settings";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/access-control", () => ({ getCurrentPlatformAccess: vi.fn() }));
vi.mock("@/lib/platform-settings", () => ({
  getPlatformVirtualTryOnSettings: vi.fn(),
}));
vi.mock("@/lib/pricing", () => ({
  createPricingPlan: vi.fn(),
  updatePricingPlan: vi.fn(),
  listPlanFeatures: vi.fn(),
  listPricingPlans: vi.fn(),
}));

describe("postpaid plan editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
      isSuperadmin: true,
      permissions: [],
    });
    vi.mocked(getPlatformVirtualTryOnSettings).mockResolvedValue({
      defaultCurrency: "INR",
    } as never);
    vi.mocked(listPlanFeatures).mockResolvedValue([]);
    vi.mocked(listPricingPlans).mockResolvedValue([]);
    vi.mocked(createPricingPlan).mockImplementation(
      async (_token, input) =>
        ({ ...input, id: "created-payg", featureKeys: [] }) as never,
    );
  });
  afterEach(cleanup);

  it("saves a postpaid rate with no monthly fee, allowance, trial or advance credit-pack price", async () => {
    render(
      <SelfxUiProvider>
        <PricingPlanEditor mode="create" />
      </SelfxUiProvider>,
    );
    fireEvent.change(await screen.findByLabelText("Plan name"), {
      target: { value: "Usage plan" },
    });
    expect(
      screen.getByLabelText("Plan name").closest("[data-selfx-admin-ui]"),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Plan sections" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Pricing", level: 2 }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("combobox", { name: "Billing model" }));
    const option = await screen.findByRole("option", {
      name: "Pay as you go (postpaid)",
    });
    fireEvent.pointerDown(option, { pointerType: "mouse" });
    fireEvent.click(option);
    fireEvent.change(await screen.findByLabelText("Price per credit"), {
      target: { value: "1.25" },
    });
    fireEvent.submit(screen.getByLabelText("Plan name").closest("form")!);
    await waitFor(() =>
      expect(createPricingPlan).toHaveBeenCalledWith(
        "token",
        expect.objectContaining({
          billingMode: "POSTPAID_PAYG",
          creditUnitPriceCents: 125,
          currency: "INR",
          monthlyPriceCents: 0,
          includedCredits: 0,
          trialCredits: 0,
          extraCreditPriceCents: null,
        }),
      ),
    );
    expect(replace).toHaveBeenCalledWith(
      "/app/platform/pricing/created-payg/edit",
    );
  });

  it("offers four independent kiosk modules and saves their plan entitlements", async () => {
    vi.mocked(listPlanFeatures).mockResolvedValue([
      { key: "GARMENT_TRY_ON", displayName: "Garment Try-On", group: "Kiosks", sortOrder: 51, active: true },
      { key: "JEWELLERY_TRY_ON", displayName: "Jewellery Try-On", group: "Kiosks", sortOrder: 52, active: true },
      { key: "FUNNY_IMAGES", displayName: "Funny Images", group: "Kiosks", sortOrder: 55, active: true },
      { key: "LIVE_TRY_ON", displayName: "Live Try-On", group: "Try-On", sortOrder: 58, active: true },
    ] as never);
    render(<SelfxUiProvider><PricingPlanEditor mode="create" /></SelfxUiProvider>);
    expect(await screen.findByRole("heading", { name: "Kiosk modules" })).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /Garment Try-On/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Live Try-On/ }));
    expect((screen.getByRole("checkbox", { name: /Jewellery Try-On/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("checkbox", { name: /Funny Images/ }) as HTMLInputElement).checked).toBe(false);
    fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Kiosk plan" } });
    fireEvent.submit(screen.getByLabelText("Plan name").closest("form")!);
    await waitFor(() => expect(createPricingPlan).toHaveBeenCalledWith("token", expect.objectContaining({
      featureKeys: ["GARMENT_TRY_ON", "LIVE_TRY_ON"],
    })));
  });
});
