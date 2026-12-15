/* global document, getComputedStyle, innerWidth */
// Local-only UI checks; every API response/upload is synthetic. No screenshots.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { deflateSync } from "node:zlib";
const require = createRequire(import.meta.url);
const modulePath = process.env.SELFX_PLAYWRIGHT_MODULE || "playwright";
const { chromium } = require(modulePath);
const { expect } = require(path.join(modulePath, "test"));
const AxeBuilder = require(
  process.env.SELFX_AXE_MODULE || "@axe-core/playwright",
).default;
const base = process.env.SELFX_VISUAL_BASE_URL || "http://127.0.0.1:3014";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
// A 640px solid-color PNG, generated only in memory for upload/dimension checks.
function chunk(name, data) {
  const payload = Buffer.concat([Buffer.from(name), data]);
  let crc = 0xffffffff;
  for (const b of payload) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const size = Buffer.alloc(4),
    checksum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, payload, checksum]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(640, 0);
header.writeUInt32BE(640, 4);
header[8] = 8;
header[9] = 2;
const pixels = Buffer.alloc((640 * 3 + 1) * 640, 210);
for (let y = 0; y < 640; y++) pixels[y * (640 * 3 + 1)] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(pixels)),
  chunk("IEND", Buffer.alloc(0)),
]);
const stamp = "2026-11-30T00:00:00Z";
const makeProduct = (id, name, vertical = "GARMENT", source = "SELFX") => ({
  id,
  name,
  slug: id,
  description:
    vertical === "GARMENT" && source !== "SELFX"
      ? "Imported product description with fabric and sizing details. ".repeat(
          45,
        )
      : "Synthetic catalog item",
  audience: "UNISEX",
  categoryId: "category",
  categoryName: vertical === "JEWELLERY" ? "Rings" : "Tops",
  categorySlug: "type",
  active: true,
  vtoEnabled: true,
  priceAmountCents: 15000,
  priceCurrency: "INR",
  productUrl: source === "SELFX" ? null : "https://commerce.invalid/product",
  productVertical: vertical,
  jewelleryType: vertical === "JEWELLERY" ? "RING" : null,
  garmentIntent: "TOP",
  garmentCategory: "TOP",
  garmentPhotoType: "PRODUCT",
  catalogSource: source,
  image: {
    url: `${base}/fixture-product.png`,
    storageKey: null,
    contentType: "image/png",
    width: 640,
    height: 640,
  },
  createdAt: stamp,
  updatedAt: stamp,
});
const stock = {
  productId: "shirt",
  configured: true,
  version: 2,
  optionMode: "SINGLE",
  pricingMode: "CONSTANT",
  basePriceAmountCents: 15000,
  priceCurrency: "INR",
  taxRateBasisPoints: null,
  totalStockQuantity: 3,
  colorImages: [],
  variants: [
    {
      id: "standard",
      size: null,
      color: null,
      stockQuantity: 3,
      priceOverrideAmountCents: null,
      effectivePriceAmountCents: 15000,
    },
  ],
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
  const state = { failBulk: false, failSave: false, delayWrite: false };
  let products = [
    makeProduct("shirt", "Studio Shirt"),
    makeProduct("online-shirt", "Online Shirt", "GARMENT", "SHOPIFY"),
    makeProduct("ring", "Studio Ring", "JEWELLERY"),
    makeProduct("online-ring", "Online Ring", "JEWELLERY", "WOOCOMMERCE"),
  ];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      p = url.pathname,
      method = request.method();
    if (p === "/fixture-product.png")
      return route.fulfill({ body: png, contentType: "image/png" });
    if (p === "/fixture-upload") {
      calls.push({ path: p, method, bytes: request.postDataBuffer()?.length });
      return route.fulfill({ status: 200, body: "" });
    }
    if (!p.startsWith("/api/v1/"))
      return url.origin === new URL(base).origin
        ? route.continue()
        : route.abort();
    const body = request.postDataJSON();
    calls.push({
      path: p,
      method,
      body,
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
    const permission = {
      storeId: "north",
      permissions: ["stores.view", ...(readonly ? [] : ["products.manage"])],
      resourcePermissions: [
        "stores.view",
        ...(readonly ? [] : ["products.manage"]),
      ],
      platformBypass: false,
      storeLocationLimit: 2,
      featureKeys: [],
      membershipId: "viewer",
    };
    if (p === "/api/v1/auth/refresh")
      return json({
        accessToken: "synthetic-only",
        accessTokenExpiresAt: "2099-01-01T00:00:00Z",
        user: {
          id: "viewer",
          email: "preview@example.test",
          displayName: "Preview",
          hasPlatformAccess: false,
          status: "ACTIVE",
        },
      });
    if (p === "/api/v1/organizations/current-store")
      return json({
        store: { id: "north", name: "North Studio", status: "ACTIVE" },
        permissions: permission,
        hasMultipleStores: false,
        impersonation: null,
      });
    if (p === "/api/v1/admin/access/me")
      return json({ isSuperadmin: false, permissions: [] });
    if (p === "/api/v1/account/regional-settings")
      return json({ timezone: "UTC", dateFormat: "DMY", timeFormat: "H24" });
    if (p === "/api/v1/admin/stores/north")
      return json({ id: "north", name: "North Studio" });
    if (p === "/api/v1/admin/stores/north/effective-permissions")
      return json(permission);
    if (p === "/api/v1/admin/stores/north/products/images/upload-intent")
      return json({
        uploadUrl: `${base}/fixture-upload`,
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        storageKey: "synthetic/catalog.png",
      });
    if (p === "/api/v1/admin/stores/north/products/sync")
      return json({ updatedDevices: 2 });
    if (p === "/api/v1/admin/stores/north/products/imported/vto") {
      if (state.delayWrite)
        await new Promise((resolve) => setTimeout(resolve, 900));
      if (state.failBulk) return fail();
      return json({
        enabled: body.enabled,
        productVertical: body.productVertical,
        matchedImportedProducts: 1,
        eligibleProducts: 1,
        updatedProducts: 1,
        updatedDevices: 2,
      });
    }
    if (p === "/api/v1/admin/stores/north/products") {
      if (method === "POST") {
        if (state.delayWrite)
          await new Promise((resolve) => setTimeout(resolve, 900));
        if (state.failSave) return fail();
        const item = {
          ...makeProduct("created", body.name, body.productVertical),
          ...body,
          image: { ...body.image, url: `${base}/fixture-product.png` },
        };
        products.push(item);
        return json(item);
      }
      const data = products.filter(
        (item) =>
          (!url.searchParams.get("productVertical") ||
            item.productVertical === url.searchParams.get("productVertical")) &&
          (!url.searchParams.get("search") ||
            item.name
              .toLowerCase()
              .includes(url.searchParams.get("search").toLowerCase())) &&
          (!url.searchParams.get("status") ||
            (url.searchParams.get("status") === "ACTIVE"
              ? item.active
              : !item.active)),
      );
      return json({
        data,
        defaultCurrency: "INR",
        pagination: {
          page: 1,
          pageSize: 25,
          total: data.length,
          totalPages: 1,
          hasMore: false,
        },
      });
    }
    const match = p.match(
      /^\/api\/v1\/admin\/stores\/north\/products\/([^/]+)(\/stock)?$/,
    );
    if (match) {
      const item = products.find((item) => item.id === match[1]);
      if (match[2])
        return json({
          ...stock,
          productId: match[1],
          ...(method === "PUT" ? { version: 3, variants: body.variants } : {}),
        });
      if (method === "DELETE") {
        products = products.filter((item) => item.id !== match[1]);
        return json({});
      }
      if (method === "PATCH") {
        if (state.delayWrite)
          await new Promise((resolve) => setTimeout(resolve, 900));
        if (state.failSave) return fail();
        Object.assign(item, body);
        return json(item);
      }
      return item ? json(item) : fail();
    }
    unknown.push(`${method} ${p}`);
    return fail();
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
async function dialogFits(page, width, size) {
  const d = page.getByRole("dialog");
  await expect(d).toHaveAttribute("data-dialog-size", size);
  const b = await d.boundingBox();
  assert(
    b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= 901,
  );
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
}
async function garmentColumnsFit(page) {
  const table = page.getByRole("table", { name: "Garments catalog" });
  await expect(table.getByRole("columnheader")).toHaveText([
    "Product",
    "Garment Type",
    "Price",
    "Status",
    "Try-On",
    "Actions",
  ]);
  const available = await table.locator("..").evaluate((el) => el.clientWidth);
  const rendered = await table.evaluate(
    (el) => el.getBoundingClientRect().width,
  );
  assert(
    rendered <= available + 1,
    `Catalog columns need ${rendered}px in a ${available}px desktop table`,
  );
  const description = table.getByText(/^Imported product description/);
  assert(
    await description.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth + 1 &&
        el.scrollHeight <= el.clientHeight + 1,
    ),
    "The full garment description must fit inside its cell",
  );
  const nativeRow = table.getByRole("row").filter({ hasText: "Studio Shirt" });
  for (const cell of await nativeRow.getByRole("cell").all()) {
    await expect(cell).toBeInViewport();
  }
  await expect(
    nativeRow.getByRole("link", { name: "Stock & Pricing" }),
  ).toBeInViewport();
  await expect(
    nativeRow.getByRole("link", { name: "Edit", exact: true }),
  ).toBeInViewport();
  await expect(
    nativeRow.getByRole("button", { name: "Delete Studio Shirt" }),
  ).toBeInViewport();
  results.push({ name: "garments-desktop-columns", available, rendered });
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
      retained.push("retained orange/white button contrast");
    }
  results.push({ name, accessibilityExceptions: retained });
}
function clean(f) {
  assert.deepEqual(f.errors, []);
  assert.deepEqual(f.unknown, []);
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
    await page.goto(`${base}/app/online-store/products/garments`);
    await expect(page.getByText("Studio Shirt", { exact: true })).toBeVisible();
    await settled(page);
    await fits(page, "garments");
    if (width >= 1440) {
      await garmentColumnsFit(page);
    } else {
      const edit = page
        .getByRole("link", { name: "Edit", exact: true })
        .first();
      await edit.scrollIntoViewIfNeeded();
      await expect(edit).toBeInViewport();
    }
    if (width === 1440) await scan(page, `garments-${theme}`);
    await page
      .getByRole("button", { name: "Preview Studio Shirt image", exact: true })
      .click();
    await dialogFits(page, width, "wide");
    await expect(
      page
        .getByRole("dialog")
        .getByRole("img", { name: "Studio Shirt", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page.goto(`${base}/app/online-store/products/jewellery`);
    await expect(page.getByText("Studio Ring", { exact: true })).toBeVisible();
    await settled(page);
    await fits(page, "jewellery");
    if (width === 1440) await scan(page, `jewellery-${theme}`);
    await page.goto(`${base}/app/online-store/products/garments/shirt/edit`);
    await settled(page);
    clean(f);
    await expect(
      page.getByRole("heading", { name: "Edit Studio Shirt", exact: true }),
    ).toBeVisible();
    await settled(page);
    await fits(page, "editor");
    if (width === 1440) await scan(page, `editor-${theme}`);
    await page.goto(`${base}/app/online-store/products/garments/new`);
    const type = page.getByRole("combobox", {
      name: "Product type",
      exact: true,
    });
    await expect(type).toBeVisible();
    const typeBox = await type.boundingBox();
    const audienceBox = await page
      .getByRole("combobox", { name: "Audience", exact: true })
      .boundingBox();
    if (width >= 768) {
      assert(Math.abs(typeBox.y - audienceBox.y) <= 1 && typeBox.width <= 241);
    } else {
      assert(audienceBox.y >= typeBox.y + typeBox.height);
    }
    await expect(page.getByLabel("Product URL", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByLabel("Image URL", { exact: true })).toBeVisible();
    await fits(page, "add garment");
    await page.goto(`${base}/app/online-store/products/jewellery/new`);
    await expect(
      page.getByRole("heading", { name: "Add Jewellery", exact: true }),
    ).toBeVisible();
    await settled(page);
    await fits(page, "create");
    clean(f);
    await f.context.close();
    results.push({ name: `responsive-${width}-${theme}`, result: "passed" });
  }
  const f = await fixture(browser, 1440, "light"),
    { page } = f;
  await page.goto(`${base}/app/online-store/products/garments`);
  await expect(page.getByText("Studio Shirt", { exact: true })).toBeVisible();
  await page.getByLabel("Search products", { exact: true }).fill("unmatched");
  await expect(page.getByText("No garments match this view.")).toBeVisible();
  await page.getByLabel("Search products", { exact: true }).fill("");
  await expect(page.getByText("Studio Shirt", { exact: true })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter products by status", exact: true })
    .click();
  await page.getByRole("option", { name: "Inactive", exact: true }).click();
  await expect(page.getByText("No garments match this view.")).toBeVisible();
  assert(f.calls.some((c) => c.query.status === "INACTIVE"));
  await page.goto(`${base}/app/online-store/products/garments`);
  await expect(page.getByText("Studio Shirt", { exact: true })).toBeVisible();
  f.state.failBulk = true;
  await page
    .getByRole("button", { name: "Enable Imported", exact: true })
    .click();
  await dialogFits(page, 1440, "compact");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Enable Try-On", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "Synthetic request unavailable",
  );
  f.state.failBulk = false;
  f.state.delayWrite = true;
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Enable Try-On", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Close", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.deepEqual(
    f.calls.filter((c) => c.path.endsWith("/imported/vto")).at(-1).body,
    { enabled: true, productVertical: "GARMENT" },
  );
  await page
    .getByRole("button", { name: "Sync to Kiosks", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "2 active kiosks" }),
  ).toBeVisible();
  await page.goto(`${base}/app/online-store/products/garments/new`);
  await expect(
    page.getByRole("heading", { name: "Add Garment", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Name *", { exact: true }).fill("Uploaded Garment");
  const mainUpload = page.getByLabel("Upload main image", { exact: true });
  await mainUpload.setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("test"),
  });
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Choose a JPEG, PNG or WebP image up to 12 MB." }),
  ).toBeVisible();
  await mainUpload.scrollIntoViewIfNeeded();
  const zone = await mainUpload.boundingBox();
  const drag = await page.context().newCDPSession(page);
  const point = { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 };
  const data = {
    items: [],
    dragOperationsMask: 1,
    files: [
      fileURLToPath(new URL("../public/brand/selfx-mark.png", import.meta.url)),
    ],
  };
  for (const type of ["dragEnter", "dragOver", "drop"]) {
    await drag.send("Input.dispatchDragEvent", { type, ...point, data });
  }
  await drag.detach();
  await expect(page.getByText("Replace image", { exact: true })).toBeVisible();
  await page
    .getByLabel("Image URL", { exact: true })
    .fill(`${base}/fixture-product.png`);
  await expect(
    page
      .getByRole("button", { name: "Preview Uploaded Garment image" })
      .locator("img"),
  ).toHaveAttribute("src", `${base}/fixture-product.png`);
  await mainUpload.focus();
  const chooserPromise = page.waitForEvent("filechooser");
  await mainUpload.press("Enter");
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "fixture.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByLabel("Image URL", { exact: true })).toHaveValue("");
  await page
    .getByRole("button", {
      name: "Preview Uploaded Garment image",
      exact: true,
    })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("img", { name: "Uploaded Garment", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Saving…", exact: true }),
  ).toBeDisabled();
  await expect(page).toHaveURL(`${base}/app/online-store/products/garments`);
  assert(
    f.calls.some(
      (c) =>
        c.path === "/fixture-upload" &&
        c.method === "PUT" &&
        c.bytes === png.length,
    ),
  );
  const created = f.calls.find(
    (c) =>
      c.path === "/api/v1/admin/stores/north/products" && c.method === "POST",
  ).body;
  assert.equal(created.productVertical, "GARMENT");
  assert.equal(created.productUrl, null);
  assert.equal(created.image.storageKey, "synthetic/catalog.png");
  assert.equal(created.image.width, 640);
  await page.goto(`${base}/app/online-store/products/jewellery/new`);
  await page.getByLabel("Name *", { exact: true }).fill("Uploaded Jewellery");
  await page
    .getByLabel("Upload main image", { exact: true })
    .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page).toHaveURL(`${base}/app/online-store/products/jewellery`);
  const jewellery = f.calls
    .filter(
      (c) =>
        c.path === "/api/v1/admin/stores/north/products" && c.method === "POST",
    )
    .at(-1).body;
  assert.equal(jewellery.productVertical, "JEWELLERY");
  assert.equal(jewellery.jewelleryType, "RING");
  await page.goto(`${base}/app/online-store/products/garments/shirt/edit`);
  await expect(
    page.getByRole("heading", { name: "Edit Studio Shirt", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Stock 1", { exact: true }).fill("7");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page).toHaveURL(`${base}/app/online-store/products/garments`);
  const updatedStock = f.calls.find(
    (c) => c.path.endsWith("/shirt/stock") && c.method === "PUT",
  ).body;
  assert.equal(updatedStock.expectedVersion, 2);
  assert.equal(updatedStock.variants[0].stockQuantity, 7);
  await page.goto(`${base}/app/online-store/products/garments/online-shirt/edit`);
  await expect(
    page.getByText("This product is managed on its original commerce website."),
  ).toBeVisible();
  assert.equal(await page.getByRole("textbox").count(), 0);
  clean(f);
  await f.context.close();
  results.push({
    name: "search-status-bulk-recovery-pending-sync-uploads-create-stock-imported",
    result: "passed",
  });
  const viewer = await fixture(browser, 1440, "dark", true);
  await viewer.page.goto(`${base}/app/online-store/products/garments`);
  await expect(
    viewer.page.getByText("Studio Shirt", { exact: true }),
  ).toBeVisible();
  assert.equal(
    await viewer.page
      .getByRole("link", { name: "Add Garment", exact: true })
      .count(),
    0,
  );
  await viewer.page
    .getByRole("button", { name: "View Stock & Pricing", exact: true })
    .click();
  await dialogFits(viewer.page, 1440, "wide");
  await expect(
    viewer.page.getByText("View only", { exact: true }),
  ).toBeVisible();
  assert.equal(
    await viewer.page.getByRole("dialog").getByRole("spinbutton").count(),
    0,
  );
  await scan(viewer.page, "view-only-stock-dark");
  clean(viewer);
  await viewer.context.close();
  results.push({
    name: "view-only-native-and-imported-boundaries",
    result: "passed",
  });
  await fs.writeFile(
    new URL(
      "../../../docs/admin-ui-poc/product-catalog-results.json",
      import.meta.url,
    ),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
