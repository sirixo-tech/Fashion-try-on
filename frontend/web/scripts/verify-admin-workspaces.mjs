/* global document, getComputedStyle, innerWidth */
// Isolated local browser checks. Every API response is a synthetic fixture.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const playwrightPath = process.env.SELFX_PLAYWRIGHT_MODULE || "playwright";
const { chromium } = require(playwrightPath);
const { expect } = require(path.join(playwrightPath, "test"));
const AxeBuilder = require(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;
const baseUrl = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3014";
assert(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname));
const timestamp = "2026-11-30T00:00:00.000Z";
const permission = (code, label, module, action) => ({
  id: code,
  code,
  label,
  module,
  action,
  description: label,
  isSystem: true,
});
const platformPermissions = [
  permission("STORES_VIEW", "View Stores", "Stores", "view"),
  permission("USERS_VIEW", "View users", "Users", "view"),
  permission(
    "PERMISSIONS_MANAGE",
    "Protected administration",
    "Administration",
    "manage",
  ),
];
const storePermissions = [
  permission("roles.assign", "Assign staff roles", "Staff access", "manage"),
  permission("kiosks.view", "View kiosks", "Kiosks", "view"),
  permission("kiosks.update", "Update kiosks", "Kiosks", "update"),
];
const role = (id, name, systemCode, permissions) => ({
  id,
  name,
  systemCode,
  permissions,
  description: `${name} access`,
  assignedUsersCount: 3,
  updatedAt: timestamp,
  createdAt: timestamp,
  isActive: true,
  isSystem: true,
});
const stores = [
  {
    id: "north",
    name: "North Studio",
    slug: "north-studio",
    status: "ACTIVE",
    contactEmail: "north@example.test",
    city: "Bengaluru",
    country: "India",
    createdAt: timestamp,
  },
  {
    id: "south",
    name: "South Studio",
    slug: "south-studio",
    status: "ARCHIVED",
    contactEmail: "south@example.test",
    city: "Chennai",
    country: "India",
    createdAt: timestamp,
  },
];
const plan = {
  id: "growth",
  name: "Growth",
  code: "growth",
  status: "ACTIVE",
  currency: "INR",
  monthlyPriceCents: 10000,
  includedCredits: 100,
  channels: ["KIOSK"],
  billingMode: "CREDIT_LIMITED",
};
const results = [];

async function fixture(browser, width, theme) {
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
  let failSave = false;
  const roles = {
    canViewPlatform: true,
    canEditPlatformAdmin: true,
    canEditPlatformStaff: true,
    assignablePlatformCodes: ["STORES_VIEW", "USERS_VIEW"],
    permissions: platformPermissions,
    roles: [
      role(
        "platform-admin",
        "Platform Admin",
        "platform-staff-admin",
        platformPermissions,
      ),
      role(
        "platform-staff",
        "Platform Staff",
        "platform-support-admin",
        platformPermissions.slice(0, 1),
      ),
    ],
    storeRoles: {
      canEdit: true,
      permissions: storePermissions,
      requiredAdminCodes: ["roles.assign"],
      staffAssignableCodes: storePermissions.map((p) => p.code),
      roles: [
        role("store-admin", "Store Admin", "store-admin", storePermissions),
        role("staff", "Store Staff", "staff", []),
      ],
    },
  };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      pathname = url.pathname;
    const headers = {
      "access-control-allow-origin": new URL(baseUrl).origin,
      "access-control-allow-credentials": "true",
    };
    const json = (body, status = 200) =>
      route.fulfill({ json: body, status, headers });
    if (!pathname.startsWith("/api/v1/")) {
      if (url.origin === new URL(baseUrl).origin) return route.continue();
      unknown.push(url.href);
      return route.abort();
    }
    calls.push({
      method: request.method(),
      pathname,
      query: Object.fromEntries(url.searchParams),
      body: request.postDataJSON(),
    });
    if (request.method() === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          ...headers,
          "access-control-allow-headers": "authorization,content-type",
          "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
        },
      });
    if (pathname === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-fixture",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Design preview",
          hasPlatformAccess: true,
          status: "ACTIVE",
        },
      });
    if (pathname === "/api/v1/organizations/current-store")
      return json({
        store: null,
        permissions: null,
        impersonation: null,
        hasMultipleStores: false,
      });
    if (pathname === "/api/v1/admin/access/me")
      return json({ isSuperadmin: true, permissions: [] });
    if (pathname === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (pathname === "/api/v1/admin/access/permissions")
      return json({ data: platformPermissions });
    if (pathname === "/api/v1/admin/roles") return json(roles);
    if (pathname === "/api/v1/admin/roles/store-roles/staff/permissions") {
      if (failSave)
        return json(
          {
            error: {
              code: "ROLE_UPDATE_CONFLICT",
              message: "This role changed. Reload before saving.",
            },
          },
          409,
        );
      roles.storeRoles.roles[1].permissions = request
        .postDataJSON()
        .permissionCodes.map((code) => ({ code }));
      return json(roles.storeRoles);
    }
    if (pathname === "/api/v1/admin/stores") {
      const data = stores.filter(
        (store) =>
          (!url.searchParams.get("search") ||
            `${store.name} ${store.slug}`
              .toLowerCase()
              .includes(url.searchParams.get("search").toLowerCase())) &&
          (!url.searchParams.get("status") ||
            url.searchParams.get("status") === "ALL" ||
            url.searchParams.get("status") === store.status),
      );
      return json({
        data,
        pagination: {
          page: Number(url.searchParams.get("page") || 1),
          pageSize: 25,
          total: data.length,
          totalPages: 1,
        },
      });
    }
    if (pathname === "/api/v1/admin/pricing/plans")
      return json({ data: [plan] });
    unknown.push(`${request.method()} ${pathname}`);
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
  return {
    context,
    page,
    calls,
    unknown,
    errors,
    failSave: () => {
      failSave = true;
    },
  };
}

