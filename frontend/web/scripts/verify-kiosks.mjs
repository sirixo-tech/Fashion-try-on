/* global document, getComputedStyle, innerWidth */
// Synthetic local admin checks. No screenshots, real device claims or storage writes.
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
const initialDevice = {
  id: "device-a",
  displayName: "Front Display",
  status: "ACTIVE",
  assignment: {
    scope: "ORGANIZATION",
    organizationId: "store-a",
    organizationName: "North Studio",
    storeId: null,
    storeName: null,
  },
  platform: "android",
  appVersion: "1.0",
  installationId: "installation-a",
  pairedAt: stamp,
  lastSeenAt: stamp,
  inactiveAt: null,
  revokedAt: null,
  deletedAt: null,
  createdAt: stamp,
  updatedAt: stamp,
  latestConfigurationVersion: 3,
};
const initialConfiguration = {
  version: 3,
  display: {
    idleMode: "STATIC",
    slideDurationSeconds: 6,
    title: "SelfX",
    subtitle: null,
    ctaLabel: "Start",
    assets: [
      {
        id: "bundled",
        type: "BUNDLED_IMAGE",
        label: "Default",
        url: null,
        bundledAssetKey: "selfx-default-kiosk-video",
        assetRef: null,
        contentType: null,
        sizeBytes: null,
        durationSeconds: null,
        sortOrder: 0,
      },
    ],
  },
  capture: {
    countdownSeconds: 5,
    soundEnabled: true,
    soundProfile: "SOFT",
    guidanceAudioEnabled: false,
  },
  experience: {
    enabledTryOnCapabilities: ["GARMENT_TRY_ON"],
    enabledGarmentIntents: ["TOP"],
    multiGarmentSelectionEnabled: true,
    maxTryOnPicks: 5,
    sessionIdleTimeoutSeconds: 120,
    garmentPreviewEnabled: false,
  },
  assetUpload: {
    supported: true,
    maxImageBytes: 12000000,
    maxVideoBytes: 80000000,
    maxVideoDurationSeconds: 60,
    supportedContentTypes: ["image/png", "video/mp4"],
  },
  captureUpload: {
    maxImageBytes: 12000000,
    supportedContentTypes: ["image/png"],
  },
  updatedAt: stamp,
};
const results = [];
async function fixture(browser, width, theme, profile = "manager") {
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
  const state = {
    delay: false,
    failPair: false,
    failAction: false,
    failSave: false,
    failLoad: false,
    uploadCount: 0,
    devices: [structuredClone(initialDevice)],
    configuration: structuredClone(initialConfiguration),
  };
  const permissions =
    profile === "viewer"
      ? ["kiosks.view"]
      : profile === "configure"
        ? ["kiosks.view", "kiosks.configure"]
        : [
            "kiosks.view",
            "kiosks.pair",
            "kiosks.configure",
            "kiosks.update",
            "kiosks.revoke",
          ];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      p = url.pathname,
      method = req.method();
    if (p === "/__fixture-upload") {
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, 800));
      state.uploadCount++;
      return route.fulfill({ status: 200, body: "" });
    }
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    const body = req.postDataJSON();
    calls.push({ path: p, method, body });
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    const failure = (message) =>
      json({ error: { code: "SYNTHETIC_FAILURE", message } }, 409);
    if (p === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-only",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Preview",
          hasPlatformAccess: profile === "platform",
          status: "ACTIVE",
        },
      });
    if (p === "/api/v1/admin/access/me")
      return json({ isSuperadmin: profile === "platform", permissions: [] });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store:
          profile === "platform" || profile === "no-store"
            ? null
            : {
                id: "store-a",
                name: "North Studio",
                slug: "north",
                status: "ACTIVE",
              },
        permissions: {
          storeId: "store-a",
          permissions,
          resourcePermissions: permissions,
          platformBypass: false,
          membershipId: "member",
          featureKeys: ["KIOSK_MANAGEMENT"],
          storeLocationLimit: 2,
        },
        hasMultipleStores: false,
        impersonation: null,
      });
    const prefix = "/api/v1/admin/stores/store-a/kiosks";
    if (p === prefix && method === "GET")
      return state.failLoad
        ? failure("Kiosks are unavailable.")
        : json({ data: state.devices });
    if (p === `${prefix}/pair` || p === `${prefix}/device-a/pair`) {
      assert.equal(method, "POST");
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, 800));
      if (state.failPair) return failure("Pairing code expired. Try again.");
      if (p === `${prefix}/pair`) {
        const device = {
          ...initialDevice,
          id: "new-device",
          displayName: body.displayName,
        };
        state.devices.push(device);
        return json({ device });
      }
      state.devices[0].status = "ACTIVE";
      return json(state.devices[0]);
    }
    if (p === `${prefix}/device-a/configuration/assets/upload-intent`) {
      assert.equal(method, "POST");
      return json({
        assetRef: "fixture-owned-asset",
        type: "UPLOADED_IMAGE",
        label: body.fileName,
        uploadUrl: `${base}/__fixture-upload`,
        method: "PUT",
        headers: {},
        expiresAt: "2099-01-01T00:00:00Z",
        ...state.configuration.assetUpload,
      });
    }
    if (p === `${prefix}/device-a/configuration`) {
      if (method === "GET") return json(state.configuration);
      assert.equal(method, "PUT");
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, 800));
      if (state.failSave) return failure("Retry the configuration save.");
      state.configuration = {
        ...state.configuration,
        ...body,
        version: state.configuration.version + 1,
        display: {
          ...body.display,
          assets: body.display.assets.map((a, i) => ({
            ...a,
            id: `asset-${i}`,
            sortOrder: i,
          })),
        },
        experience: { ...state.configuration.experience, ...body.experience },
      };
      return json(state.configuration);
    }
    if (p === `${prefix}/device-a` && method === "GET")
      return json(state.devices[0]);
    if (p === `${prefix}/device-a` && method === "PATCH") {
      Object.assign(state.devices[0], body);
      return json(state.devices[0]);
    }
    if (
      p.startsWith(`${prefix}/device-a`) &&
      (method === "POST" || method === "DELETE")
    ) {
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, 800));
      if (state.failAction) return failure("Try the kiosk action again.");
      const action = p.split("/").at(-1);
      if (method === "DELETE") {
        const removed = state.devices.shift();
        return json(removed);
      }
      state.devices[0].status =
        action === "revoke"
          ? "REVOKED"
          : action === "deactivate"
            ? "INACTIVE"
            : "ACTIVE";
      return json(state.devices[0]);
    }
    unknown.push(`${method} ${p}`);
    return json({}, 500);
  });
  return { context, page, calls, unknown, errors, state };
}
async function settled(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}
async function list(page) {
  await page.goto(`${base}/app/kiosks`);
  await expect(page.getByText("Front Display", { exact: true })).toBeVisible();
  await settled(page);
}
async function editor(page) {
  await page.goto(`${base}/app/kiosks/device-a/edit`);
  await expect(page.getByLabel("Kiosk Name", { exact: true })).toHaveValue(
    "Front Display",
  );
  await settled(page);
}
async function fits(page, name) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    `${name}: page overflow`,
  );
}
async function dialog(page, width) {
  const d = page.getByRole("dialog");
  await expect(d).toHaveAttribute("data-dialog-size", "compact");
  const b = await d.boundingBox();
  assert(
    b.x >= -1 &&
      b.y >= -1 &&
      b.x + b.width <= width + 1 &&
      b.y + b.height <= 901,
  );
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
          const s = getComputedStyle(el);
          return (
            el.matches('[data-slot="button"][data-variant="default"]') &&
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
  assert(
    f.calls
      .filter((c) => c.path.includes("/kiosks"))
      .every((c) => c.path.startsWith("/api/v1/admin/stores/store-a/kiosks")),
  );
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
    await list(page);
    await fits(page, "kiosk list");
    if (width === 1440) await scan(page, `kiosk-list-${theme}`);
    await page
      .getByRole("button", { name: "Pair New Kiosk", exact: true })
      .click();
    await dialog(page, width);
    if (width === 1440) await scan(page, `kiosk-pair-${theme}`);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Unpair", exact: true }).click();
    await dialog(page, width);
    await page.keyboard.press("Escape");
    await editor(page);
    await fits(page, "kiosk editor");
    if (width === 1440) await scan(page, `kiosk-editor-${theme}`);
    const save = page.getByRole("button", {
      name: "Save Changes",
      exact: true,
    });
    await save.scrollIntoViewIfNeeded();
    const b = await save.boundingBox();
    assert(b.y >= 0 && b.y + b.height <= 901, "save actions not visible");
    clean(f);
    await f.context.close();
    results.push({ name: `responsive-${width}-${theme}`, result: "passed" });
    console.log(`passed ${width} ${theme}`);
  }
  const f = await fixture(browser, 1440, "light"),
    { page } = f;
  await list(page);
  f.state.delay = true;
  f.state.failPair = true;
  await page
    .getByRole("button", { name: "Pair New Kiosk", exact: true })
    .click();
  await page.getByLabel("Pairing Code", { exact: true }).fill("004281");
  await page.getByLabel("Kiosk name", { exact: true }).fill("New screen");
  await page.getByRole("button", { name: "Pair Kiosk", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Close", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "Pairing code expired" }),
  ).toBeVisible();
  f.state.failPair = false;
  await page.getByRole("button", { name: "Pair Kiosk", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("New screen", { exact: true })).toBeVisible();
  assert.deepEqual(f.calls.find((c) => c.path.endsWith("/kiosks/pair")).body, {
    pairingCode: "004281",
    displayName: "New screen",
  });
  const row = page.getByRole("row").filter({ hasText: "Front Display" });
  f.state.failAction = true;
  await row.getByRole("button", { name: "Unpair", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpair", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Close", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "Try the kiosk action again.",
  );
  f.state.failAction = false;
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpair", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row.getByRole("button", { name: "Pair again", exact: true }).click();
  await expect(page.getByLabel("Kiosk name", { exact: true })).toHaveCount(0);
  await page.getByLabel("Pairing Code", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Pair Kiosk", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.deepEqual(
    f.calls.find((c) => c.path.endsWith("/device-a/pair")).body,
    { pairingCode: "123456" },
  );
  await row.getByRole("button", { name: "Deactivate", exact: true }).click();
  await expect(
    row.getByRole("button", { name: "Activate", exact: true }),
  ).toBeVisible();
  await row.getByRole("button", { name: "Activate", exact: true }).click();
  await expect(
    row.getByRole("button", { name: "Deactivate", exact: true }),
  ).toBeVisible();
  await editor(page);
  await page.getByLabel("Title", { exact: true }).fill("Retained draft");
  f.state.failSave = true;
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toBeDisabled();
  await expect(
    page.getByRole("combobox", { name: "Countdown", exact: true }),
  ).toBeDisabled();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Retry the configuration save." }),
  ).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Retained draft",
  );
  f.state.failSave = false;
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByText("Kiosk configuration saved successfully.", { exact: true }),
  ).toBeVisible();
  const saved = f.calls.filter((c) => c.method === "PUT").at(-1).body;
  assert.equal(saved.display.title, "Retained draft");
  assert.deepEqual(saved.capture, initialConfiguration.capture);
  assert.deepEqual(saved.experience, {
    enabledGarmentIntents: ["TOP"],
    multiGarmentSelectionEnabled: true,
    maxTryOnPicks: 5,
    sessionIdleTimeoutSeconds: 120,
  });
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=",
    "base64",
  );
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: png });
  await expect(
    page.getByRole("button", { name: "Uploading…", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Title", { exact: true })).toBeDisabled();
  await expect(page.getByText("fixture.png", { exact: true })).toBeVisible();
  assert.equal(f.state.uploadCount, 1);
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByText("Kiosk configuration saved successfully.", { exact: true }),
  ).toBeVisible();
  assert.equal(
    f.calls.filter((c) => c.method === "PUT").at(-1).body.display.assets[0]
      .assetRef,
    "fixture-owned-asset",
  );
  await list(page);
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(page.getByText("Front Display", { exact: true })).toHaveCount(0);
  assert(
    f.calls.some(
      (c) => c.path.endsWith("/kiosks/device-a") && c.method === "DELETE",
    ),
  );
  clean(f);
  await f.context.close();
  results.push({
    name: "pair-retry-pending-unpair-repair-state-config-upload-remove-contracts",
    result: "passed",
  });
  for (const profile of ["viewer", "configure", "platform", "no-store"]) {
    const f = await fixture(browser, 1440, "light", profile),
      { page } = f;
    if (profile === "viewer") {
      await list(page);
      await expect(
        page.getByRole("button", { name: "Pair New Kiosk", exact: true }),
      ).toBeDisabled();
      await expect(
        page.getByRole("link", { name: "Configure", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Remove", exact: true }),
      ).toHaveCount(0);
    } else if (profile === "configure") {
      await editor(page);
      await expect(
        page.getByLabel("Kiosk Name", { exact: true }),
      ).toBeDisabled();
      await expect(page.getByLabel("Title", { exact: true })).toBeEnabled();
    } else {
      await page.goto(`${base}/app/kiosks`);
      await expect(
        page.getByRole("heading", {
          name: "Store access required",
          exact: true,
        }),
      ).toBeVisible();
      assert(!f.calls.some((c) => c.path.includes("/kiosks")));
    }
    clean(f);
    await f.context.close();
    results.push({ name: `access-${profile}`, result: "passed" });
  }
  const unavailable = await fixture(browser, 1440, "light");
  unavailable.state.failLoad = true;
  await unavailable.page.goto(`${base}/app/kiosks`);
  await expect(
    unavailable.page.getByRole("heading", {
      name: "Kiosks unavailable",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    unavailable.page.getByText("No kiosks paired yet.", { exact: true }),
  ).toHaveCount(0);
  unavailable.state.failLoad = false;
  await unavailable.page
    .getByRole("button", { name: "Refresh", exact: true })
    .click();
  await expect(
    unavailable.page.getByText("Front Display", { exact: true }),
  ).toBeVisible();
  clean(unavailable);
  await unavailable.context.close();
  results.push({ name: "load-failure-refresh-recovery", result: "passed" });
  await fs.writeFile(
    new URL("../../../docs/admin-ui-poc/kiosks-results.json", import.meta.url),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
