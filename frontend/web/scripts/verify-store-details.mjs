/* global document, getComputedStyle, innerWidth */
// Isolated local verification: synthetic APIs only, no screenshots or live writes.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const modulePath = process.env.SELFX_PLAYWRIGHT_MODULE || "playwright";
const { chromium } = require(modulePath);
const { expect } = require(path.join(modulePath, "test"));
const AxeBuilder = require(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;
const base = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3014";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const stamp = "2026-11-30T00:00:00Z";
const plan = {
  id: "growth",
  name: "Growth",
  code: "growth",
  status: "ACTIVE",
  currency: "INR",
  monthlyPriceCents: 10000,
  includedCredits: 100,
  trialCredits: 0,
  storeLocationLimit: 2,
  kioskDeviceLimit: 3,
  channels: ["KIOSK"],
  featureKeys: [],
  billingMode: "CREDIT_LIMITED",
};
const kiosk = {
  id: "display",
  displayName: "Front Display",
  status: "ACTIVE",
  platform: "android",
  lastSeenAt: stamp,
  latestConfigurationVersion: 3,
  assignment: {
    scope: "ORGANIZATION",
    organizationId: "north",
    organizationName: "North Studio",
    storeId: null,
    storeName: null,
  },
};
const store = {
  id: "north",
  name: "North Studio",
  slug: "north-studio",
  status: "ACTIVE",
  timezone: "Asia/Kolkata",
  contactEmail: "north@example.test",
  contactPhone: null,
  website: null,
  city: "Bengaluru",
  country: "India",
  totalKiosks: 1,
  activeKiosks: 1,
  offlineKiosks: 0,
  lastActivityAt: stamp,
  createdAt: stamp,
  updatedAt: stamp,
  kiosks: { data: [kiosk] },
  subscription: {
    availableCredits: 72,
    subscription: {
      id: "sub",
      status: "ACTIVE",
      currentPeriodStart: stamp,
      currentPeriodEnd: "2026-12-31T00:00:00Z",
      pricingPlan: plan,
    },
  },
};
const configuration = {
  version: 3,
  display: {
    idleMode: "STATIC",
    slideDurationSeconds: 6,
    title: "SelfX Virtual Try-On",
    subtitle: "Find your fit",
    ctaLabel: "Start Try-On",
    assets: [
      {
        id: "asset",
        type: "BUNDLED_IMAGE",
        label: "Default presentation",
        url: null,
        bundledAssetKey: "default-image",
        assetRef: null,
        sortOrder: 0,
      },
    ],
  },
  capture: {
    countdownSeconds: 10,
    soundEnabled: true,
    soundProfile: "SELFX_SIGNATURE",
  },
  experience: {
    enabledGarmentIntents: ["TOP", "BOTTOM", "FULL_OUTFIT"],
    maxTryOnPicks: 5,
    sessionIdleTimeoutSeconds: 120,
  },
  assetUpload: {
    supported: true,
    maxImageBytes: 12582912,
    maxVideoBytes: 83886080,
    maxVideoDurationSeconds: 60,
    supportedContentTypes: ["image/jpeg", "video/mp4"],
  },
};
const results = [];
async function fixture(browser, width, theme, readonly = false) {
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
  const state = { failSave: false, failLoad: false, empty: false, delay: 0 };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      p = url.pathname;
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    const body = request.postDataJSON();
    calls.push({ path: p, method: request.method(), body });
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    const failure = () =>
      json(
        {
          error: {
            code: "REQUEST_FAILED",
            message: "Synthetic request unavailable",
          },
        },
        500,
      );
    if (p === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-only",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Preview",
          hasPlatformAccess: true,
          status: "ACTIVE",
        },
      });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store: null,
        permissions: null,
        impersonation: null,
        hasMultipleStores: false,
      });
    if (p === "/api/v1/admin/access/me")
      return json({ isSuperadmin: !readonly, permissions: ["STORES_VIEW"] });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p === "/api/v1/admin/pricing/plans")
      return json({
        data: [
          plan,
          { ...plan, id: "starter", name: "Starter", monthlyPriceCents: 0 },
        ],
      });
    if (p === "/api/v1/admin/users")
      return json({
        data: [],
        pagination: { page: 1, pageSize: 25, total: 0, totalPages: 1 },
      });
    if (p === "/api/v1/admin/stores/north/effective-permissions")
      return json({
        storeId: "north",
        permissions: readonly ? [] : ["stores.update"],
        resourcePermissions: readonly
          ? ["stores.view"]
          : ["stores.view", "kiosks.view", "kiosks.configure", "kiosks.pair"],
        platformBypass: !readonly,
        featureKeys: [],
        membershipId: null,
      });
    if (p === "/api/v1/admin/stores/north/virtual-try-on-settings")
      return json({
        enabledTryOnCapabilities: ["GARMENT_TRY_ON"],
        garmentTryOnEnabled: true,
        jewelleryTryOnEnabled: false,
        platformGarmentPreviewEnabled: true,
        storeHasGarmentPreviewPermission: true,
        storeGarmentPreviewEnabled: false,
        effectiveGarmentPreviewEnabled: false,
      });
    if (p === "/api/v1/admin/stores/north/credits/diagnostics")
      return json({
        availableCredits: 72,
        totals: { consumedCredits: 28 },
        byChannel: [],
        topProducts: [],
        recentLedgerEntries: [],
      });
    if (p === "/api/v1/admin/usage/summary")
      return json({
        range: { preset: "30d", from: "2026-11-01T00:00:00Z", to: stamp },
        scope: { mode: "STORE", storeId: "north" },
        products: [],
        categories: [],
      });
    if (p === "/api/v1/admin/stores/north") {
      if (request.method() === "PATCH") {
        if (state.failSave) return failure();
        return json({ ...store, ...body });
      }
      if (state.delay)
        await new Promise((resolve) => setTimeout(resolve, state.delay));
      if (state.failLoad) return failure();
      return json({ ...store, kiosks: { data: state.empty ? [] : [kiosk] } });
    }
    if (p === "/api/v1/admin/stores/north/kiosks/display/configuration")
      return json(configuration);
    if (p === "/api/v1/admin/stores/north/kiosks/pair") return json(kiosk);
    if (p === "/api/v1/admin/stores/onboard") return json(store);
    unknown.push(`${request.method()} ${p}`);
    return failure();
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
    `${name}: horizontal page overflow`,
  );
}
async function dialogFits(page, size, width) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("data-dialog-size", size);
  const box = await dialog.boundingBox();
  assert(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= width + 1 &&
      box.y + box.height <= 901,
  );
  assert(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    "dialog horizontal overflow",
  );
  const footer = await dialog
    .locator('[data-slot="dialog-footer"]')
    .boundingBox();
  assert(footer.y + footer.height <= 901, "actions outside viewport");
  assert.equal(
    await dialog
      .locator('[data-slot="dialog-panel"]')
      .evaluate((el) => getComputedStyle(el).overflowY),
    "auto",
  );
}
async function scan(page, name) {
  assert(
    (await page.locator("[data-selfx-admin-ui]").count()) > 0,
    `${name}: missing admin scope at ${page.url()}`,
  );
  const report = await new AxeBuilder({ page })
    .include("[data-selfx-admin-ui]")
    .analyze();
  const retained = [];
  for (const violation of report.violations)
    for (const node of violation.nodes) {
      const palette =
        violation.id === "color-contrast" &&
        (await page.locator(node.target[0]).evaluate((el) => {
          const s = getComputedStyle(el);
          return (
            el.matches('[data-slot="button"][data-variant="default"]') &&
            s.backgroundColor === "rgb(255, 113, 25)" &&
            s.color === "rgb(255, 255, 255)"
          );
        }));
      assert(
        palette,
        `${name}: ${violation.id}: ${JSON.stringify(node.target)}`,
      );
      retained.push("retained orange/white button contrast");
    }
  results.push({ name, accessibilityExceptions: retained });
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
    const f = await fixture(browser, width, theme),
      { page } = f;
    await page.goto(`${base}/app/stores/north`);
    await expect(
      page.getByRole("heading", { name: "North Studio", exact: true }),
    ).toBeVisible();
    await settled(page);
    assert.deepEqual(f.errors, []);
    await fits(page, `details-${width}-${theme}`);
    if (width === 1440) await scan(page, `details-${theme}`);
    await page.getByRole("button", { name: "Edit Store", exact: true }).click();
    await expect(
      page.getByLabel("Store Name *", { exact: true }),
    ).toBeVisible();
    await dialogFits(page, "standard", width);
    if (width === 1440) await scan(page, `edit-${theme}`);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await page.getByRole("button", { name: "Pair Kiosk", exact: true }).click();
    await dialogFits(page, "compact", width);
    if (width === 1440) await scan(page, `pair-${theme}`);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await page.getByRole("button", { name: "Manage", exact: true }).click();
    await expect(page.getByLabel("CTA Label")).toHaveValue("Start Try-On");
    await dialogFits(page, "wide", width);
    if (width === 1440) await scan(page, `configuration-${theme}`);
    await page.keyboard.press("Escape");
    await page.goto(`${base}/app/stores/create`);
    await expect(page.getByLabel("Store name", { exact: true })).toBeVisible();
    await settled(page);
    await fits(page, `create-${width}-${theme}`);
    if (width === 1440) await scan(page, `create-${theme}`);
    assert.deepEqual(f.unknown, []);
    assert.deepEqual(f.errors, []);
    results.push({ name: `responsive-${width}-${theme}`, result: "passed" });
    await f.context.close();
  }
  const f = await fixture(browser, 1440, "light"),
    { page } = f;
  f.state.delay = 700;
  await page.goto(`${base}/app/stores/north`);
  await expect(
    page.getByRole("status").filter({ hasText: "Loading Store details" }),
  ).toBeVisible();
  assert.equal(
    await page.getByText("Try-On Credits", { exact: true }).count(),
    0,
  );
  await expect(
    page.getByRole("heading", { name: "North Studio", exact: true }),
  ).toBeVisible();
  f.state.failSave = true;
  await page.getByRole("button", { name: "Edit Store", exact: true }).click();
  await page.getByLabel("Store Name *", { exact: true }).fill("Updated Studio");
  await page.getByRole("button", { name: "Save Store", exact: true }).click();
  await expect(
    page.getByText("Synthetic request unavailable", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Store Name *", { exact: true })).toHaveValue(
    "Updated Studio",
  );
  assert.deepEqual(f.calls.find((c) => c.method === "PATCH").body, {
    name: "Updated Studio",
    contactEmail: "north@example.test",
    timezone: "Asia/Kolkata",
  });
  await page.keyboard.press("Escape");
  await page.goto(`${base}/app/stores/create`);
  for (const [label, value] of [
    ["Store name", "North Studio"],
    ["Owner full name", "Sample Owner"],
    ["Login email", "OWNER@example.test"],
    ["Password", "SyntheticOnly123!"],
    ["Confirm password", "SyntheticOnly123!"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole("button", { name: "Create Store", exact: true }).click();
  await expect(page).toHaveURL(`${base}/app/stores/north`);
  assert.deepEqual(f.calls.find((c) => c.path.endsWith("/onboard")).body, {
    name: "North Studio",
    pricingPlanId: "growth",
    ownerName: "Sample Owner",
    ownerEmail: "owner@example.test",
    ownerPassword: "SyntheticOnly123!",
  });
  f.state.failLoad = true;
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Store details unavailable" }),
  ).toBeVisible();
  assert.equal(
    await page.getByText("Try-On Credits", { exact: true }).count(),
    0,
  );
  f.state.failLoad = false;
  f.state.empty = true;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText(/No kiosks/)).toBeVisible();
  assert.deepEqual(f.unknown, []);
  assert.deepEqual(f.errors, []);
  results.push({
    name: "loading-retry-empty-edit-recovery-create-payload",
    result: "passed",
  });
  await f.context.close();
  const viewer = await fixture(browser, 1440, "light", true);
  await viewer.page.goto(`${base}/app/stores/north`);
  await expect(
    viewer.page.getByRole("heading", { name: "North Studio", exact: true }),
  ).toBeVisible();
  for (const name of ["Edit Store", "Pair Kiosk", "Manage"])
    assert.equal(
      await viewer.page.getByRole("button", { name, exact: true }).count(),
      0,
    );
  assert.deepEqual(viewer.unknown, []);
  assert.deepEqual(viewer.errors, []);
  await viewer.context.close();
  results.push({ name: "read-only-actions-hidden", result: "passed" });
  await fs.writeFile(
    new URL(
      "../../../docs/admin-ui-poc/store-details-results.json",
      import.meta.url,
    ),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
