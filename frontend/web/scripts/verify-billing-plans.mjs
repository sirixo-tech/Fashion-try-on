/* global document, getComputedStyle, innerWidth */
// Local synthetic billing verification. No real payment, external checkout or screenshots.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  modulePath = process.env.SELFX_PLAYWRIGHT_MODULE || "playwright";
const { chromium } = require(modulePath),
  { expect } = require(path.join(modulePath, "test"));
const AxeBuilder = require(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;
const base = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3014";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const stamp = "2026-11-30T00:00:00Z";
const features = Array.from({ length: 7 }, (_, i) => ({
  key: `FEATURE_${i}`,
  displayName: `Included feature ${i + 1}`,
  description: "Synthetic plan feature",
  group: "Store capabilities",
  sortOrder: i,
  active: true,
}));
const growth = {
  id: "growth",
  code: "growth",
  name: "Growth",
  status: "ACTIVE",
  billingMode: "CREDIT_LIMITED",
  currency: "INR",
  monthlyPriceCents: 10000,
  creditUnitPriceCents: null,
  includedCredits: 100,
  trialCredits: 0,
  storeLocationLimit: 2,
  extraCreditPriceCents: null,
  kioskMonthlyRentCents: 1000,
  kioskDeviceLimit: 3,
  channels: ["KIOSK"],
  featureKeys: features.map((f) => f.key),
  assignedStoreCount: 3,
  metadata: null,
  createdAt: stamp,
  updatedAt: stamp,
};
const usage = {
  ...growth,
  id: "usage",
  code: "usage",
  name: "Usage",
  billingMode: "POSTPAID_PAYG",
  monthlyPriceCents: 0,
  creditUnitPriceCents: 125,
  includedCredits: 0,
  trialCredits: 0,
};
const results = [];
async function fixture(browser, width, theme, profile = "merchant") {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await context.addInitScript(
    (theme) => localStorage.setItem("selfx-theme", theme),
    theme,
  );
  const page = await context.newPage(),
    calls = [],
    unknown = [],
    errors = [];
  const state = { delayWrite: false, failPlans: false, payments: [] };
  const platform = profile === "platform" || profile === "pricing-viewer";
  const plans = [structuredClone(growth), structuredClone(usage)];
  const summary = {
    availableCredits: 72,
    subscription: {
      id: "subscription",
      status: "ACTIVE",
      channels: ["KIOSK"],
      includedCredits: 100,
      trialCredits: 0,
      currentPeriodStart: "2026-11-01T00:00:00Z",
      currentPeriodEnd: "2026-12-01T00:00:00Z",
      trialStartedAt: null,
      trialEndsAt: null,
      featureKeys: [],
      pricingPlan: plans[0],
    },
  };
  const store = {
    id: "north",
    name: "North Studio",
    slug: "north-studio",
    status: "ACTIVE",
    subscription: summary,
  };
  const permission = {
    storeId: "north",
    permissions: ["analytics.view"],
    resourcePermissions: [],
    platformBypass: false,
    storeLocationLimit: 2,
    featureKeys: ["ANALYTICS"],
    membershipId: "viewer",
  };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      p = url.pathname,
      method = request.method(),
      body = request.postDataJSON();
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    calls.push({
      path: p,
      method,
      body,
      query: Object.fromEntries(url.searchParams),
    });
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    if (p === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-only",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Preview",
          hasPlatformAccess: platform,
          status: "ACTIVE",
        },
      });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store: platform ? null : store,
        permissions: platform ? null : permission,
        hasMultipleStores: false,
        impersonation: null,
      });
    if (p === "/api/v1/admin/access/me")
      return json({
        isSuperadmin: profile === "platform",
        permissions: profile === "pricing-viewer" ? ["PRICING_VIEW"] : [],
      });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p === "/api/v1/admin/platform-settings/virtual-try-on")
      return json({ defaultCurrency: "INR" });
    if (p === "/api/v1/pricing/plans/features") return json({ data: features });
    if (p === "/api/v1/pricing/plans/available")
      return json({ data: plans.filter((plan) => plan.status === "ACTIVE") });
    if (p === "/api/v1/admin/pricing/plans") {
      if (state.failPlans)
        return json(
          {
            error: {
              code: "REQUEST_FAILED",
              message: "Synthetic pricing unavailable",
            },
          },
          500,
        );
      if (method === "POST") {
        if (state.delayWrite)
          await new Promise((resolve) => setTimeout(resolve, 800));
        const plan = { ...growth, ...body, id: "created", updatedAt: stamp };
        plans.push(plan);
        return json(plan);
      }
      return json({ data: plans });
    }
    if (p.startsWith("/api/v1/admin/pricing/plans/")) {
      const id = p.split("/").at(-1),
        plan = plans.find((plan) => plan.id === id);
      Object.assign(plan, body);
      return json(plan);
    }
    if (p === "/api/v1/admin/stores")
      return json({
        data: [
          store,
          { ...store, id: "south", name: "South Studio", slug: "south-studio" },
        ],
        pagination: { page: 1, pageSize: 100, total: 2, totalPages: 1 },
      });
    if (
      p === "/api/v1/admin/stores/north" ||
      p === "/api/v1/admin/stores/south"
    )
      return json({ ...store, id: p.endsWith("south") ? "south" : "north" });
    if (p.endsWith("/credits/diagnostics"))
      return json({
        availableCredits: summary.availableCredits,
        totals: {
          grantedCredits: summary.availableCredits + 28,
          consumedCredits: 28,
          manualAdjustments: 0,
          netCredits: summary.availableCredits,
        },
        byChannel: [],
        topProducts: [],
        recentLedgerEntries: [
          {
            id: "ledger",
            entryType: "GRANT",
            channel: "KIOSK",
            quantity: 100,
            balanceAfter: 100,
            reason: "Verified credit grant",
            productId: null,
            occurredAt: stamp,
          },
        ],
      });
    if (p === "/api/v1/admin/usage/summary") {
      const counts = {
        sessionsStarted: 13,
        runsCreated: 4,
        completedRuns: 4,
        failedRuns: 0,
        tryOnsGenerated: 4,
        downloadsCompleted: 1,
      };
      const selected = url.searchParams.get("storeId");
      return json({
        range: {
          preset: url.searchParams.get("range") || "30d",
          from: "2026-11-01T00:00:00Z",
          to: stamp,
        },
        scope: selected
          ? { mode: "STORE", storeId: selected, storeName: "North Studio" }
          : { mode: "PLATFORM" },
        totals: {
          ...counts,
          sessionsCompleted: 8,
          sessionsIdleExpired: 2,
          queuedRuns: 0,
          processingRuns: 0,
          downloadRate: 25,
          successRate: 100,
        },
        stores: [{ ...counts, storeId: "north", storeName: "North Studio" }],
        kiosks: [
          {
            ...counts,
            kioskDeviceId: "kiosk",
            displayName: "Front Display",
            storeId: "north",
            storeName: "North Studio",
          },
        ],
        products: [],
        categories: [],
        channels: [],
        daily: [],
      });
    }
    if (p === "/api/v1/admin/stores/north/plan-selection") {
      if (method === "POST") {
        if (state.delayWrite)
          await new Promise((resolve) => setTimeout(resolve, 900));
        const plan = plans.find((plan) => plan.id === body.planId);
        state.payments = [
          {
            id: "payment",
            planId: plan.id,
            planName: plan.name,
            status: "PENDING",
            amountMinor: plan.monthlyPriceCents,
            currency: plan.currency,
            purpose: "PLAN",
            checkoutUrl: "https://checkout.invalid/fixture",
            expiresAt: "2099-01-01T00:00:00Z",
            effectiveAfter: null,
          },
        ];
        return json(state.payments[0]);
      }
      return json({
        summary,
        billingOwner: profile === "shopify" ? "SHOPIFY" : "SELFX",
        manageUrl:
          profile === "shopify" ? "https://shopify.invalid/app/plans" : null,
        phonepeAvailable: true,
        canManage: profile !== "readonly",
        scheduled: null,
        payments: state.payments,
      });
    }
    if (
      p === "/api/v1/admin/stores/north/plan-selection/payments/payment/check"
    ) {
      state.payments[0].status = "PAID";
      summary.availableCredits = 172;
      return json(state.payments[0]);
    }
    unknown.push(`${method} ${p}`);
    return json(
      {
        error: {
          code: "UNCONFIGURED_FIXTURE",
          message: "Unconfigured fixture",
        },
      },
      500,
    );
  });
  return { context, page, calls, unknown, errors, state };
}
async function settled(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}
async function fits(page, name) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    `${name}: horizontal overflow`,
  );
}
async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function dialogFits(page, width, size) {
  const d = page.getByRole("dialog");
  await expect(d).toHaveAttribute("data-dialog-size", size);
  const b = await d.boundingBox();
  assert(
    b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= 901,
  );
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  const footer = await d.locator('[data-slot="dialog-footer"]').boundingBox();
  assert(footer.y + footer.height <= 901);
}
async function scan(page, name) {
  const report = await new AxeBuilder({ page })
      .include("[data-selfx-admin-ui]")
      .analyze(),
    retained = [];
  for (const v of report.violations)
    for (const node of v.nodes) {
      const palette =
        v.id === "color-contrast" &&
        (await page.locator(node.target[0]).evaluate((el) => {
          const s = getComputedStyle(el),
            action =
              el.matches('[data-slot="button"][data-variant="default"]') ||
              (el.matches("a") && el.classList.contains("group/button"));
          return (
            action &&
            s.backgroundColor === "rgb(255, 113, 25)" &&
            s.color === "rgb(255, 255, 255)"
          );
        }));
      assert(palette, `${name}: ${v.id}: ${JSON.stringify(node.target)}`);
      retained.push("retained orange/white primary action contrast");
    }
  results.push({ name, accessibilityExceptions: retained });
}
function clean(f) {
  assert.deepEqual(f.unknown, []);
  assert.deepEqual(f.errors, []);
}
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [width, theme] of [
    [1440, "light"],
    [1440, "dark"],
    [375, "light"],
    [390, "dark"],
    [768, "light"],
    [1024, "light"],
    [1920, "light"],
  ]) {
    const m = await fixture(browser, width, theme),
      { page } = m;
    await page.goto(`${base}/app/billing`);
    await expect(
      page.getByRole("button", { name: "Buy credits", exact: true }),
    ).toBeEnabled();
    await settled(page);
    await fits(page, "merchant-billing");
    if (width === 1440) await scan(page, `billing-${theme}`);
    await page
      .getByRole("button", { name: "Buy credits", exact: true })
      .click();
    await dialogFits(page, width, "standard");
    await expect(
      page
        .getByRole("dialog")
        .getByRole("button", { name: "Continue to PhonePe", exact: true }),
    ).toBeDisabled();
    if (width === 1440) await scan(page, `purchase-${theme}`);
    await page.keyboard.press("Escape");
    clean(m);
    await m.context.close();
    const f = await fixture(browser, width, theme, "platform");
    await f.page.goto(`${base}/app/platform/pricing`);
    await expect(
      f.page.getByRole("link", { name: "Edit Growth", exact: true }),
    ).toBeVisible();
    await settled(f.page);
    await fits(f.page, "plans");
    if (width === 1440) await scan(f.page, `plans-${theme}`);
    await f.page
      .getByRole("button", { name: "+2 more", exact: true })
      .first()
      .click();
    await dialogFits(f.page, width, "standard");
    await f.page.keyboard.press("Escape");
    await f.page.goto(`${base}/app/platform/pricing/growth/edit`);
    await expect(f.page.getByLabel("Plan name", { exact: true })).toHaveValue(
      "Growth",
    );
    await settled(f.page);
    await fits(f.page, "editor");
    await expect(
      f.page.getByRole("navigation", { name: "Plan sections", exact: true }),
    ).toBeVisible();
    if (width === 1440) await scan(f.page, `editor-${theme}`);
    clean(f);
    await f.context.close();
    results.push({ name: `responsive-${width}-${theme}`, result: "passed" });
  }
  const m = await fixture(browser, 1440, "light"),
    { page } = m;
  await page.goto(`${base}/app/billing`);
  await expect(
    page.getByRole("button", { name: "Buy credits", exact: true }),
  ).toBeEnabled();
  m.state.delayWrite = true;
  await page.getByRole("button", { name: "Buy credits", exact: true }).click();
  const d = page.getByRole("dialog");
  await d.getByRole("checkbox").check();
  await d
    .getByRole("button", { name: "Continue to PhonePe", exact: true })
    .click();
  await expect(
    d.getByRole("button", { name: "Processing…", exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByRole("button", { name: "Close", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(d).toBeVisible();
  await expect(d).toHaveCount(0);
  const purchase = m.calls.find(
    (c) => c.path.endsWith("/plan-selection") && c.method === "POST",
  );
  assert.deepEqual(
    { ...purchase.body, clientRequestId: "id" },
    {
      planId: "growth",
      planUpdatedAt: stamp,
      clientRequestId: "id",
      acceptTerms: true,
    },
  );
  assert.match(purchase.body.clientRequestId, /^[0-9a-f-]{36}$/i);
  await page
    .getByRole("button", { name: "Check payment status", exact: true })
    .click();
  await expect(page.getByText("172", { exact: true }).first()).toBeVisible();
  await choose(page, "Date range", "Last 7 days");
  assert(
    m.calls.some(
      (c) =>
        c.path.endsWith("/usage/summary") &&
        c.query.range === "7d" &&
        c.query.storeId === "north",
    ),
  );
  assert(
    !m.calls.some((c) => c.path.endsWith("/usage/summary") && !c.query.storeId),
  );
  clean(m);
  await m.context.close();
  results.push({
    name: "terms-pending-purchase-payload-status-balance-store-scope",
    result: "passed",
  });
  const p = await fixture(browser, 1440, "light", "platform");
  await p.page.goto(`${base}/app/billing`);
  await expect(p.page.getByText("Top Stores", { exact: true })).toBeVisible();
  await choose(p.page, "Client", "North Studio");
  await expect(p.page.getByText("Top Stores", { exact: true })).toHaveCount(0);
  await p.page.goto(`${base}/app/platform/pricing`);
  await p.page.getByLabel("Search plans", { exact: true }).fill("usage");
  await expect(
    p.page.getByRole("link", { name: "Edit Growth", exact: true }),
  ).toHaveCount(0);
  await expect(
    p.page.getByRole("link", { name: "Edit Usage", exact: true }),
  ).toBeVisible();
  await p.page.getByRole("button", { name: "Clear", exact: true }).click();
  await p.page
    .getByRole("button", { name: "Archive Growth", exact: true })
    .click();
  await dialogFits(p.page, 1440, "compact");
  await p.page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive", exact: true })
    .click();
  await expect(p.page.getByText("ARCHIVED", { exact: true })).toBeVisible();
  assert.deepEqual(
    p.calls.find(
      (c) => c.path.endsWith("/pricing/plans/growth") && c.method === "PATCH",
    ).body,
    { status: "ARCHIVED" },
  );
  await p.page.goto(`${base}/app/platform/pricing/new`);
  await expect(p.page.getByLabel("Plan name", { exact: true })).toBeVisible();
  await settled(p.page);
  await p.page.getByLabel("Plan name", { exact: true }).fill("Synthetic Usage");
  await choose(p.page, "Billing model", "Pay as you go (postpaid)");
  await p.page.getByLabel("Price per credit", { exact: true }).fill("1.25");
  p.state.delayWrite = true;
  await p.page
    .getByRole("button", { name: "Save changes", exact: true })
    .first()
    .click();
  await expect(p.page.getByLabel("Plan name", { exact: true })).toBeDisabled();
  await expect(p.page).toHaveURL(`${base}/app/platform/pricing/created/edit`);
  const created = p.calls.find(
    (c) => c.path === "/api/v1/admin/pricing/plans" && c.method === "POST",
  ).body;
  assert.equal(created.creditUnitPriceCents, 125);
  assert.equal(created.monthlyPriceCents, 0);
  assert.equal(created.includedCredits, 0);
  assert.equal(created.trialCredits, 0);
  await expect(
    p.page.getByRole("combobox", { name: "Billing model", exact: true }),
  ).toBeDisabled();
  clean(p);
  await p.context.close();
  results.push({
    name: "platform-scope-search-archive-postpaid-create-contract",
    result: "passed",
  });
  for (const profile of ["readonly", "shopify", "pricing-viewer"]) {
    const f = await fixture(browser, 1440, "light", profile),
      { page } = f;
    if (profile === "pricing-viewer") {
      await page.goto(`${base}/app/platform/pricing/growth/edit`);
      await expect(
        page.getByLabel("Plan name", { exact: true }),
      ).toBeDisabled();
      for (const button of await page
        .getByRole("button", { name: "Save changes", exact: true })
        .all())
        await expect(button).toBeDisabled();
    } else {
      await page.goto(`${base}/app/billing`);
      await settled(page);
      if (profile === "readonly")
        await expect(
          page.getByRole("button", { name: "Buy credits", exact: true }),
        ).toBeDisabled();
      if (profile === "shopify") {
        await expect(
          page
            .getByRole("link", { name: "Choose in Shopify", exact: true })
            .first(),
        ).toHaveAttribute("href", "https://shopify.invalid/app/plans");
        assert(
          !f.calls.some(
            (c) => c.method === "POST" && c.path.includes("/plan-selection"),
          ),
        );
      }
    }
    clean(f);
    await f.context.close();
    results.push({ name: `access-${profile}`, result: "passed" });
  }
  await fs.writeFile(
    new URL(
      "../../../docs/admin-ui-poc/billing-plans-results.json",
      import.meta.url,
    ),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
