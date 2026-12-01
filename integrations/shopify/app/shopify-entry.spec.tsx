import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock("./shopify.server", () => ({ login: mocks.login }));

import Home, { loader as homeLoader } from "./routes/_index/route";
import Login, {
  action,
  loader as loginLoader,
} from "./routes/auth.login/route";

describe("Shopify-owned app entry", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([Home, Login])(
    "shows finished opening guidance without a manual shop form",
    (Component) => {
      const html = renderToStaticMarkup(<Component />);
      expect(html).toContain("SelfX Virtual Try-On");
      expect(html).toContain("Shopify Admin");
      expect(html).toContain('href="https://admin.shopify.com"');
      expect(html).not.toMatch(
        /<form|<input|<s-text-field|name="shop"|\[your app\]|Product feature/,
      );
    },
  );

  it("keeps Shopify's complete launch context when forwarding to the embedded app", async () => {
    const query =
      "shop=merchant.myshopify.com&host=shopify-host&embedded=1&hmac=signed-context";
    await expect(
      homeLoader({
        request: new Request(`https://app.test/?${query}`),
      } as never),
    ).rejects.toMatchObject({ status: 302, headers: expect.any(Headers) });
    try {
      await homeLoader({
        request: new Request(`https://app.test/?${query}`),
      } as never);
    } catch (response) {
      expect((response as Response).headers.get("Location")).toBe(
        `/app?${query}`,
      );
    }
  });

  it.each([homeLoader, loginLoader])(
    "does not initiate authentication for a direct visit without Shopify context",
    async (loader) => {
      await loader({
        request: new Request("https://app.test/auth/login"),
      } as never);
      expect(mocks.login).not.toHaveBeenCalled();
    },
  );

  it.each(["GET", "POST"])(
    "preserves the SDK's automatic %s authentication redirect",
    async (method) => {
      const response = new Response(null, {
        status: 302,
        headers: {
          Location:
            "https://admin.shopify.com/store/merchant/oauth/install?client_id=app",
        },
      });
      mocks.login.mockRejectedValue(response);
      const request = new Request(
        "https://app.test/auth/login?shop=merchant.myshopify.com&host=shopify-host",
        { method },
      );
      await expect(
        (method === "GET" ? loginLoader : action)({ request } as never),
      ).rejects.toBe(response);
      expect(mocks.login).toHaveBeenCalledExactlyOnceWith(request);
    },
  );

  it("does not accept the removed manual domain form as an installation entry point", async () => {
    await action({
      request: new Request("https://app.test/auth/login", {
        method: "POST",
        body: new URLSearchParams({ shop: "merchant.myshopify.com" }),
      }),
    } as never);
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it("returns opening guidance when the SDK rejects invalid shop context", async () => {
    mocks.login.mockResolvedValue({ shop: "INVALID_SHOP" });
    await expect(
      loginLoader({
        request: new Request("https://app.test/auth/login?shop=invalid"),
      } as never),
    ).resolves.toBeNull();
  });
});
