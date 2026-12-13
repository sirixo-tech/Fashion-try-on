import "reflect-metadata";
import {
  beforeAll,
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { CustomerDiscoveryController } from "./customer-discovery.controller.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";
import { CustomerAuthService } from "./customer-auth.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { CustomerCatalogActionsService } from "./customer-catalog-actions.service.js";

describe("Customer discovery HTTP boundary", () => {
  let app: NestFastifyApplication;
  const auth = { requireCustomer: vi.fn() };
  const discovery = { list: vi.fn(), product: vi.fn(), store: vi.fn() };
  const actions = { following: vi.fn(), follow: vi.fn(), unfollow: vi.fn() };
  beforeAll(async () => {
    @Module({
      controllers: [CustomerDiscoveryController],
      providers: [
        { provide: CustomerAuthService, useValue: auth },
        { provide: CustomerDiscoveryService, useValue: discovery },
        { provide: CustomerCatalogActionsService, useValue: actions },
      ],
    })
    class TestModule {}
    app = await NestFactory.create<NestFastifyApplication>(
      TestModule,
      new FastifyAdapter(),
      { logger: false },
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  beforeEach(() => {
    vi.resetAllMocks();
    auth.requireCustomer.mockResolvedValue({ customer: { id: "customer" } });
    discovery.list.mockResolvedValue({
      data: [],
      source: "STORE",
      nextCursor: null,
    });
  });
  afterAll(async () => {
    await app.close();
  });
  it.each(["PUT", "DELETE"] as const)(
    "requires customer authentication for %s follow",
    async (method) => {
      auth.requireCustomer.mockRejectedValue(
        new ApiErrorException(401, "CUSTOMER_UNAUTHORIZED", "Sign in again."),
      );
      const response = await app.inject({
        method,
        url: "/api/v1/customer/discovery/stores/01a2548b-fc4d-74a3-8a17-445075ceaea9/follow",
      });
      expect(response.statusCode).toBe(401);
      expect(actions.follow).not.toHaveBeenCalled();
      expect(actions.unfollow).not.toHaveBeenCalled();
    },
  );
  it("takes follow ownership from the session and validates Store IDs", async () => {
    const store = "01a2548b-fc4d-74a3-8a17-445075ceaea9";
    actions.follow.mockResolvedValue({ storeId: store, following: true });
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/customer/discovery/stores/${store}/follow`,
        })
      ).statusCode,
    ).toBe(200);
    expect(actions.follow).toHaveBeenCalledWith("customer", store);
    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/customer/discovery/stores/bad/follow",
        })
      ).statusCode,
    ).toBe(400);
    actions.following.mockResolvedValue({ storeIds: [store] });
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/customer/discovery/following",
        })
      ).json(),
    ).toEqual({ storeIds: [store] });
    expect(actions.following).toHaveBeenCalledWith("customer");
  });
  it.each([
    "products",
    "products/garment",
    "following",
    "stores/01a2548b-fc4d-74a3-8a17-445075ceaea9",
  ])("requires a customer session for %s", async (path) => {
    auth.requireCustomer.mockRejectedValue(
      new ApiErrorException(401, "CUSTOMER_UNAUTHORIZED", "Sign in again."),
    );
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/v1/customer/discovery/${path}`,
        })
      ).statusCode,
    ).toBe(401);
    expect(discovery.list).not.toHaveBeenCalled();
    expect(discovery.product).not.toHaveBeenCalled();
    expect(discovery.store).not.toHaveBeenCalled();
  });
  it.each([
    "limit=101",
    "limit=0",
    "limit=1.5",
    "audience=KIDS",
    "sort=random",
    "storeId=bad",
    "search=" + "a".repeat(121),
    "organizationId=untrusted",
  ])("rejects invalid input %s", async (query) => {
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/v1/customer/discovery/products?${query}`,
        })
      ).statusCode,
    ).toBe(400);
    expect(discovery.list).not.toHaveBeenCalled();
  });
  it("passes validated filters and disables response caching", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customer/discovery/products?audience=MEN&limit=20&sort=NAME_ASC",
      headers: { authorization: "Bearer synthetic" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(auth.requireCustomer).toHaveBeenCalledWith("Bearer synthetic");
    expect(discovery.list).toHaveBeenCalledWith({
      audience: "MEN",
      limit: 20,
      sort: "NAME_ASC",
    });
  });
});
