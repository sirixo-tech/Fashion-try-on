import "reflect-metadata";
import { expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import type { ObjectStorageService } from "../storage/object-storage.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";

const productId = "01a2548b-fc4d-74a3-8a17-445075ceaea9";

it.each([
  [
    "https://shop.example.com/products/linen-shirt",
    "https://shop.example.com/products/linen-shirt",
  ],
  ["http://shop.example.com/products/linen-shirt", null],
  ["javascript:alert(1)", null],
  [null, null],
])(
  "returns a safe customer purchase link for %s",
  async (productUrl, expected) => {
    const service = new CustomerDiscoveryService(
      {
        $queryRaw: async () => [
          {
            id: productId,
            name: "Linen shirt",
            description: null,
            audience: "MEN",
            store_id: "01a2548b-fc4d-74a3-8a17-445075ceaea8",
            store_name: "Linen House",
            product_vertical: "GARMENT",
            vto_enabled: true,
            category_active: true,
            image_url: "https://images.example.com/linen-shirt.webp",
            image_storage_key: null,
            product_url: productUrl,
            price_currency: null,
            price_amount_cents: null,
            minimum_price: null,
            maximum_price: null,
            externally_managed: false,
            external_prices: {
              count: 0,
              valid: 0,
              currencies: 0,
              currency: null,
              minimum: null,
              maximum: null,
            },
            source_metadata: null,
          },
        ],
      } as unknown as PrismaService,
      {} as ObjectStorageService,
      { read: vi.fn().mockResolvedValue({ faviconUrl: "https://assets.example.com/store-favicon.png" }) } as never,
    );

    const product = await service.product(productId);
    expect(product.productUrl).toBe(expected);
    expect(product.tryOnAvailable).toBe(true);
    expect(product.store?.faviconUrl).toBe("https://assets.example.com/store-favicon.png");
  },
);
