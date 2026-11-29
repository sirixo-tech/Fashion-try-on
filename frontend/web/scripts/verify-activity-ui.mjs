/* global document, innerWidth, window */
// Local browser verification with synthetic intercepted APIs only.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const playwrightPath = process.env.SELFX_PLAYWRIGHT_MODULE || "playwright";
const { chromium } = require(playwrightPath);
const { expect } = require(path.join(playwrightPath, "test"));
const AxeBuilder = require(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;
const baseUrl = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3014";
assert(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname));
const output = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../docs/activity-logs/screenshots",
);
const results = [];
const actor = {
  id: "fixture-admin",
  name: "Alex Morgan",
  email: "alex@example.test",
  role: "Platform Admin",
};
const store = {
  id: "01a12345-1234-7123-8123-123456789abd",
  name: "North Studio",
};
const actions = [
  [
    "AUTH_LOGIN_SUCCESS",
    "Signed in",
    "authentication",
    "SUCCESS",
    null,
    "user",
  ],
  ["STORE_UPDATED", "Store updated", "stores", "SUCCESS", store, "store"],
  [
    "IMPERSONATION_SESSION_STARTED",
    "Store impersonation started",
    "impersonation",
    "SUCCESS",
    store,
    "impersonation_session",
  ],
  [
    "AUTH_LOGIN_FAILED",
    "Sign-in failed",
    "authentication",
    "FAILURE",
    null,
    "user",
  ],
  ["USER_UPDATED", "User updated", "users", "SUCCESS", store, "user"],
  ["LEGACY_EVENT", "Legacy event", "other", "RECORDED", store, "store"],
];
const events = actions.map(
  ([action, description, category, status, tenant, type], index) => ({
    id: `01a12345-1234-7123-8123-123456789ab${index}`,
    action,
    description,
    category,
    status,
    actor,
    target: { type, id: store.id, label: tenant?.name || "Staff account" },
    store: tenant,
    source: index === 5 ? null : "WEB_ADMIN",
    ipAddress: index === 5 ? null : "192.0.2.10",
    effectiveUser:
      index === 2
        ? {
            id: "effective",
            name: "Jamie Chen",
            email: "jamie@example.test",
            role: "Store Staff",
          }
        : null,
    timestamp: `2026-11-29T${String(10 - index).padStart(2, "0")}:24:00.000Z`,
  }),
);
const access = {
  canView: true,
  canExport: true,
  scope: { kind: "PLATFORM", store: null },
  canFilterStores: true,
  categories: [
    "authentication",
    "stores",
    "impersonation",
    "users",
    "other",
  ].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
  actions: events.map((event) => ({
    value: event.action,
    label: event.description,
  })),
  statuses: ["SUCCESS", "FAILURE", "DENIED", "RECORDED"].map((value) => ({
    value,
    label: value[0] + value.slice(1).toLowerCase(),
  })),
  sources: [{ value: "WEB_ADMIN", label: "Web admin" }],
  exportLimit: 10000,
};
async function fixture(browser, theme, width) {
  const context = await browser.newContext({
    viewport: { width, height: 1000 },
    colorScheme: theme,
    locale: "en-GB",
    timezoneId: "UTC",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    acceptDownloads: true,
  });
  await context.addInitScript(
    (value) => localStorage.setItem("selfx-theme", value),
    theme,
  );
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date("2026-11-29T12:00:00.000Z"));
  const calls = [],
    unknown = [],
    errors = [];
  const state = { mode: "normal", storeScope: false, exportAllowed: true };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      pathname = url.pathname;
    if (!pathname.startsWith("/api/v1/")) {
      if (url.origin === new URL(baseUrl).origin) return route.continue();
      unknown.push(`${url.origin}${pathname}`);
      return route.abort();
    }
    const headers = {
      "access-control-allow-origin": new URL(baseUrl).origin,
      "access-control-allow-credentials": "true",
    };
    const json = (body, status = 200) =>
      route.fulfill({ json: body, status, headers });
    calls.push({
      pathname,
      method: request.method(),
      query: Object.fromEntries(url.searchParams),
    });
    if (request.method() === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          ...headers,
          "access-control-allow-headers": "authorization,content-type",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        },
      });
    if (pathname === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-activity-browser",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: actor.id,
          email: actor.email,
          displayName: actor.name,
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
      return json({ isSuperadmin: true, permissions: [] });
    if (pathname === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (pathname === "/api/v1/activity/access") {
      if (["denied", "unavailable"].includes(state.mode))
        return json(
          { error: { code: "FIXTURE", message: "Fixture access error" } },
          state.mode === "denied" ? 403 : 404,
        );
      return json({
        ...access,
        canExport: state.exportAllowed,
        ...(state.storeScope
          ? { scope: { kind: "STORE", store }, canFilterStores: false }
          : {}),
      });
    }
    if (pathname === "/api/v1/activity/stores")
      return json({ data: [store], pagination: { page: 1, totalPages: 1 } });
    if (pathname === "/api/v1/activity/events") {
      if (state.mode === "error")
        return json(
          {
            error: { code: "FIXTURE", message: "Fixture service unavailable" },
          },
          503,
        );
      let data =
        state.mode === "empty"
          ? []
          : events.filter((event) => {
              const query = Object.fromEntries(url.searchParams);
              return (
                (!query.search ||
                  `${event.description} ${event.actor.email}`
                    .toLowerCase()
                    .includes(query.search.toLowerCase())) &&
                (!query.category || query.category === event.category) &&
                (!query.action || query.action === event.action) &&
                (!query.actor || event.actor.email.includes(query.actor)) &&
                (!query.effectiveUser ||
                  event.effectiveUser?.email
                    ?.toLowerCase()
                    .includes(query.effectiveUser.toLowerCase())) &&
                (!query.status || query.status === event.status) &&
                (!query.source || query.source === event.source) &&
                (!query.storeId || event.store?.id === query.storeId)
              );
            });
      if (url.searchParams.get("sort") === "oldest") data = data.toReversed();
      const cursor = url.searchParams.get("cursor");
      return json({
        data: cursor ? data.slice(4) : data.slice(0, 4),
        pagination: {
          nextCursor: !cursor && data.length > 4 ? "fixture-page-two" : null,
          pageSize: Number(url.searchParams.get("pageSize") || 25),
        },
      });
    }
    if (pathname.startsWith("/api/v1/activity/events/")) {
      const event = events.find((item) => pathname.endsWith(item.id));
      return json({
        ...event,
        requestId: "fixture-request-01",
        ipAddress: "192.0.2.10",
        effectiveUser: null,
        impersonation: { effectiveRole: "Store Staff", storeId: store.id },
        failureReason: null,
        metadata: {
          before: {
            name: "North Store",
            status: "ACTIVE",
            password: "never-display",
          },
          after: { name: "North Studio", status: "SUSPENDED" },
          token: "never-display",
        },
      });
    }
    if (pathname === "/api/v1/activity/export")
      return route.fulfill({
        status: 200,
        headers: { ...headers, "content-type": "text/csv; charset=utf-8" },
        body: '"Action","Actor"\r\n"Signed in","alex@example.test"\r\n',
      });
    unknown.push(`${request.method()} ${pathname}`);
    return json(
      {
        error: {
          code: "UNEXPECTED_FIXTURE",
          message: "Unconfigured fixture request",
        },
      },
      500,
    );
  });
  return { page, context, calls, state, unknown, errors };
}
async function loaded(page) {
  await expect(
    page.getByRole("heading", { name: "Activity", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "View details: Signed in", exact: true }),
  ).toBeVisible();
}
async function contained(page) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Document overflows viewport",
  );
}
async function screenshot(page, name) {
  if (process.argv.includes("--no-screenshots")) return;
  await page.screenshot({
    path: path.join(output, name),
    fullPage: !name.includes("details") && !name.includes("calendar"),
  });
}
async function axe(page, name) {
  const result = await new AxeBuilder({ page })
    .include("[data-selfx-admin-ui]")
    .analyze();
  results.push({ name, axeViolations: result.violations });
  assert.equal(
    result.violations.length,
    0,
    `${name}: ${JSON.stringify(result.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) })))}`,
  );
}
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  await fs.mkdir(output, { recursive: true });
  for (const theme of ["light", "dark"]) {
    const f = await fixture(browser, theme, 1440),
      { page } = f;
    await page.goto(`${baseUrl}/app/activity`);
    await loaded(page);
    await contained(page);
    await screenshot(page, `desktop-${theme}.png`);
    await axe(page, `desktop-${theme}`);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(
      page.getByText("Page 2 · 2 events on this page", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await loaded(page);
    const search = page.getByLabel("Search activity", { exact: true });
    await search.fill("nonexistent");
    await expect(
      page.getByText("No activity matches these filters.", { exact: true }),
    ).toBeVisible();
    await search.fill("");
    await loaded(page);
    const trigger = page.getByRole("button", { name: "Filters", exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Date range", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("grid")).toHaveCount(2);
    const calendar = page.getByRole("dialog");
    await calendar.locator('[data-day="2026-11-10"] button').first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(
      calendar.locator('[data-day="2026-11-11"] button').first(),
    ).toBeFocused();
    await calendar.locator('[data-day="2026-11-10"] button').first().click();
    await calendar.locator('[data-day="2026-11-15"] button').first().click();
    await expect(
      calendar.getByText("10–15 Nov 2026", { exact: true }),
    ).toBeVisible();
    const yearMenu = calendar
      .getByRole("combobox", { name: "Choose the Year", exact: true })
      .first();
    await yearMenu.click();
    const yearPopup = page.locator(".selfx-calendar-dropdown-popup[data-open]");
    assert(
      await yearPopup.evaluate(
        (element) => element.scrollHeight > element.clientHeight,
      ),
      "Year choices should scroll within the menu",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(calendar).toBeVisible();
    await expect(yearMenu).toBeFocused();
    await yearMenu.click();
    await page
      .getByRole("option", { name: "2024", exact: true })
      .press("Enter");
    await calendar
      .getByRole("combobox", { name: "Choose the Month", exact: true })
      .first()
      .click();
    await page.getByRole("option", { name: "Feb", exact: true }).press("Enter");
    await expect(
      calendar.locator('[data-day="2024-02-29"] button').first(),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Date range", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "This month", exact: true }).click();
    await screenshot(page, `calendar-${theme}.png`);
    await calendar
      .getByRole("combobox", { name: "Choose the Month", exact: true })
      .first()
      .click();
    await page.getByRole("option", { name: "Oct", exact: true }).hover();
    await screenshot(page, `calendar-month-menu-${theme}.png`);
    await axe(page, `calendar-${theme}`);
    if (await page.getByRole("listbox").isVisible())
      await page.keyboard.press("Escape");
    // axe may move browser focus; the application intentionally revalidates
    // access on focus, dismissing transient overlays. Reopen the draft if so.
    if (
      !(await page
        .getByRole("button", { name: "Apply range", exact: true })
        .isVisible())
    ) {
      await loaded(page);
      await page
        .getByRole("button", { name: "Date range", exact: true })
        .click();
      await page
        .getByRole("button", { name: "This month", exact: true })
        .click();
    }
    await page
      .getByRole("button", { name: "Apply range", exact: true })
      .click();
    await loaded(page);
    await expect
      .poll(() =>
        f.calls.some(
          (call) =>
            call.query.from === "2026-11-01T00:00:00.000Z" &&
            call.query.to === "2026-11-30T00:00:00.000Z",
        ),
      )
      .toBe(true);
    await screenshot(page, `filters-${theme}.png`);
    await axe(page, `filters-${theme}`);
    await page.getByLabel("Activity category", { exact: true }).click();
    await page
      .getByRole("option", { name: "Stores", exact: true })
      .press("Enter");
    await expect(
      page.getByRole("button", {
        name: "View details: Store updated",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear all", exact: true }).click();
    await loaded(page);
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const detail = page.getByRole("button", {
      name: "View details: Signed in",
      exact: true,
    });
    await detail.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAttribute("data-dialog-size", "wide");
    await expect(
      dialog.getByText("fixture-request-01", { exact: true }),
    ).toBeVisible();
    assert(!(await dialog.textContent()).includes("never-display"));
    await screenshot(page, `details-${theme}.png`);
    await axe(page, `details-${theme}`);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(detail).toBeFocused();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV", exact: true }).click();
    assert.equal((await download).suggestedFilename(), "selfx-activity.csv");
    await page
      .getByRole("button", {
        name: "Sort timestamps oldest first",
        exact: true,
      })
      .click();
    await expect
      .poll(() => f.calls.some((call) => call.query.sort === "oldest"))
      .toBe(true);
    f.state.exportAllowed = false;
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Export CSV", exact: true }),
    ).toBeDisabled();
    f.state.storeScope = true;
    await page.evaluate(() =>
      window.dispatchEvent(new Event("selfx:impersonation-changed")),
    );
    await expect(page.getByText(/Activity for North Studio/)).toBeVisible();
    await expect
      .poll(() => f.calls.some((call) => call.query.storeId === store.id))
      .toBe(true);
    f.state.mode = "error";
    await search.fill("error");
    await expect(
      page.getByText("Fixture service unavailable", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^View details:/ }),
    ).toHaveCount(0);
    f.state.mode = "denied";
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(page.getByText(/do not have permission/)).toBeVisible();
    f.state.mode = "unavailable";
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(page.getByText(/Activity logs are unavailable/)).toBeVisible();
    assert.deepEqual(f.unknown, []);
    assert.deepEqual(f.errors, []);
    results.push({
      name: `interactions-${theme}`,
      result: "passed",
      checks:
        "cursor back/next, search/empty, UTC dates, category, keyboard dialog/focus, safe changes, export/denial, sort, scope invalidation, service/permission/unavailable states",
    });
    await f.context.close();
  }
  for (const width of [375, 390, 768, 1024, 1920]) {
    const f = await fixture(browser, "light", width),
      { page } = f;
    await page.goto(`${baseUrl}/app/activity`);
    await loaded(page);
    await contained(page);
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await contained(page);
    if (width === 390) await screenshot(page, "mobile-filters.png");
    await page.getByRole("button", { name: "Date range", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("grid")).toHaveCount(
      width >= 800 ? 2 : 1,
    );
    await expect(
      page.getByRole("button", { name: "Apply range", exact: true }),
    ).toBeInViewport();
    await expect(
      page.getByRole("button", { name: "Clear range", exact: true }),
    ).toBeInViewport();
    if (width === 390) {
      await screenshot(page, "calendar-mobile.png");
      await axe(page, "calendar-mobile");
    }
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "View details: Signed in", exact: true })
      .click();
    await expect(
      page.getByRole("dialog").getByText("fixture-request-01", { exact: true }),
    ).toBeVisible();
    const bounds = await page.getByRole("dialog").boundingBox();
    assert(
      bounds &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= 1001 &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= width + 1,
      "Dialog exceeds viewport",
    );
    await contained(page);
    if (width === 390) {
      await screenshot(page, "mobile-details.png");
      await axe(page, "mobile-details");
    }
    await page.keyboard.press("Escape");
    if (width === 375) await axe(page, "mobile-filters");
    assert.deepEqual(f.unknown, []);
    assert.deepEqual(f.errors, []);
    results.push({ name: `viewport-${width}`, result: "passed" });
    await f.context.close();
  }
  {
    const f = await fixture(browser, "light", 390);
    await f.page.setViewportSize({ width: 390, height: 700 });
    await f.page.goto(`${baseUrl}/app/activity`);
    await loaded(f.page);
    await f.page
      .getByRole("button", { name: "Date range", exact: true })
      .click();
    await expect(f.page.getByRole("dialog").getByRole("grid")).toBeInViewport({
      ratio: 0.7,
    });
    await expect(
      f.page.locator('[data-day="2026-11-15"] button').first(),
    ).toBeInViewport();
    await expect(
      f.page.getByRole("button", { name: "Apply range", exact: true }),
    ).toBeInViewport();
    await expect(
      f.page.getByRole("button", { name: "Clear range", exact: true }),
    ).toBeInViewport();
    await contained(f.page);
    await screenshot(f.page, "calendar-short-mobile.png");
    results.push({
      name: "calendar-short-viewport-390x700-footer",
      result: "passed",
    });
    assert.deepEqual(f.unknown, []);
    assert.deepEqual(f.errors, []);
    await f.context.close();
  }
  await fs.writeFile(
    path.join(output, "results.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
