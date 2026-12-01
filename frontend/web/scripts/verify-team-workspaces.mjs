/* global document, getComputedStyle, innerWidth */
// Local-only synthetic API verification. No screenshots or live mutations.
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
const role = {
  id: "staff",
  name: "Store Staff",
  description: "Daily operations",
  systemCode: "staff",
  isActive: true,
  permissionsCount: 2,
};
const adminRole = {
  ...role,
  id: "admin",
  name: "Store Admin",
  systemCode: "store-admin",
};
const members = [
  {
    membershipId: "jane",
    userId: "jane",
    displayName: "Jane Operator",
    email: "jane@example.test",
    status: "ACTIVE",
    joinedAt: stamp,
    roles: [role],
  },
  {
    membershipId: "chris",
    userId: "chris",
    displayName: "Chris Supervisor",
    email: "chris@example.test",
    status: "SUSPENDED",
    joinedAt: stamp,
    roles: [adminRole],
  },
  {
    membershipId: "deleted",
    userId: "deleted",
    displayName: "Former Operator",
    email: "former@example.test",
    status: "REVOKED",
    joinedAt: stamp,
    deletedAt: stamp,
    roles: [role],
  },
];
const platformRole = { ...role, id: "support", name: "Platform Staff" };
const store = {
  id: "north",
  name: "North Studio",
  status: "ACTIVE",
  slug: "north-studio",
  contactEmail: "north@example.test",
  contactPhone: null,
  city: "Bengaluru",
  country: "India",
  timezone: "Asia/Kolkata",
  totalKiosks: 2,
  activeKiosks: 1,
  subscription: {
    subscription: { pricingPlan: { name: "Growth", storeLocationLimit: 2 } },
  },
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
  const state = {
    failSave: false,
    failLocation: false,
    delaySave: false,
    empty: false,
  };
  const permissions = {
    storeId: "north",
    permissions:
      profile === "readonly"
        ? ["stores.view", "users.view"]
        : [
            "stores.view",
            "stores.update",
            "users.view",
            "users.invite",
            "users.update",
            "users.deactivate",
            "roles.view",
            "roles.assign",
          ],
    resourcePermissions: [],
    featureKeys: [],
    platformBypass: profile === "platform",
    storeLocationLimit: profile === "locked" ? 0 : 2,
    membershipId: "viewer",
  };
  const currentStore = {
    ...store,
    subscription: {
      subscription: {
        pricingPlan: {
          name: "Growth",
          storeLocationLimit: permissions.storeLocationLimit,
        },
      },
    },
  };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      p = url.pathname;
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    calls.push({
      path: p,
      method: request.method(),
      body: request.postDataJSON(),
      query: Object.fromEntries(url.searchParams),
    });
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    const fail = () =>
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
          hasPlatformAccess: profile === "platform",
          status: "ACTIVE",
        },
      });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store: currentStore,
        permissions,
        impersonation: null,
        hasMultipleStores: false,
      });
    if (p === "/api/v1/admin/access/me")
      return json({ isSuperadmin: profile === "platform", permissions: [] });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p === "/api/v1/admin/stores")
      return json({
        data: [
          currentStore,
          { ...currentStore, id: "south", name: "South Studio" },
        ],
        pagination: { total: 2 },
      });
    if (/\/admin\/stores\/(north|south)\/effective-permissions$/.test(p))
      return json({ ...permissions, storeId: p.split("/")[5] });
    if (p === "/api/v1/admin/stores/north")
      return state.failLocation ? fail() : json(currentStore);
    if (p === "/api/v1/admin/stores/south")
      return json({
        ...currentStore,
        id: "south",
        name: "South Studio",
        contactEmail: "south@example.test",
      });
    if (/\/admin\/stores\/(north|south)\/roles$/.test(p))
      return json({ data: [role, adminRole] });
    if (/\/admin\/stores\/(north|south)\/users$/.test(p)) {
      if (request.method() === "POST") {
        if (state.delaySave)
          await new Promise((resolve) => setTimeout(resolve, 900));
        return state.failSave ? fail() : json(members[0]);
      }
      const deleted = url.searchParams.get("deleted");
      return json({
        data: state.empty
          ? []
          : members.filter(
              (u) =>
                deleted === "all" ||
                (deleted === "only" ? !!u.deletedAt : !u.deletedAt),
            ),
      });
    }
    if (/\/admin\/stores\/north\/users\/jane\/roles$/.test(p))
      return json(members[0]);
    if (/\/admin\/stores\/north\/users\/jane\/status$/.test(p))
      return json({ ...members[0], status: request.postDataJSON().status });
    if (p === "/api/v1/admin/access/roles")
      return json({ data: [platformRole] });
    if (p === "/api/v1/admin/access/users")
      return request.method() === "POST"
        ? json({})
        : json({
            data: [
              {
                id: "protected",
                displayName: "Protected Account",
                email: "protected@example.test",
                status: "ACTIVE",
                isProtectedSuperadmin: true,
                platformRoles: [],
              },
              {
                id: "support",
                displayName: "Support User",
                email: "support@example.test",
                status: "ACTIVE",
                isProtectedSuperadmin: false,
                platformRoles: [platformRole],
              },
            ],
          });
    if (p === "/api/v1/admin/access/users/support/roles") return json({});
    unknown.push(`${request.method()} ${p}`);
    return fail();
  });
  return { context, page, calls, unknown, errors, state };
}
async function settled(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}
async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function fits(page, name) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    `${name}: horizontal overflow`,
  );
}
async function dialogFits(page, width) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("data-dialog-size", "standard");
  const box = await dialog.boundingBox(),
    footer = await dialog.locator('[data-slot="dialog-footer"]').boundingBox();
  assert(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= width + 1 &&
      box.y + box.height <= 901,
  );
  assert(footer.y + footer.height <= 901);
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  assert.equal(
    await dialog
      .locator('[data-slot="dialog-panel"]')
      .evaluate((el) => getComputedStyle(el).overflowY),
    "auto",
  );
}
async function scan(page, name) {
  const report = await new AxeBuilder({ page })
      .include("[data-selfx-admin-ui]")
      .analyze(),
    retained = [];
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
function clean(f) {
  assert.deepEqual(f.unknown, []);
  assert.deepEqual(f.errors, []);
}
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  if (!process.argv.includes("--access-only")) {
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
      await page.goto(`${base}/app/staff`);
      await expect(
        page.getByText("Jane Operator", { exact: true }),
      ).toBeVisible();
      await settled(page);
      await fits(page, "staff");
      await page.getByLabel("Search staff", { exact: true }).fill("chris");
      await expect(
        page.getByText("Jane Operator", { exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText("Chris Supervisor", { exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      await page.getByRole("button", { name: /^Filters/ }).click();
      await choose(page, "Staff status", "Suspended");
      await expect(
        page.getByText("Jane Operator", { exact: true }),
      ).toHaveCount(0);
      if (width === 1440) await scan(page, `staff-filters-${theme}`);
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      await page
        .getByRole("button", { name: "Add Store Staff", exact: true })
        .click();
      await expect(
        page.getByRole("dialog").getByLabel("Email", { exact: true }),
      ).toBeVisible();
      await dialogFits(page, width);
      if (width === 1440) await scan(page, `staff-dialog-${theme}`);
      await page.keyboard.press("Escape");
      await page.goto(`${base}/app/locations`);
      await expect(
        page.getByText("Default location", { exact: true }),
      ).toBeVisible();
      await settled(page);
      await fits(page, "locations");
      assert.equal(
        await page
          .getByRole("link", { name: "Edit", exact: true })
          .getAttribute("href"),
        "/app/stores/north",
      );
      assert.equal(
        await page
          .getByRole("button", { name: "Add location", exact: true })
          .count(),
        0,
      );
      if (width === 1440) await scan(page, `locations-${theme}`);
      await page.getByLabel("Search locations").fill("unmatched");
      await expect(
        page.getByText("No locations match your search."),
      ).toBeVisible();
      clean(f);
      await f.context.close();
      results.push({ name: `responsive-${width}-${theme}`, result: "passed" });
    }
    const f = await fixture(browser, 1440, "light"),
      { page } = f;
    await page.goto(`${base}/app/staff`);
    await expect(
      page.getByText("Jane Operator", { exact: true }),
    ).toBeVisible();
    await settled(page);
    await page.getByRole("button", { name: /^Filters/ }).click();
    await choose(page, "Store deleted users filter", "Deleted users");
    await expect(
      page.getByText("Former Operator (Deleted user)"),
    ).toBeVisible();
    await expect(
      page.getByRole("table").getByRole("button", { name: "Roles" }),
    ).toBeDisabled();
    assert(
      f.calls.some(
        (c) =>
          c.query.deleted === "only" &&
          c.path === "/api/v1/admin/stores/north/users",
      ),
    );
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(
      page.getByText("Jane Operator", { exact: true }),
    ).toBeVisible();
    f.state.failSave = true;
    await page
      .getByRole("button", { name: "Add Store Staff", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email", { exact: true }).fill("new@example.test");
    await dialog
      .getByRole("checkbox", { name: "Store Staff", exact: true })
      .check();
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      "Synthetic request unavailable",
    );
    await expect(dialog.getByLabel("Email", { exact: true })).toHaveValue(
      "new@example.test",
    );
    f.state.failSave = false;
    f.state.delaySave = true;
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      dialog.getByRole("button", { name: "Saving…" }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "Close", exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCount(0);
    const addCalls = f.calls.filter(
      (c) =>
        c.path === "/api/v1/admin/stores/north/users" && c.method === "POST",
    );
    assert.equal(addCalls.length, 2);
    assert.deepEqual(addCalls[1].body, {
      email: "new@example.test",
      roleIds: ["staff"],
    });
    await page.goto(`${base}/app/locations`);
    await expect(
      page.getByText("Default location", { exact: true }),
    ).toBeVisible();
    f.state.failLocation = true;
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Synthetic request unavailable" }),
    ).toContainText("Synthetic request unavailable");
    f.state.failLocation = false;
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      page.getByText("Default location", { exact: true }),
    ).toBeVisible();
    clean(f);
    await f.context.close();
    results.push({
      name: "deleted-history-pending-save-recovery-payload-location-refresh",
      result: "passed",
    });
  }
  for (const profile of ["readonly", "locked", "platform"]) {
    const f = await fixture(browser, 1440, "light", profile),
      { page } = f;
    await page.goto(`${base}/app/staff`);
    await settled(page);
    if (profile === "locked") {
      await expect(
        page.getByRole("heading", {
          name: "Store access required",
          exact: true,
        }),
      ).toBeVisible();
      assert(!f.calls.some((c) => c.path.endsWith("/north/users")));
    }
    if (profile === "readonly") {
      await expect(
        page.getByRole("button", { name: "Add Store Staff", exact: true }),
      ).toBeDisabled();
      await expect(
        page
          .getByRole("table")
          .getByRole("button", { name: "Suspend", exact: true }),
      ).toBeDisabled();
    }
    if (profile === "platform") {
      await expect(
        page.getByRole("heading", {
          name: "Store access required",
          exact: true,
        }),
      ).toBeVisible();
      assert(!f.calls.some((c) => c.path === "/api/v1/admin/access/users"));
    }
    await page.goto(`${base}/app/locations`);
    await settled(page);
    if (profile === "locked")
      await expect(
        page.getByRole("heading", {
          name: "Store access required",
          exact: true,
        }),
      ).toBeVisible();
    if (profile === "platform")
      await expect(
        page.getByRole("heading", {
          name: "Store access required",
          exact: true,
        }),
      ).toBeVisible();
    clean(f);
    await f.context.close();
    results.push({ name: `access-${profile}`, result: "passed" });
  }
  if (!process.argv.includes("--access-only"))
    await fs.writeFile(
      new URL(
        "../../../docs/admin-ui-poc/team-workspaces-results.json",
        import.meta.url,
      ),
      JSON.stringify(results, null, 2),
    );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
