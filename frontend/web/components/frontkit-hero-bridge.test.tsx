// @vitest-environment node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-expect-error jsdom is installed without its optional TypeScript declarations.
import { JSDOM, VirtualConsole } from "jsdom";
import { describe, expect, it, vi } from "vitest";

const html = readFileSync(
  resolve(process.cwd(), "public/storefront/frontkit/index.html"),
  "utf8",
);

function createHero() {
  const errors: Error[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error: Error) => errors.push(error));
  const dom = new JSDOM(html, {
    url: "http://localhost:3002/storefront/frontkit/index.html",
    runScripts: "dangerously",
    virtualConsole,
    beforeParse(window: Window & typeof globalThis) {
      window.matchMedia = (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener() {},
        }) as unknown as MediaQueryList;
      window.Element.prototype.animate = () =>
        ({ currentTime: 0 }) as Animation;
      (window.Element.prototype as SVGPathElement).getTotalLength = () => 100;
      window.requestAnimationFrame = () => 0;
    },
  });
  return { dom, errors };
}

describe("Frontkit hero settings bridge", () => {
  it("applies Store settings without replacing the original carousel", () => {
    const { dom, errors } = createHero();
    const { window }: { window: Window & typeof globalThis } = dom;
    expect(window.document.querySelectorAll(".video-card")).toHaveLength(10);
    window.dispatchEvent(
      new window.MessageEvent("message", {
        origin: window.location.origin,
        source: window,
        data: {
          type: "frontkit:hero-settings",
          storeName: "Store A",
          settings: {
            logoUrl: "http://127.0.0.1:9335/logo.png",
            backgroundColor: "#112233",
            accentColor: "#445566",
            softColor: "#778899",
            fontPair: "FIGTREE_MANROPE",
            badgeText: "New collection",
            headlineFirst: "Find your style",
            headlineSecond: "made for every day",
            ctaText: "Explore",
            carouselImageUrls: [
              "https://example.com/look.jpg",
              ...Array(9).fill(""),
            ],
          },
        },
      }),
    );
    expect(window.document.querySelector("#headline-line-1")?.textContent).toBe(
      "Find your style",
    );
    expect(
      Array.from(window.document.querySelectorAll(".mobile-headline span")).map(
        (element) => element.textContent,
      ),
    ).toEqual(["Find your style", "made for", "every day"]);
    expect(
      window.document.querySelector(".brand-logo")?.getAttribute("src"),
    ).toBe("http://127.0.0.1:9335/logo.png");
    expect(window.document.querySelector(".brand-name")?.textContent).toBe(
      "Store A",
    );
    expect(window.document.querySelector('a[href^="/login"]')).toBeNull();
    expect(window.document.querySelector('a[href="/signup"]')).toBeNull();
    expect(
      window.document.querySelector(".card-image")?.getAttribute("src"),
    ).toBe("https://example.com/look.jpg");
    expect(
      window.document.documentElement.style.getPropertyValue("--paper"),
    ).toBe("#112233");
    expect(
      window.document.documentElement.style.getPropertyValue("--body-font"),
    ).toBe('"Figtree", sans-serif');
    expect(errors).toEqual([]);
    window.close();
  });

  it("ignores settings from another origin", () => {
    const { dom, errors } = createHero();
    const { window }: { window: Window & typeof globalThis } = dom;
    window.dispatchEvent(
      new window.MessageEvent("message", {
        origin: "https://other.example",
        source: window,
        data: {
          type: "frontkit:hero-settings",
          settings: { headlineFirst: "Changed" },
        },
      }),
    );
    expect(window.document.querySelector("#headline-line-1")?.textContent).toBe(
      "The new edit",
    );
    expect(errors).toEqual([]);
    window.close();
  });

  it("sends Store navigation to the parent preview", () => {
    const { dom, errors } = createHero();
    const { window }: { window: Window & typeof globalThis } = dom;
    const postMessage = vi.spyOn(window, "postMessage");
    const link = window.document.querySelector(
      'a[data-storefront-target="storefront-products"]',
    );
    link?.dispatchEvent(
      new window.MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    expect(postMessage).toHaveBeenCalledWith(
      { type: "frontkit:navigate", target: "storefront-products" },
      window.location.origin,
    );
    expect(errors).toEqual([]);
    window.close();
  });
});
