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
import { CustomerStoreLaunchesController } from "./customer-store-launches.controller.js";
import { CustomerStoreLaunchesService } from "./customer-store-launches.service.js";
import { AuthService } from "../auth/auth.service.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
describe("Merchant launch authorization", () => {
  let app: NestFastifyApplication;
  const store = "01a2548b-fc4d-74a3-8a17-445075ceaea9",
    resourceId = "01a2703e-52a5-74ee-8b24-0873e19dbf3d";
  const auth = { requireAccessUser: vi.fn() },
    rbac = { requireStoreResourcePermission: vi.fn() },
    impersonation = { resolveStoreContext: vi.fn() };
  const launches = { announce: vi.fn(), status: vi.fn() };
  beforeAll(async () => {
    @Module({
      controllers: [CustomerStoreLaunchesController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: StoreRbacService, useValue: rbac },
        { provide: StoreImpersonationService, useValue: impersonation },
        { provide: CustomerStoreLaunchesService, useValue: launches },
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
    auth.requireAccessUser.mockResolvedValue({
      id: "actual-actor",
      authSessionId: "session",
    });
    launches.announce.mockResolvedValue({ announced: true });
    launches.status.mockResolvedValue({ announced: false });
  });
  afterAll(async () => {
    await app.close();
  });
  it.each([
    ["PRODUCT", "products.manage"],
    ["COLLECTION", "stores.update"],
  ] as const)(
    "checks Store permission and records the actual actor for %s",
    async (kind, permission) => {
      const res = await app.inject({
        method: "POST",
        url: `/api/v1/admin/stores/${store}/customer-launches`,
        payload: { kind, resourceId },
      });
      expect(res.statusCode).toBe(201);
      expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
        "actual-actor",
        store,
        permission,
        "session",
      );
      expect(impersonation.resolveStoreContext).toHaveBeenCalledWith(
        "actual-actor",
        store,
        "session",
      );
      expect(launches.announce).toHaveBeenCalledWith(store, "actual-actor", {
        kind,
        resourceId,
      });
    },
  );
  it("rejects unauthorized Store access before creating any launch", async () => {
    rbac.requireStoreResourcePermission.mockRejectedValue(
      new ApiErrorException(403, "FORBIDDEN", "Unavailable"),
    );
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/admin/stores/${store}/customer-launches`,
          payload: { kind: "PRODUCT", resourceId },
        })
      ).statusCode,
    ).toBe(403);
    expect(launches.announce).not.toHaveBeenCalled();
  });
  it.each([
    { kind: "OTHER", resourceId },
    { kind: "PRODUCT", resourceId: "bad" },
    { kind: "PRODUCT", resourceId, organizationId: "other" },
  ])("validates the launch body", async (payload) => {
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/admin/stores/${store}/customer-launches`,
          payload,
        })
      ).statusCode,
    ).toBe(400);
    expect(launches.announce).not.toHaveBeenCalled();
  });
  it("keeps launch status private", async () => {
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/admin/stores/${store}/customer-launches?kind=PRODUCT&resourceId=${resourceId}`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
  });
});
