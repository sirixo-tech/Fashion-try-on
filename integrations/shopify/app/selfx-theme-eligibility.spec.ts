import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { Liquid } from "liquidjs";
import { describe, expect, it, vi } from "vitest";
const template = readFileSync(
  fileURLToPath(
    new URL(
      "../extensions/selfx-tryon/blocks/selfx_try_it_on.liquid",
      import.meta.url,
    ),
  ),
  "utf8",
);
const schema = JSON.parse(
  template.split("{% schema %}")[1].split("{% endschema %}")[0],
);
const script = readFileSync(
  fileURLToPath(
    new URL(
      `../extensions/selfx-tryon/assets/${schema.javascript}`,
      import.meta.url,
    ),
  ),
  "utf8",
);
function page(
  available: boolean,
  options: {
    editor?: boolean;
    noProduct?: boolean;
    selectedProduct?: { id: string; handle: string };
    networkError?: boolean;
  } = {},
) {
  const html = new Liquid().parseAndRenderSync(
    template.split("{% schema %}")[0],
    {
      product: options.noProduct ? undefined : { id: "1001", handle: "shirt" },
      block: {
        settings: {
          product: options.selectedProduct,
          button_background: "#ff6a00",
          button_text_color: "#ffffff",
        },
      },
      request: {
        design_mode: options.editor ?? false,
        locale: { iso_code: "en" },
      },
      shop: { permanent_domain: "merchant.myshopify.com" },
    },
  );
  const dom = new JSDOM(html, {
    url: "https://merchant.myshopify.com/products/shirt",
    runScripts: "outside-only",
  });
  dom.window.fetch = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ available }) });
  if (options.networkError)
    vi.mocked(dom.window.fetch).mockRejectedValue(
      new Error("Network unavailable"),
    );
  dom.window.open = vi.fn();
  dom.window.eval(script!);
  return dom;
}
describe("Shopify product button eligibility", () => {
  it("uses the current product when the optional block Product setting is blank", async () => {
    const dom = page(true);
    await new Promise((resolve) => setImmediate(resolve));
    const request = new URL(
      String(vi.mocked(dom.window.fetch).mock.calls[0][0]),
    );
    expect(request.searchParams.get("productId")).toBe("1001");
    expect(request.searchParams.get("productHandle")).toBe("shirt");
    dom.window.close();
  });
  it("keeps an explicitly selected product instead of replacing it with the page product", () => {
    const dom = page(true, {
      selectedProduct: { id: "2002", handle: "selected-shirt" },
    });
    expect(
      dom.window.document.querySelector<HTMLButtonElement>(
        ".selfx-tryon-button",
      )!.dataset.selfxProductId,
    ).toBe("2002");
    dom.window.close();
  });
  it("keeps an unavailable block visible but disabled in the editor with setup guidance", async () => {
    const dom = page(false, { editor: true });
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      dom.window.document.querySelector<HTMLElement>(".selfx-tryon-block")!
        .hidden,
    ).toBe(false);
    expect(
      dom.window.document.querySelector<HTMLButtonElement>(
        ".selfx-tryon-button",
      )!.disabled,
    ).toBe(true);
    expect(
      dom.window.document.querySelector(".selfx-tryon-status")!.textContent,
    ).toMatch(/sync|enabled|credits/i);
    dom.window.document
      .querySelector<HTMLButtonElement>(".selfx-tryon-button")!
      .click();
    expect(dom.window.open).not.toHaveBeenCalled();
    dom.window.close();
  });
  it("explains missing product context in the editor without making an invalid request", () => {
    const dom = page(false, { editor: true, noProduct: true });
    expect(dom.window.fetch).not.toHaveBeenCalled();
    expect(
      dom.window.document.querySelector<HTMLElement>(".selfx-tryon-block")!
        .hidden,
    ).toBe(false);
    expect(
      dom.window.document.querySelector(".selfx-tryon-status")!.textContent,
    ).toMatch(/product/i);
    dom.window.close();
  });
  it("can retry a failed editor check and enable the real button only after verification", async () => {
    const dom = page(false, { editor: true, networkError: true });
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      dom.window.document.querySelector<HTMLElement>(".selfx-tryon-block")!
        .hidden,
    ).toBe(false);
    expect(
      dom.window.document.querySelector<HTMLButtonElement>(
        ".selfx-tryon-button",
      )!.disabled,
    ).toBe(true);
    vi.mocked(dom.window.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ available: true }),
    } as Response);
    dom.window.document
      .querySelector<HTMLButtonElement>(".selfx-tryon-retry")!
      .click();
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      dom.window.document.querySelector<HTMLButtonElement>(
        ".selfx-tryon-button",
      )!.disabled,
    ).toBe(false);
    dom.window.document
      .querySelector<HTMLButtonElement>(".selfx-tryon-button")!
      .click();
    expect(dom.window.open).toHaveBeenCalledOnce();
    dom.window.close();
  });
  it("initializes a newly inserted theme-editor section without rerunning inline JavaScript", async () => {
    const dom = page(true, { editor: true });
    await new Promise((resolve) => setImmediate(resolve));
    const section = dom.window.document.createElement("section");
    section.innerHTML =
      dom.window.document.querySelector(".selfx-tryon-block")!.outerHTML;
    const button = section.querySelector<HTMLButtonElement>(
      ".selfx-tryon-button",
    )!;
    button.dataset.selfxProductId = "3003";
    button.dataset.selfxProductHandle = "new-shirt";
    dom.window.document.body.append(section);
    section.dispatchEvent(
      new dom.window.Event("shopify:section:load", { bubbles: true }),
    );
    await new Promise((resolve) => setImmediate(resolve));
    expect(button.dataset.selfxReady).toBe("true");
    button.click();
    expect(String(vi.mocked(dom.window.open).mock.calls[0][0])).toContain(
      "productId=3003",
    );
    dom.window.close();
  });
  it("rechecks when the customer returns and hides a button whose Store became unavailable", async () => {
    const dom = page(true);
    await new Promise((resolve) => setImmediate(resolve));
    vi.mocked(dom.window.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ available: false }),
    } as Response);
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    expect(
      (dom.window.document.querySelector(".selfx-tryon-block") as HTMLElement)
        .hidden,
    ).toBe(true);
    dom.window.document.querySelector("button")!.click();
    expect(dom.window.open).not.toHaveBeenCalled();
    await new Promise((resolve) => setImmediate(resolve));
    expect(dom.window.fetch).toHaveBeenCalledTimes(2);
    dom.window.close();
  });
  it("stays hidden when the backend rejects eligibility", async () => {
    const dom = page(false);
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      (dom.window.document.querySelector(".selfx-tryon-block") as HTMLElement)
        .hidden,
    ).toBe(true);
    dom.window.document.querySelector("button")!.click();
    expect(dom.window.open).not.toHaveBeenCalled();
    dom.window.close();
  });
  it("stays hidden on a storefront when availability cannot be checked", async () => {
    const dom = page(false, { networkError: true });
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      dom.window.document.querySelector<HTMLElement>(".selfx-tryon-block")!
        .hidden,
    ).toBe(true);
    expect(
      dom.window.document.querySelector<HTMLButtonElement>(
        ".selfx-tryon-button",
      )!.disabled,
    ).toBe(true);
    dom.window.close();
  });
  it("allows an editor retry after an availability request times out", async () => {
    const dom = page(false, { editor: true });
    await new Promise((resolve) => setImmediate(resolve));
    vi.mocked(dom.window.fetch).mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options!.signal!.addEventListener("abort", () =>
            reject(new Error("Timed out")),
          );
        }),
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      dom.window.dispatchEvent(new dom.window.Event("focus"));
      await vi.advanceTimersByTimeAsync(10000);
      expect(
        dom.window.document.querySelector<HTMLElement>(".selfx-tryon-block")!
          .hidden,
      ).toBe(false);
      expect(
        dom.window.document.querySelector<HTMLButtonElement>(
          ".selfx-tryon-retry",
        )!.hidden,
      ).toBe(false);
      vi.mocked(dom.window.fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ available: true }),
      } as Response);
      dom.window.document
        .querySelector<HTMLButtonElement>(".selfx-tryon-retry")!
        .click();
      await vi.advanceTimersByTimeAsync(0);
      expect(
        dom.window.document.querySelector<HTMLButtonElement>(
          ".selfx-tryon-button",
        )!.disabled,
      ).toBe(false);
    } finally {
      dom.window.close();
      vi.useRealTimers();
    }
  });
  it("shows an eligible button and does not install duplicate launch handlers", async () => {
    const dom = page(true);
    await new Promise((resolve) => setImmediate(resolve));
    dom.window.eval(script!);
    expect(
      (dom.window.document.querySelector(".selfx-tryon-block") as HTMLElement)
        .hidden,
    ).toBe(false);
    dom.window.document.querySelector("button")!.click();
    expect(dom.window.open).toHaveBeenCalledOnce();
    expect(vi.mocked(dom.window.open).mock.calls[0]?.[0]).toContain(
      "productId=1001",
    );
    dom.window.close();
  });
});
