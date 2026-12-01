import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SelfxUiProvider } from "@selfx/ui";
import PricingPage from "../app/app/platform/pricing/page";
import { getCurrentPlatformAccess } from "@/lib/access-control";
import { listPricingPlans, listPlanFeatures } from "@/lib/pricing";
vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "token" }),
}));
vi.mock("@/lib/access-control", () => ({ getCurrentPlatformAccess: vi.fn() }));
vi.mock("@/lib/pricing", () => ({
  listPricingPlans: vi.fn(),
  listPlanFeatures: vi.fn(),
  updatePricingPlan: vi.fn(),
}));
const plan = {
  id: "growth",
  name: "Growth",
  code: "growth",
  status: "ACTIVE",
  billingMode: "CREDIT_LIMITED",
  currency: "INR",
  monthlyPriceCents: 12000,
  includedCredits: 100,
  trialCredits: 0,
  storeLocationLimit: 2,
  channels: ["KIOSK"],
  featureKeys: [],
  assignedStoreCount: 3,
  updatedAt: "2026-11-30T00:00:00Z",
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: true,
    permissions: [],
  });
  vi.mocked(listPlanFeatures).mockResolvedValue([]);
  vi.mocked(listPricingPlans).mockResolvedValue([
    plan,
    {
      ...plan,
      id: "usage",
      code: "usage",
      name: "Usage",
      billingMode: "POSTPAID_PAYG",
      creditUnitPriceCents: 125,
    },
  ] as never);
});
afterEach(cleanup);
it("searches plan names and retains one relevant status selector", async () => {
  render(
    <SelfxUiProvider>
      <PricingPage />
    </SelfxUiProvider>,
  );
  await screen.findByText("Growth");
  const search = screen.getByLabelText("Search plans");
  expect(search.closest("[data-selfx-admin-ui]")).toBeTruthy();
  fireEvent.change(search, { target: { value: "usage" } });
  expect(screen.queryByText("Growth")).toBeNull();
  expect(screen.getByText("Usage")).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Plan status" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByText("Growth")).toBeTruthy();
});
it("does not load Platform pricing for a Store-only user", async () => {
  vi.mocked(getCurrentPlatformAccess).mockResolvedValue({
    isSuperadmin: false,
    permissions: [],
  });
  render(
    <SelfxUiProvider>
      <PricingPage />
    </SelfxUiProvider>,
  );
  expect(await screen.findByText("Plans are platform-only")).toBeTruthy();
  expect(listPricingPlans).not.toHaveBeenCalled();
});
