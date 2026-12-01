/* global document, getComputedStyle, innerWidth */
// Local synthetic verification only. No screenshots or live settings writes.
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
const settingsPrefix = "/api/v1/admin/platform-settings/";
const initialLogin = {
  eyebrow: "SelfX",
  headline: "Virtual Try-On",
  body: "Existing sign-in body",
  mediaType: "VIDEO",
  mediaUrl: "/fixture.mp4",
  mediaPosterUrl: "/fixture.webp",
  mediaMuted: true,
  cards: [
    { title: "Commerce", description: "Commerce description" },
    { title: "Kiosk", description: "Kiosk description" },
  ],
  bullets: ["First", "Second"],
};
const results = [];
async function fixture(browser, width, theme, profile = "platform") {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await context.addInitScript(
    (theme) => localStorage.setItem("selfx-theme", theme),
    theme,
  );
  const page = await context.newPage();
  const calls = [],
    unknown = [],
    errors = [];
  const state = {
    delayWrite: false,
    failLoad: false,
    failSave: false,
    virtual: { garmentPreviewEnabled: true, defaultCurrency: "INR" },
    media: {
      captureImageMaxMb: 10,
      captureImageMaxBytes: 10485760,
      presentationImageMaxMb: 15,
      presentationImageMaxBytes: 15728640,
      presentationVideoMaxMb: 80,
      presentationVideoMaxBytes: 83886080,
      imageHardMaxBytes: 52428800,
      videoHardMaxBytes: 157286400,
    },
    login: structuredClone(initialLogin),
  };
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      p = url.pathname,
      method = request.method();
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    const body = request.postDataJSON();
    calls.push({ path: p, method, body });
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    const platform = profile !== "store";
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
    if (p === "/api/v1/admin/access/me")
      return json({
        isSuperadmin: profile === "platform",
        permissions: profile === "authorized" ? ["PERMISSIONS_MANAGE"] : [],
      });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store: platform
          ? null
          : {
              id: "north",
              name: "North Studio",
              slug: "north",
              status: "ACTIVE",
            },
        permissions: platform
          ? null
          : {
              storeId: "north",
              permissions: ["analytics.view"],
              resourcePermissions: [],
              platformBypass: false,
              featureKeys: ["ANALYTICS"],
              membershipId: "member",
              storeLocationLimit: 2,
            },
        hasMultipleStores: false,
        impersonation: null,
      });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p.startsWith(settingsPrefix)) {
      const key = {
        "virtual-try-on": "virtual",
        "media-uploads": "media",
        "login-page": "login",
      }[p.slice(settingsPrefix.length)];
      if (!key) {
        unknown.push(`${method} ${p}`);
        return json({}, 500);
      }
      if (profile === "store")
        return json(
          {
            error: {
              code: "FORBIDDEN",
              message: "Platform permission required.",
            },
          },
          403,
        );
      if (method === "GET") {
        if (state.failLoad)
          return json(
            {
              error: {
                code: "SETTINGS_UNAVAILABLE",
                message: "Settings are temporarily unavailable.",
              },
            },
            503,
          );
        return json(state[key]);
      }
      assert.equal(method, "PUT");
      if (profile === "authorized")
        return json(
          {
            error: {
              code: "PROTECTED_SUPERADMIN",
              message:
                "Only the protected SelfX Superadmin can change Platform settings.",
            },
          },
          403,
        );
      if (state.delayWrite)
        await new Promise((resolve) => setTimeout(resolve, 900));
      if (state.failSave)
        return json(
          {
            error: {
              code: "SETTINGS_CONFLICT",
              message: "Please try saving again.",
            },
          },
          409,
        );
      Object.assign(state[key], body);
      return json(state[key]);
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
async function loaded(page) {
  await page.goto(`${base}/app/settings`);
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Virtual Try-On",
  );
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}
async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function scan(page, name) {
  const report = await new AxeBuilder({ page })
    .include("[data-selfx-admin-ui]")
    .analyze();
  const exceptions = [];
  for (const violation of report.violations)
    for (const node of violation.nodes) {
      const retainedPalette =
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
        retainedPalette,
        `${name}: ${violation.id}: ${JSON.stringify(node.target)}`,
      );
      exceptions.push("retained orange/white primary action contrast");
    }
  results.push({ name, accessibilityExceptions: exceptions });
}
function clean(f) {
  assert.deepEqual(f.errors, []);
  assert.deepEqual(f.unknown, []);
}
function writes(f) {
  return f.calls.filter((c) => c.method === "PUT");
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
    await loaded(page);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `${width}-${theme} page overflow`,
    );
    await expect(
      page.getByRole("region", { name: "Virtual Try-On", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Media Upload Limits", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Login Page", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel("Feature card 1 title", { exact: true }),
    ).toHaveValue("Commerce");
    const controlWidths = {};
    for (const label of [
      "Select default currency",
      "Select live capture images limit",
      "Select presentation images limit",
      "Select presentation videos limit",
    ]) {
      const bounds = await page
        .getByRole("combobox", { name: label, exact: true })
        .boundingBox();
      assert(
        bounds.width >= 180 && bounds.width <= 220,
        `${label}: expected compact control, got ${bounds.width}px`,
      );
      controlWidths[label] = bounds.width;
    }
    const headline = await page
      .getByLabel("Headline", { exact: true })
      .boundingBox();
    const content = await page.getByRole("main").evaluate((el) => {
      const style = getComputedStyle(el);
      return (
        el.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight)
      );
    });
    const sectionWidths = {};
    for (const name of [
      "Virtual Try-On",
      "Media Upload Limits",
      "Login Page",
    ]) {
      const bounds = await page
        .getByRole("region", { name, exact: true })
        .boundingBox();
      assert(
        Math.abs(bounds.width - content) <= 2,
        `${name}: section leaves unused page width (${bounds.width}/${content})`,
      );
      sectionWidths[name] = bounds.width;
    }
    const loginForm = await page
      .getByRole("region", { name: "Login Page", exact: true })
      .locator(":scope > div")
      .last()
      .boundingBox();
    assert(
      Math.abs(loginForm.width - content) <= 2,
      "login form leaves unused page width",
    );
    if (width >= 1120) {
      const media = await page
        .getByLabel("Media URL", { exact: true })
        .boundingBox();
      const poster = await page
        .getByLabel("Video Poster URL", { exact: true })
        .boundingBox();
      assert(
        Math.abs(media.y - poster.y) <= 2 && poster.x > media.x + media.width,
        "desktop media fields should share a balanced row",
      );
    }
    const currency = page.getByRole("combobox", {
      name: "Select default currency",
      exact: true,
    });
    await currency.scrollIntoViewIfNeeded();
    await currency.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("listbox")).toBeVisible();
    const popup = await page.getByRole("listbox").boundingBox();
    assert(
      popup.x >= -1 && popup.x + popup.width <= width + 1,
      "dropdown overflows viewport",
    );
    const optionStyle = await page
      .getByRole("option", { name: "₹ INR", exact: true })
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.notEqual(
      optionStyle,
      "rgba(0, 0, 0, 0)",
      "selected dropdown option must have a state color",
    );
    await page.keyboard.press("Escape");
    assert.equal(writes(f).length, 0);
    if (width === 1440) await scan(page, `settings-${theme}`);
    clean(f);
    await f.context.close();
    results.push({
      name: `responsive-${width}-${theme}`,
      result: "passed",
      controlWidths,
      headlineWidth: headline.width,
      sectionWidths,
      loginFormWidth: loginForm.width,
    });
    console.log(`passed ${width} ${theme}`);
  }
  const f = await fixture(browser, 1440, "light"),
    { page } = f;
  await loaded(page);
  f.state.delayWrite = true;
  await page
    .getByRole("checkbox", { name: /Captured Garment Preview/ })
    .click();
  await expect(page.getByRole("status")).toContainText("Saving settings");
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("combobox", {
      name: "Select default currency",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(page.getByLabel("Headline", { exact: true })).toBeDisabled();
  await expect(
    page.getByText("Platform settings saved.", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(writes(f).at(-1).body, { garmentPreviewEnabled: false });
  await expect(
    page.getByRole("checkbox", { name: /Captured Garment Preview/ }),
  ).not.toBeChecked();
  await choose(page, "Select default currency", "$ USD");
  await expect(
    page.getByText("Default currency saved.", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(writes(f).at(-1).body, { defaultCurrency: "USD" });
  await choose(page, "Select live capture images limit", "25 MB");
  await expect(
    page.getByText("Media upload limits saved.", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(writes(f).at(-1).body, {
    captureImageMaxMb: 25,
    presentationImageMaxMb: 15,
    presentationVideoMaxMb: 80,
  });
  const beforeDraft = writes(f).length;
  await page.getByLabel("Headline", { exact: true }).fill("Updated headline");
  await page
    .getByLabel("Feature card 1 title", { exact: true })
    .fill("Updated Commerce");
  await page
    .getByLabel("Feature card 1 description", { exact: true })
    .fill("Updated description");
  await choose(page, "Select login page media type", "Image");
  await expect(
    page.getByRole("checkbox", { name: /Login Video Sound/ }),
  ).toBeDisabled();
  assert.equal(writes(f).length, beforeDraft);
  f.state.failSave = true;
  await page
    .getByRole("button", { name: "Save Login Page", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Saving…", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("combobox", {
      name: "Select live capture images limit",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("alert").filter({ hasText: "Please try saving again." }),
  ).toBeVisible();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Updated headline",
  );
  f.state.failSave = false;
  await page
    .getByRole("button", { name: "Save Login Page", exact: true })
    .click();
  await expect(
    page.getByText("Login page saved.", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(writes(f).at(-1).body, {
    ...initialLogin,
    headline: "Updated headline",
    mediaType: "IMAGE",
    cards: [
      { title: "Updated Commerce", description: "Updated description" },
      initialLogin.cards[1],
    ],
  });
  assert.equal(
    writes(f).filter((c) => c.path.endsWith("login-page")).length,
    2,
  );
  clean(f);
  await f.context.close();
  results.push({
    name: "immediate-save-payloads-pending-locks-login-draft-retry",
    result: "passed",
  });
  const unavailable = await fixture(browser, 1440, "light");
  unavailable.state.failLoad = true;
  await unavailable.page.goto(`${base}/app/settings`);
  await expect(
    unavailable.page.getByRole("heading", {
      name: "Settings unavailable",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    unavailable.page
      .getByRole("alert")
      .filter({ hasText: "Settings are temporarily unavailable." }),
  ).toBeVisible();
  unavailable.state.failLoad = false;
  await unavailable.page
    .getByRole("button", { name: "Refresh", exact: true })
    .click();
  await expect(
    unavailable.page.getByLabel("Headline", { exact: true }),
  ).toHaveValue("Virtual Try-On");
  assert.equal(writes(unavailable).length, 0);
  clean(unavailable);
  await unavailable.context.close();
  results.push({ name: "load-failure-refresh-recovery", result: "passed" });
  const denied = await fixture(browser, 1440, "light", "store");
  await denied.page.goto(`${base}/app/settings`);
  await expect(
    denied.page
      .getByRole("alert")
      .filter({ hasText: "Platform permission required." }),
  ).toBeVisible();
  await expect(
    denied.page.getByRole("heading", {
      name: "Settings unavailable",
      exact: true,
    }),
  ).toBeVisible();
  await expect(denied.page.getByLabel("Headline", { exact: true })).toHaveCount(
    0,
  );
  assert.equal(writes(denied).length, 0);
  clean(denied);
  await denied.context.close();
  results.push({
    name: "backend-denied-store-account-no-form-or-write",
    result: "passed",
  });
  const reader = await fixture(browser, 1440, "light", "authorized");
  await loaded(reader.page);
  await choose(reader.page, "Select default currency", "$ USD");
  await expect(
    reader.page.getByRole("alert").filter({
      hasText:
        "Only the protected SelfX Superadmin can change Platform settings.",
    }),
  ).toBeVisible();
  assert.equal(reader.state.virtual.defaultCurrency, "INR");
  await expect(
    reader.page.getByRole("combobox", {
      name: "Select default currency",
      exact: true,
    }),
  ).toHaveText("₹ INR");
  clean(reader);
  await reader.context.close();
  results.push({
    name: "protected-superadmin-write-rejection-feedback",
    result: "passed",
  });
  await fs.writeFile(
    new URL(
      "../../../docs/admin-ui-poc/settings-results.json",
      import.meta.url,
    ),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
