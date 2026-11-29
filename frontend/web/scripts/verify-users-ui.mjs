/* global document, innerWidth, getComputedStyle, requestAnimationFrame */
/* Run against a local web server. All API calls use synthetic fixtures. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const loadTool = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = loadTool(
  process.env.SELFX_PLAYWRIGHT_MODULE || "playwright",
);
const { expect } = loadTool(
  path.join(process.env.SELFX_PLAYWRIGHT_MODULE || "playwright", "test"),
);
const AxeBuilder = loadTool(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;

const baseUrl = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3002";
assert(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname));
const phase = process.argv[2] || "after";
assert(["before", "after"].includes(phase));
const output = path.resolve(__dirname, "../../../docs/admin-ui-poc", phase);
async function captureScreenshot(page, options) {
  if (!process.argv.includes("--no-screenshots"))
    await page.screenshot(options);
}
async function checkModalLayout(page, size) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("data-dialog-size", size);
  const viewport = page.viewportSize();
  const bounds = await dialog.boundingBox();
  const desktopWidth = { compact: 384, standard: 512, wide: 768 }[size];
  const expectedWidth =
    viewport.width < 640 ? viewport.width - 32 : desktopWidth;
  assert(Math.abs(bounds.width - expectedWidth) < 2, `${size} dialog width`);
  assert(
    bounds.y >= 15 && bounds.y + bounds.height <= viewport.height - 15,
    `${size} dialog exceeds viewport height`,
  );
  const panel = dialog.locator('[data-slot="dialog-panel"]');
  const footer = dialog.locator('[data-slot="dialog-footer"]');
  const header = dialog.locator('[data-slot="dialog-header"]');
  const before = {
    header: await header.boundingBox(),
    footer: await footer.boundingBox(),
  };
  await panel.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  assert.deepEqual(
    await header.boundingBox(),
    before.header,
    "Header moved with body scroll",
  );
  assert.deepEqual(
    await footer.boundingBox(),
    before.footer,
    "Footer moved with body scroll",
  );
  assert(
    before.footer.y + before.footer.height <= viewport.height - 15,
    "Footer outside viewport",
  );
  const overflow = await panel.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  assert(overflow <= 1, `${size} modal body overflows horizontally`);
  await panel.evaluate((element) => {
    element.scrollTop = 0;
  });
}
async function discardEditor(page) {
  await page.keyboard.press("Escape");
  const confirmation = page.getByRole("alertdialog");
  if (await confirmation.isVisible())
    await confirmation
      .getByRole("button", { name: "Discard changes", exact: true })
      .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(confirmation).toHaveCount(0);
}
const date = "2026-10-18T00:00:00.000Z";
const store = { id: "fixture-store", name: "North Studio", status: "ACTIVE" };
const membership = {
  membershipId: "fixture-membership",
  storeId: store.id,
  storeName: store.name,
  storeStatus: "ACTIVE",
  membershipRole: "ORGANIZATION_STAFF",
  status: "ACTIVE",
  storeScopeMode: "ALL_STORES",
  updatedAt: date,
  roles: [{ id: "staff", name: "Store Staff", isActive: true }],
};
const makeUser = (id, displayName, email, extra = {}) => ({
  id,
  displayName,
  email,
  status: "ACTIVE",
  createdAt: date,
  updatedAt: date,
  version: "a".repeat(64),
  isProtectedSuperadmin: false,
  staticPlatformRoles: [],
  platformRoles: [],
  memberships: [],
  ...extra,
});
const users = [
  makeUser("protected", "Alex Morgan", "alex@example.test", {
    isProtectedSuperadmin: true,
  }),
  makeUser("staff", "Jamie Chen", "jamie@example.test", {
    memberships: [membership],
  }),
  makeUser("suspended", "Taylor Reed", "taylor@example.test", {
    status: "SUSPENDED",
    platformRoles: [
      { id: "platform-staff", name: "Platform Staff", isActive: true },
    ],
  }),
  makeUser("unlinked", "Sam Rivera", "sam@example.test", {
    status: "DISABLED",
  }),
];
const pagination = (total, page = 1, pageSize = 25) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

function contrast(first, second) {
  const luminance = (color) => {
    const rgb = /^#[0-9a-f]{6}$/i.test(color)
      ? [1, 3, 5].map((offset) =>
          Number.parseInt(color.slice(offset, offset + 2), 16),
        )
      : color
          .match(/^rgb\((\d+), (\d+), (\d+)\)$/)
          ?.slice(1)
          .map(Number);
    assert(rgb?.length === 3, `Unsupported fixture color: ${color}`);
    const channels = rgb.map((channel) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

async function createPage(
  browser,
  theme,
  width = 1440,
  reducedMotion = "reduce",
) {
  const context = await browser.newContext({
    viewport: { width, height: 1000 },
    locale: "en-GB",
    timezoneId: "UTC",
    reducedMotion,
    serviceWorkers: "block",
  });
  await context.addInitScript(
    (value) => localStorage.setItem("selfx-theme", value),
    theme,
  );
  const calls = [],
    unknown = [],
    errors = [];
  let readOnly = false,
    failSave = false,
    paginated = false;
  let historyRows = [];
  let pendingSave = null;
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      pathname = url.pathname;
    const json = (body) =>
      route.fulfill({
        json: body,
        headers: {
          "access-control-allow-origin": new URL(baseUrl).origin,
          "access-control-allow-credentials": "true",
        },
      });
    if (!pathname.startsWith("/api/v1/")) {
      if (url.origin === new URL(baseUrl).origin) return route.continue();
      unknown.push(`Blocked external request: ${url.origin}${pathname}`);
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
          "access-control-allow-origin": new URL(baseUrl).origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "authorization,content-type",
          "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
        },
      });
    if (pathname === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-visual-fixture",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Design preview",
          status: "ACTIVE",
          hasPlatformAccess: true,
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
      return json({
        isSuperadmin: !readOnly,
        permissions: readOnly ? ["USERS_VIEW"] : [],
      });
    if (pathname === "/api/v1/admin/access/roles") return json({ data: [] });
    if (pathname === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (pathname === "/api/v1/admin/users/stores")
      return json({
        data:
          url.searchParams.get("search") === "missing-store"
            ? []
            : url.searchParams.get("page") === "2"
              ? [{ ...store, id: "fixture-store-2", name: "South Studio" }]
              : [store],
        pagination: pagination(2, Number(url.searchParams.get("page") || 1), 1),
      });
    if (pathname === "/api/v1/admin/users") {
      const listing = paginated
        ? [
            ...users,
            ...Array.from({ length: 26 }, (_, index) =>
              makeUser(
                `paged-${index}`,
                `Preview user ${index + 1}`,
                `preview-${index}@example.test`,
              ),
            ),
          ]
        : users;
      const data = listing.filter(
        (user) =>
          (!url.searchParams.get("search") ||
            `${user.displayName} ${user.email}`
              .toLowerCase()
              .includes(url.searchParams.get("search").toLowerCase())) &&
          (!url.searchParams.get("status") ||
            user.status === url.searchParams.get("status")) &&
          (!url.searchParams.get("role") ||
            user.memberships.some((link) =>
              link.roles.some(
                (role) => role.id === url.searchParams.get("role"),
              ),
            )) &&
          (!url.searchParams.get("storeId") ||
            user.memberships.some(
              (link) => link.storeId === url.searchParams.get("storeId"),
            )),
      );
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("pageSize") || 25);
      return json({
        data: data.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
        pagination: pagination(data.length, pageNumber, pageSize),
      });
    }
    const user = users.find(
      (user) => pathname === `/api/v1/admin/users/${user.id}`,
    );
    if (user && request.method() === "GET") return json(user);
    if (user && request.method() === "PATCH") {
      if (pendingSave) await pendingSave;
      if (failSave)
        return route.fulfill({
          status: 409,
          json: {
            error: {
              code: "USER_EMAIL_CONFLICT",
              message: "This login email is already used by another account.",
            },
          },
        });
      return json({ ...user, ...request.postDataJSON() });
    }
    if (user && request.method() === "DELETE")
      return route.fulfill({
        status: 409,
        json: {
          error: {
            code: "STORE_FINAL_ADMIN_PROTECTED",
            message: "Assign another active Store Admin first.",
          },
        },
      });
    if (pathname === "/api/v1/admin/users/deletion-history")
      return json({
        data: historyRows.slice(
          (Number(url.searchParams.get("page")) - 1) * 25,
          Number(url.searchParams.get("page")) * 25,
        ),
        pagination: pagination(
          historyRows.length,
          Number(url.searchParams.get("page")),
        ),
      });
    if (pathname === `/api/v1/admin/stores/${store.id}/roles`)
      return json({ data: membership.roles, pagination: pagination(1) });
    unknown.push(`${request.method()} ${pathname}`);
    return route.fulfill({
      status: 500,
      json: {
        error: {
          code: "UNEXPECTED_FIXTURE_REQUEST",
          message: "Unconfigured visual fixture request",
        },
      },
    });
  });
  return {
    context,
    page,
    calls,
    unknown,
    errors,
    holdSave: () => {
      let release;
      pendingSave = new Promise((resolve) => {
        release = resolve;
      });
      return () => {
        pendingSave = null;
        release();
      };
    },
    setHistory: (rows) => {
      historyRows = rows;
    },
    setReadOnly: () => {
      readOnly = true;
    },
    setPaginated: () => {
      paginated = true;
    },
    setFailSave: (value) => {
      failSave = value;
    },
  };
}

async function checkInteractions(fixture) {
  const { page, calls } = fixture;
  await expect(
    page.getByRole("heading", { name: "Users", exact: true }),
  ).toHaveCount(1);
  await expect(page.getByLabel("Filter access", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByLabel("Deleted users filter", { exact: true }),
  ).toHaveCount(0);
  const role = page.getByLabel("Filter role", { exact: true });
  await expect(role).toHaveCount(0);
  await expect(
    page.getByLabel("Filter account status", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await role.click();
  await page
    .getByRole("option", { name: "Store Staff", exact: true })
    .press("Enter");
  const storeFilter = page.getByLabel("Filter Store", { exact: true });
  await storeFilter.click();
  const popup = page.locator(
    '[data-slot="search-select-popup"][data-selfx-admin-ui]',
  );
  await expect(popup).toBeVisible();
  await expect(
    page.getByRole("option", { name: "North Studio", exact: true }),
  ).toBeVisible();
  await popup
    .getByRole("button", { name: "Load more Stores", exact: true })
    .click();
  await expect(
    page.getByRole("option", { name: "South Studio", exact: true }),
  ).toBeVisible();
  const storeSearch = page.getByRole("combobox", {
    name: "Search Filter Store",
    exact: true,
  });
  await storeSearch.fill("missing-store");
  await expect(
    page.getByText("No Stores found.", { exact: true }),
  ).toBeVisible();
  await storeSearch.fill("");
  const northOption = page.getByRole("option", {
    name: "North Studio",
    exact: true,
  });
  await expect(northOption).toBeVisible();
  const northId = await northOption.getAttribute("id");
  for (
    let index = 0;
    index < 3 &&
    (await storeSearch.getAttribute("aria-activedescendant")) !== northId;
    index++
  )
    await storeSearch.press("ArrowDown");
  await expect(storeSearch).toHaveAttribute("aria-activedescendant", northId);
  const popupAxe = await new AxeBuilder({ page })
    .include('[data-slot="search-select-popup"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  assert.deepEqual(
    popupAxe.violations,
    [],
    "Store dropdown accessibility violations",
  );
  await captureScreenshot(page, {
    path: path.join(output, "store-filter-dropdown.png"),
    fullPage: true,
  });
  await storeSearch.press("Enter");
  await expect
    .poll(() =>
      calls.some(
        (call) =>
          call.query.role === "staff" &&
          call.query.storeId === store.id &&
          call.query.page === "1",
      ),
    )
    .toBe(true);
  await storeFilter.click();
  await storeSearch.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(storeFilter).toBeFocused();
  assert(
    !Object.hasOwn(
      calls.findLast((call) => call.pathname === "/api/v1/admin/users").query,
      "access",
    ),
  );
  const expandedAxe = await new AxeBuilder({ page })
    .include("[data-selfx-admin-ui]")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  assert.deepEqual(
    expandedAxe.violations,
    [],
    "Expanded filters accessibility violations",
  );
  await captureScreenshot(page, {
    path: path.join(output, "desktop-filters-expanded.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Filters (2)", exact: true }).click();
  await expect(role).toHaveCount(0);
  await page.getByRole("button", { name: "Filters (2)", exact: true }).click();
  await expect(role).toContainText("Store Staff");
  await expect(storeFilter).toContainText("North Studio");
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expect
    .poll(() => {
      const query = calls.findLast(
        (call) => call.pathname === "/api/v1/admin/users",
      )?.query;
      return (
        query?.deleted === "active" &&
        query?.page === "1" &&
        !query?.role &&
        !query?.storeId
      );
    })
    .toBe(true);
  await expect(role).toContainText("All roles");
  await expect(storeFilter).toContainText("All Stores");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit alex@example.test", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Delete alex@example.test", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Search users", { exact: true }).fill("Jamie");
  await expect
    .poll(() =>
      calls.some(
        (call) => call.query.search === "Jamie" && call.query.page === "1",
      ),
    )
    .toBe(true);
  await expect(page.getByText("Jamie Chen", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("table", { name: "User accounts" }).getByRole("row"),
  ).toHaveCount(2);
  assert(
    calls.some(
      (call) => call.query.search === "Jamie" && call.query.page === "1",
    ),
  );
  await page
    .getByLabel("Search users", { exact: true })
    .fill("no-match-fixture");
  await expect(page.getByText("No users match these filters.")).toBeVisible();
  await page.getByLabel("Search users", { exact: true }).fill("");
  await expect(
    page.getByRole("table", { name: "User accounts" }).getByRole("row"),
  ).toHaveCount(5);

  const status = page.getByLabel("Filter account status", { exact: true });
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await status.click();
  await expect(
    page.locator('[data-slot="select-popup"][data-selfx-admin-ui]'),
  ).toBeVisible();
  await page
    .getByRole("option", { name: "Suspended", exact: true })
    .press("Enter");
  await expect
    .poll(() => calls.some((call) => call.query.status === "SUSPENDED"))
    .toBe(true);
  await expect(page.getByText("Taylor Reed", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("table", { name: "User accounts" }).getByRole("row"),
  ).toHaveCount(2);
  assert(calls.some((call) => call.query.status === "SUSPENDED"));
  await status.click();
  await expect(status).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(status).toHaveAttribute("aria-expanded", "false");
  await expect(status).toBeFocused();
  await status.press("Space");
  await expect(status).toHaveAttribute("aria-expanded", "true");
  await page
    .getByRole("option", { name: "Suspended", exact: true })
    .press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Jamie Chen", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Rows per page", { exact: true }).click();
  await page
    .getByRole("option", { name: "50 rows", exact: true })
    .press("Enter");
  await expect
    .poll(() => calls.some((call) => call.query.pageSize === "50"))
    .toBe(true);

  const edit = page.getByRole("button", {
    name: "Edit jamie@example.test",
    exact: true,
  });
  await edit.click();
  let dialog = page.getByRole("dialog");
  await checkModalLayout(page, "standard");
  await expect(dialog).toHaveAttribute("data-selfx-admin-ui", "");
  await expect(dialog.getByLabel("New password (optional)")).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  await edit.click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Full name", { exact: true })
    .fill("Jamie Chen Updated");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  const patch = calls.findLast((call) => call.method === "PATCH");
  assert.deepEqual(patch.body, {
    version: "a".repeat(64),
    displayName: "Jamie Chen Updated",
    email: "jamie@example.test",
    status: "ACTIVE",
    memberships: [],
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Changes saved" }),
  ).toBeVisible();

  fixture.setFailSave(true);
  await edit.click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Login email", { exact: true })
    .fill("conflict@example.test");
  await dialog
    .getByLabel("New password (optional)")
    .fill("SyntheticPassword123!");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel("New password (optional)")).toHaveValue("");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const discard = page.getByRole("alertdialog");
  await expect(discard).toBeVisible();
  await expect(
    discard.getByRole("button", { name: "Keep editing", exact: true }),
  ).toBeFocused();
  const discardAxe = await new AxeBuilder({ page })
    .include('[role="alertdialog"]')
    .analyze();
  assert.deepEqual(
    discardAxe.violations,
    [],
    "Discard confirmation accessibility",
  );
  await discard
    .getByRole("button", { name: "Keep editing", exact: true })
    .click();
  await expect(dialog.getByLabel("Login email", { exact: true })).toHaveValue(
    "conflict@example.test",
  );
  await discardEditor(page);
  await page
    .getByRole("button", { name: "Delete jamie@example.test", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await checkModalLayout(page, "compact");
  await expect(
    dialog.getByRole("button", { name: "Delete user", exact: true }),
  ).toBeDisabled();
  await dialog
    .getByLabel("Type jamie@example.test to confirm")
    .fill("jamie@example.test");
  await dialog
    .getByRole("button", { name: "Delete user", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page
    .getByRole("button", { name: "Deletion history", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await checkModalLayout(page, "wide");
  await expect(
    page.getByText("No deletion history yet.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("table")).toHaveCount(0);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /^(Previous|Next)$/ }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  fixture.setHistory(
    Array.from({ length: 30 }, (_, index) => ({
      id: `history-${index}`,
      action: "USER_DELETED",
      createdAt: date,
      metadata: {
        deleted_user: {
          id: `deleted-${index}`,
          displayName: `Former user ${index + 1}`,
          email: `former-${index + 1}@example.test`,
        },
      },
    })),
  );
  await page
    .getByRole("button", { name: "Deletion history", exact: true })
    .click();
  await expect(
    page.getByRole("table", { name: "Deletion history records" }),
  ).toBeVisible();
  await checkModalLayout(page, "wide");
  const history = page.getByRole("dialog");
  const historyPanel = history.getByRole("region", {
    name: "Deletion history content",
  });
  await historyPanel.focus();
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => historyPanel.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await history.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    history.getByText("Former user 26 (Deleted user)", { exact: true }),
  ).toBeVisible();
  await history
    .locator('[data-slot="dialog-footer"]')
    .getByRole("button", { name: "Close", exact: true })
    .click();
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = [];
  try {
    for (const [name, theme, width] of [
      ["desktop-light", "light", 1440],
      ["desktop-dark", "dark", 1440],
      ["wide-desktop-light", "light", 1920],
      ["mobile-light", "light", 390],
      ["mobile-dark", "dark", 390],
      ["small-mobile-light", "light", 375],
      ["tablet-light", "light", 768],
      ["small-desktop-light", "light", 1024],
    ]) {
      const fixture = await createPage(browser, theme, width),
        { page } = fixture;
      await page.goto(`${baseUrl}/app/users`);
      await page.getByText("Jamie Chen", { exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await captureScreenshot(page, {
        path: path.join(output, `${name}.png`),
        fullPage: true,
      });
      const dimensions = await page.evaluate(() => ({
        viewport: innerWidth,
        scroll: document.documentElement.scrollWidth,
      }));
      const result = {
        name,
        dimensions,
        unknown: fixture.unknown,
        errors: fixture.errors,
      };
      results.push(result);
      if (phase === "after")
        assert(
          dimensions.scroll <= width,
          `${name}: document overflows ${dimensions.scroll}/${width}`,
        );
      if (phase === "after") {
        if (width >= 1024) {
          const searchBounds = await page
            .getByLabel("Search users", { exact: true })
            .boundingBox();
          const filtersBounds = await page
            .getByRole("button", { name: "Filters", exact: true })
            .boundingBox();
          const tableBounds = await page
            .locator(".selfx-users-directory")
            .boundingBox();
          assert(
            Math.abs(searchBounds.x - tableBounds.x) <= 1,
            "Search must align with the table's left edge",
          );
          assert(
            Math.abs(
              filtersBounds.x +
                filtersBounds.width -
                tableBounds.x -
                tableBounds.width,
            ) <= 1,
            "Search and filter toolbar must fill the content width",
          );
        }
        await page
          .getByRole("button", { name: "Filters", exact: true })
          .click();
        await expect(
          page.getByLabel("Filter role", { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByText("Loading Stores…", { exact: true }),
        ).toHaveCount(0);
        const expandedWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        await expect(
          page.getByRole("button", { name: /^(Previous|Next) Stores$/ }),
        ).toHaveCount(0);
        await expect(
          page.getByLabel("Search Filter Store", { exact: true }),
        ).toHaveCount(0);
        const roleBounds = await page
          .getByLabel("Filter role", { exact: true })
          .boundingBox();
        const storeSearchBounds = await page
          .getByLabel("Filter Store", { exact: true })
          .boundingBox();
        if (width > 768)
          assert(
            Math.abs(roleBounds.y - storeSearchBounds.y) <= 1,
            "Role and Store controls must align",
          );
        assert(
          expandedWidth <= width,
          `${name}: expanded filters overflow ${expandedWidth}/${width}`,
        );
        if (name === "mobile-light")
          await captureScreenshot(page, {
            path: path.join(output, "mobile-filters-expanded.png"),
            fullPage: true,
          });
        await page
          .getByRole("button", { name: "Filters", exact: true })
          .click();
        await expect(
          page.getByLabel("Filter role", { exact: true }),
        ).toHaveCount(0);
        const inputColors = await page
          .getByLabel("Search users", { exact: true })
          .evaluate((input) => {
            const style = getComputedStyle(input);
            return {
              border: style.borderColor,
              background: style.backgroundColor,
            };
          });
        const tokens = await page
          .locator(".selfx-admin-ui-page")
          .evaluate((root) => {
            const style = getComputedStyle(root);
            return Object.fromEntries(
              [
                "--primary",
                "--primary-foreground",
                "--muted-foreground",
                "--card",
                "--input",
              ].map((name) => [name, style.getPropertyValue(name).trim()]),
            );
          });
        result.contrast = {
          secondaryText: contrast(
            tokens["--muted-foreground"],
            tokens["--card"],
          ),
          controlBoundary: contrast(inputColors.border, inputColors.background),
        };
        assert(
          result.contrast.secondaryText >= 4.5 &&
            result.contrast.controlBoundary >= 3,
        );
        const axe = await new AxeBuilder({ page })
          .include("[data-selfx-admin-ui]")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        result.accessibility = axe.violations.map((item) => ({
          id: item.id,
          impact: item.impact,
          nodes: item.nodes.map((node) => ({
            target: node.target,
            summary: node.failureSummary,
          })),
        }));
        assert.deepEqual(
          result.accessibility,
          [],
          `${name}: accessibility violations`,
        );
      }
      if (name.startsWith("desktop")) {
        await page
          .getByRole("button", { name: "Edit jamie@example.test", exact: true })
          .click();
        await page.getByRole("dialog").waitFor();
        await expect(page.getByText("Loading Stores…")).toHaveCount(0);
        await checkModalLayout(page, "standard");
        const nameBounds = await page
          .getByLabel("Full name", { exact: true })
          .boundingBox();
        const emailBounds = await page
          .getByLabel("Login email", { exact: true })
          .boundingBox();
        assert(
          emailBounds.y > nameBounds.y + nameBounds.height,
          "Identity fields must be stacked",
        );
        assert.equal(
          emailBounds.width,
          nameBounds.width,
          "Identity fields must share the form width",
        );
        if (phase === "after") {
          // Unsaved synthetic edit makes the primary action visible for review.
          await page
            .getByRole("dialog")
            .getByLabel("Full name", { exact: true })
            .fill("Jamie Chen Preview");
          await expect(
            page.getByRole("button", { name: "Save changes", exact: true }),
          ).toBeEnabled();
          await expect
            .poll(() =>
              page
                .getByRole("button", { name: "Save changes", exact: true })
                .evaluate((button) => getComputedStyle(button).backgroundColor),
            )
            .toBe("rgb(255, 113, 25)");
        }
        await captureScreenshot(page, {
          path: path.join(output, `edit-dialog-${theme}.png`),
          fullPage: true,
        });
        if (phase === "after") {
          const save = page.getByRole("button", {
            name: "Save changes",
            exact: true,
          });
          result.primaryButton = await save.evaluate((button) => {
            const style = getComputedStyle(button);
            return { background: style.backgroundColor, text: style.color };
          });
          result.primaryButton.contrast = contrast(
            result.primaryButton.background,
            result.primaryButton.text,
          );
          const axe = await new AxeBuilder({ page })
            .include('[data-slot="dialog-content"]')
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          result.dialogAccessibility = axe.violations.map((item) => ({
            id: item.id,
            impact: item.impact,
            nodes: item.nodes.map((node) => ({
              target: node.target,
              summary: node.failureSummary,
            })),
          }));
          // Retain findings for the explicitly requested existing orange/white
          // button palette. Every other accessibility regression still fails.
          for (const violation of axe.violations) {
            assert.equal(
              violation.id,
              "color-contrast",
              `${name}: unexpected accessibility issue`,
            );
            for (const node of violation.nodes) {
              assert(
                await page.locator(node.target[0]).evaluate((element) => {
                  const style = getComputedStyle(element);
                  return (
                    element.matches(
                      '[data-slot="button"][data-variant="default"]',
                    ) &&
                    style.backgroundColor === "rgb(255, 113, 25)" &&
                    style.color === "rgb(255, 255, 255)"
                  );
                }),
                `${name}: unexpected contrast regression`,
              );
            }
          }
        }
        await discardEditor(page);
        await fs.writeFile(
          path.join(output, "results.json"),
          JSON.stringify(results, null, 2),
        );
        if (phase === "after" && name === "desktop-light") {
          await checkInteractions(fixture);
          result.interactions = "passed";
        }
      }
      if (phase === "after" && width < 1024) {
        if (width < 640) await page.setViewportSize({ width, height: 700 });
        await page
          .getByRole("button", { name: "Edit jamie@example.test", exact: true })
          .click();
        const dialog = page.getByRole("dialog");
        await checkModalLayout(page, "standard");
        await expect(
          dialog.getByRole("button", { name: "Save changes", exact: true }),
        ).toBeVisible();
        const bounds = await dialog.boundingBox();
        assert(
          bounds.x >= 0 && bounds.x + bounds.width <= width,
          "Mobile dialog exceeds viewport",
        );
        await captureScreenshot(page, {
          path: path.join(output, "edit-dialog-mobile.png"),
          fullPage: false,
        });
        result.mobileDialog = "contained with visible footer";
        await page.keyboard.press("Escape");
        if (name === "mobile-light" || name === "mobile-dark") {
          await page
            .getByRole("button", {
              name: "Delete jamie@example.test",
              exact: true,
            })
            .click();
          await checkModalLayout(page, "compact");
          await page.keyboard.press("Escape");
          await page
            .getByRole("button", { name: "Deletion history", exact: true })
            .click();
          await expect(
            page.getByText("No deletion history yet.", { exact: true }),
          ).toBeVisible();
          await checkModalLayout(page, "wide");
          await page.keyboard.press("Escape");
        }
      }
      assert.deepEqual(fixture.unknown, [], "Unconfigured network requests");
      assert.deepEqual(fixture.errors, [], "Browser errors");
      await fixture.context.close();
    }
    if (phase === "after") {
      for (const motion of ["no-preference", "reduce"]) {
        const fixture = await createPage(browser, "light", 1440, motion);
        const { page } = fixture;
        await page.goto(`${baseUrl}/app/users`);
        const edit = page.getByRole("button", {
          name: "Edit jamie@example.test",
          exact: true,
        });
        await edit.click();
        const dialog = page.getByRole("dialog");
        const motionStyles = await dialog.evaluate((element) => ({
          duration: getComputedStyle(element).transitionDuration,
          transform: getComputedStyle(element).transform,
          blur: getComputedStyle(
            document.querySelector('[data-slot="dialog-overlay"]'),
          ).backdropFilter,
        }));
        if (motion === "reduce") {
          // Existing global accessibility rules use 0.01ms rather than zero.
          assert(
            motionStyles.duration
              .split(",")
              .every((duration) => Number.parseFloat(duration) <= 0.00001),
          );
          assert.equal(motionStyles.transform, "none");
        } else assert.equal(motionStyles.duration, "0.2s, 0.2s");
        assert.equal(motionStyles.blur, "blur(3px)");
        await expect(
          dialog.getByRole("button", { name: "Platform access", exact: true }),
        ).toHaveAttribute("aria-expanded", "false");
        const memberships = dialog.getByRole("button", {
          name: "Store memberships",
          exact: true,
        });
        await memberships.click();
        await expect(
          dialog.getByText("North Studio", { exact: true }),
        ).toBeVisible();
        await memberships.click();
        await expect(memberships).toHaveAttribute("aria-expanded", "false");
        await dialog
          .getByLabel("Full name", { exact: true })
          .fill("Unsaved keyboard edit");
        await page.mouse.click(8, 8);
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await page
          .getByRole("alertdialog")
          .getByRole("button", { name: "Keep editing", exact: true })
          .click();
        await expect(page.getByRole("alertdialog")).toHaveCount(0);
        await dialog
          .getByRole("button", { name: "Close", exact: true })
          .click();
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("alertdialog")).toHaveCount(0);
        await expect(
          dialog.getByLabel("Full name", { exact: true }),
        ).toHaveValue("Unsaved keyboard edit");
        const release = fixture.holdSave();
        await dialog
          .getByRole("button", { name: "Save changes", exact: true })
          .click();
        await expect(
          dialog.getByRole("button", { name: "Saving…", exact: true }),
        ).toHaveAttribute("aria-busy", "true");
        await expect(
          dialog.getByRole("button", { name: "Close", exact: true }),
        ).toBeDisabled();
        const spinnerMotion = await dialog
          .locator(".selfx-dialog-spinner")
          .evaluate((element) => getComputedStyle(element).animationName);
        assert.equal(
          spinnerMotion,
          motion === "reduce" ? "none" : "selfx-dialog-spin",
        );
        await page.keyboard.press("Escape");
        await expect(dialog).toBeVisible();
        await expect(page.getByRole("alertdialog")).toHaveCount(0);
        await page.mouse.click(8, 8);
        await expect(dialog).toBeVisible();
        release();
        await expect(dialog).toHaveCount(0);
        await expect(edit).toBeFocused();
        await expect(
          page.getByRole("status").filter({ hasText: "Changes saved" }),
        ).toBeVisible();
        // Closing must retain the popup for its exit transition.
        await edit.click();
        await expect(dialog).toBeVisible();
        await expect
          .poll(() =>
            dialog.evaluate((element) => getComputedStyle(element).opacity),
          )
          .toBe("1");
        const exitObserved = await dialog.evaluate(async (element) => {
          element.querySelector('[data-slot="dialog-close"]').click();
          await new Promise(requestAnimationFrame);
          return (
            element.isConnected && element.hasAttribute("data-ending-style")
          );
        });
        if (motion === "no-preference")
          assert(exitObserved, "Exit animation was cut off by unmounting");
        await expect(dialog).toHaveCount(0);
        assert.deepEqual(fixture.unknown, []);
        assert.deepEqual(fixture.errors, []);
        await fixture.context.close();
        results.push({
          name: `modal-motion-${motion}`,
          result: "passed",
          checks:
            "disclosure, pending save, discard/keep, keyboard/focus, notification, exit lifecycle",
        });
      }
      const fixture = await createPage(browser, "light");
      fixture.setPaginated();
      const { page } = fixture;
      await page.goto(`${baseUrl}/app/users`);
      const next = page.getByRole("button", { name: "Next", exact: true });
      await expect(next).toBeEnabled();
      await next.click();
      await expect(
        page.getByRole("table", { name: "User accounts" }).getByRole("row"),
      ).toHaveCount(6);
      assert(fixture.calls.some((call) => call.query.page === "2"));
      await page.getByRole("button", { name: "Previous", exact: true }).click();
      await expect(
        page.getByRole("table", { name: "User accounts" }).getByRole("row"),
      ).toHaveCount(26);
      await next.click();
      await expect(
        page.getByRole("table", { name: "User accounts" }).getByRole("row"),
      ).toHaveCount(6);
      await page.getByLabel("Rows per page", { exact: true }).click();
      await page
        .getByRole("option", { name: "50 rows", exact: true })
        .press("Enter");
      await expect(
        page.getByText("30 users · Page 1 of 1", { exact: true }),
      ).toBeVisible();
      assert(
        fixture.calls.some(
          (call) => call.query.page === "1" && call.query.pageSize === "50",
        ),
      );
      assert.deepEqual(fixture.unknown, []);
      results.push({
        name: "pagination-next-previous-size-reset",
        result: "passed",
      });
      await fixture.context.close();
    }
    if (phase === "after") {
      const fixture = await createPage(browser, "light");
      fixture.setReadOnly();
      await fixture.page.goto(`${baseUrl}/app/users`);
      await fixture.page.getByText("Jamie Chen", { exact: true }).waitFor();
      await expect(
        fixture.page.getByRole("button", { name: /^Edit .+@/ }),
      ).toHaveCount(0);
      await expect(
        fixture.page.getByRole("button", { name: /^Delete .+@/ }),
      ).toHaveCount(0);
      await expect(
        fixture.page.getByText("View only", { exact: true }),
      ).toHaveCount(4);
      results.push({ name: "read-only", result: "passed" });
      await fixture.context.close();
    }
    await fs.writeFile(
      path.join(output, "results.json"),
      JSON.stringify(results, null, 2),
    );
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