async function scan(page, name) {
  const report = await new AxeBuilder({ page })
    .include("[data-selfx-admin-ui]")
    .analyze();
  const retained = [];
  for (const violation of report.violations) {
    for (const node of violation.nodes) {
      const existingPalette =
        violation.id === "color-contrast" &&
        (await page.locator(node.target[0]).evaluate((element) => {
          const style = getComputedStyle(element);
          return (
            element.matches('[data-slot="button"][data-variant="default"]') &&
            style.backgroundColor === "rgb(255, 113, 25)" &&
            style.color === "rgb(255, 255, 255)"
          );
        }));
      assert(
        existingPalette,
        `${name}: ${violation.id}: ${JSON.stringify(node)}`,
      );
      retained.push("existing orange/white button contrast");
    }
  }
  results.push({ name, accessibility: retained });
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
    for (const [routePath, heading] of [
      ["/app/roles", "Roles"],
      ["/app/permissions", "Permission Registry"],
      ["/app/stores", "Stores"],
    ]) {
      await page.goto(`${baseUrl}${routePath}`);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${routePath} overflows at ${width}`,
      );
      if (routePath.endsWith("roles")) {
        await page.getByRole("button", { name: /^Store Staff/ }).click();
        await expect(
          page.getByRole("checkbox", { name: "Manage Kiosks", exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("complementary", { name: "Role registry" }),
        ).toBeVisible();
        assert.equal(await page.locator('main [data-slot="card"]').count(), 0);
        if (width === 1440 && theme === "light") {
          await page
            .getByRole("checkbox", { name: "Manage Kiosks", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Save permissions", exact: true })
            .click();
          await expect(page.getByRole("status")).toContainText(
            "saved across all Stores",
          );
          const saved = f.calls.find((call) => call.method === "PUT");
          assert.deepEqual(saved.body, {
            permissionCodes: ["kiosks.update", "kiosks.view"],
            expectedUpdatedAt: timestamp,
          });
          f.failSave();
          await page
            .getByRole("checkbox", { name: "Manage Kiosks", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Save permissions", exact: true })
            .click();
          await expect(page.locator('[data-slot="alert"]')).toContainText(
            "Reload before saving",
          );
          await expect(
            page.getByRole("checkbox", { name: "Manage Kiosks", exact: true }),
          ).not.toBeChecked();
        }
      } else if (routePath.endsWith("permissions")) {
        await expect(
          page.getByText("View Stores", { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByLabel("Permission module filter", { exact: true }),
        ).toHaveCount(0);
        await page
          .getByRole("button", { name: "Filters", exact: true })
          .click();
        await page
          .getByLabel("Permission module filter", { exact: true })
          .click();
        await page
          .getByRole("option", { name: "Users", exact: true })
          .press("Enter");
        await expect(
          page.getByText("View Stores", { exact: true }),
        ).toHaveCount(0);
        await page.getByRole("button", { name: "Clear", exact: true }).click();
        await page
          .getByLabel("Search permissions", { exact: true })
          .fill("no-match");
        await expect(
          page.getByText(
            "No permissions match the current search and filters.",
          ),
        ).toBeVisible();
        await page.getByRole("button", { name: "Clear", exact: true }).click();
      } else {
        await expect(
          page.getByText("North Studio", { exact: true }),
        ).toBeVisible();
        await page
          .getByRole("button", {
            name: "Change plan for North Studio",
            exact: true,
          })
          .click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toHaveAttribute("data-dialog-size", "standard");
        await expect(dialog.getByLabel("Plan", { exact: true })).toBeVisible();
        const bounds = await dialog.boundingBox();
        assert(
          bounds.x >= 0 && bounds.x + bounds.width <= width,
          "Plan dialog overflows",
        );
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await page
          .getByRole("button", { name: "View as Store", exact: true })
          .click();
        await expect(dialog).toHaveAttribute("data-dialog-size", "compact");
        await expect(
          dialog.getByLabel("Store role", { exact: true }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await page.getByLabel("Search", { exact: true }).fill("no-match");
        await expect(
          page.getByText("No Stores match this search or status."),
        ).toBeVisible();
        await page.getByLabel("Search", { exact: true }).fill("");
        await expect(
          page.getByText("North Studio", { exact: true }),
        ).toBeVisible();
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${routePath} loaded content overflows at ${width}`,
      );
      if (width === 1440) await scan(page, `${heading}-${theme}`);
    }
    if (width >= 768) {
      await page
        .getByRole("button", { name: "Collapse navigation", exact: true })
        .click();
      await page
        .getByRole("button", { name: "User Management", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Collapse navigation", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Roles", exact: true }),
      ).toBeVisible();
    } else {
      await page
        .getByRole("button", { name: "Open navigation", exact: true })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Primary navigation" }),
      ).toBeVisible();
      await scan(page, `mobile-navigation-${width}-${theme}`);
    }
    const account = page.getByRole("button", {
      name: "Open account menu",
      exact: true,
    });
    await account.click();
    const menu = page.getByRole("menu", { name: "Account menu" });
    await expect(menu).toHaveAttribute("data-selfx-admin-ui", "");
    await expect(
      menu.getByRole("menuitem", { name: "Log out", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
    if (width < 768) {
      await page
        .getByRole("button", { name: "Close navigation", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    assert.deepEqual(f.unknown, []);
    assert.deepEqual(f.errors, []);
    results.push({ name: `viewport-${width}-${theme}`, result: "passed" });
    await f.context.close();
  }
  // Retained admin CSS must not change excluded unauthenticated surfaces.
  const adminCss = await fs.readFile(
    new URL("../../../packages/ui/src/styles/admin-ui.css", import.meta.url),
    "utf8",
  );
  for (const routePath of [
    "/login",
    "/kiosk",
    "/try-on/commerce",
    "/upload/invalid-admin-fixture",
  ]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: "block",
    });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith("/api/v1/"))
        return route.fulfill({
          status: 401,
          json: {
            error: {
              code: "AUTH_UNAUTHORIZED",
              message: "Synthetic unavailable session",
            },
          },
        });
      return url.origin === new URL(baseUrl).origin
        ? route.continue()
        : route.abort();
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}${routePath}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("[data-selfx-admin-ui]").count(), 0);
    const appearance = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("body, input, button")]
          .slice(0, 12)
          .map((element) => {
            const style = getComputedStyle(element);
            return {
              background: style.backgroundColor,
              color: style.color,
              font: style.fontSize,
              border: style.borderColor,
            };
          }),
      );
    const before = await appearance();
    await page.addStyleTag({ content: adminCss });
    assert.deepEqual(
      await appearance(),
      before,
      `${routePath}: admin rules leaked`,
    );
    results.push({ name: `excluded-${routePath}`, result: "passed" });
    await context.close();
  }
  const output = new URL(
    "../../../docs/admin-ui-poc/workspaces-results.json",
    import.meta.url,
  );
  await fs.writeFile(output, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
