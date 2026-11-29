/* global document */
/* Compare excluded pages with the opt-in admin rules enabled and removed. */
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
const baseUrl = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3002";
assert(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname));
const output = path.resolve(__dirname, "../../../docs/admin-ui-poc/isolation");

(async () => {
  await fs.mkdir(output, { recursive: true });
  const adminCss = await fs.readFile(
    path.resolve(__dirname, "../../../packages/ui/src/styles/admin-ui.css"),
    "utf8",
  );
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = [];
  try {
    for (const [name, routePath] of [
      ["login", "/login"],
      ["web-kiosk", "/kiosk"],
      ["commerce", "/try-on/commerce"],
      ["phone-upload", "/upload/invalid-visual-fixture"],
    ]) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        reducedMotion: "reduce",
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
            headers: {
              "access-control-allow-origin": new URL(baseUrl).origin,
              "access-control-allow-credentials": "true",
            },
          });
        if (
          url.origin !== new URL(baseUrl).origin ||
          route.request().resourceType() === "media"
        )
          return route.abort();
        return route.continue();
      });
      const page = await context.newPage();
      await page.goto(`${baseUrl}${routePath}`);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({
        content: "nextjs-portal { display: none !important; }",
      });
      assert.equal(
        await page.locator("[data-selfx-admin-ui]").count(),
        0,
        `${name} received admin styling`,
      );
      const initialRules = await page.evaluate(() => {
        function countRules(sheet) {
          return [...sheet.cssRules].reduce(
            (count, rule) =>
              count +
              (rule.selectorText &&
              /data-selfx-admin-ui|selfx-users-/.test(rule.selectorText)
                ? 1
                : rule.cssRules
                  ? countRules(rule)
                  : 0),
            0,
          );
        }
        return [...document.styleSheets].reduce(
          (count, sheet) => count + countRules(sheet),
          0,
        );
      });
      assert.equal(initialRules, 0, `${name} loaded the admin stylesheet`);
      // Simulate Next retaining a route stylesheet after client-side navigation.
      await page.addStyleTag({ content: adminCss });
      const withRules = await page.screenshot({
        path: path.join(output, `${name}-enabled.png`),
        fullPage: true,
        animations: "disabled",
      });
      const removed = await page.evaluate(() => {
        let count = 0;
        function removeRules(sheet) {
          for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
            const rule = sheet.cssRules[i];
            if (
              rule.selectorText &&
              /data-selfx-admin-ui|selfx-users-/.test(rule.selectorText)
            ) {
              sheet.deleteRule(i);
              count++;
            } else if (rule.cssRules) removeRules(rule);
          }
        }
        for (const sheet of document.styleSheets) removeRules(sheet);
        return count;
      });
      assert(
        removed > 0,
        "Admin rules were absent from the comparison stylesheet",
      );
      const withoutRules = await page.screenshot({
        path: path.join(output, `${name}-removed.png`),
        fullPage: true,
        animations: "disabled",
      });
      assert(
        withRules.equals(withoutRules),
        `${name} changed with admin CSS enabled`,
      );
      results.push({
        page: routePath,
        adminScopeCount: 0,
        initialAdminRuleCount: initialRules,
        removedRuleCount: removed,
        identicalPng: true,
        state: "unauthenticated / missing capability fixture",
      });
      await context.close();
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
