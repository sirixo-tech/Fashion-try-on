import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import multipart from "@fastify/multipart";
import {
  beforeAll,
  afterAll,
  beforeEach,
  describe,
  it,
  expect,
  vi,
} from "vitest";
import {
  BrandingController,
  PublicBrandingController,
} from "./branding.controller.js";
import { BrandingService } from "./branding.service.js";
import { AuthService } from "../auth/auth.service.js";
import { PlatformAuthorizationService } from "./platform-authorization.service.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
describe("Branding HTTP contract", () => {
  let app: NestFastifyApplication;
  const branding = {
    read: vi.fn(async () => ({ logoUrl: null, customLogo: false })),
    save: vi.fn(async (_input: unknown) => ({
      logoUrl: "https://assets.test/logo.webp",
      customLogo: true,
    })),
  };
  const id = "12345678-1234-4234-8234-123456789abc";
  beforeAll(async () => {
    @Module({
      controllers: [BrandingController, PublicBrandingController],
      providers: [
        { provide: BrandingService, useValue: branding },
        {
          provide: AuthService,
          useValue: {
            requireAccessUser: async (header: string) => {
              if (header !== "Bearer admin")
                throw new ApiErrorException(
                  401,
                  "AUTH_UNAUTHORIZED",
                  "Sign in.",
                );
              return { id: "actor", authSessionId: "session" };
            },
          },
        },
        {
          provide: PlatformAuthorizationService,
          useValue: { isSuperadmin: async () => true },
        },
        {
          provide: StoreImpersonationService,
          useValue: { resolveStoreContext: async () => ({}) },
        },
        {
          provide: StoreRbacService,
          useValue: { requireStoreResourcePermission: async () => ({}) },
        },
      ],
    })
    class TestModule {}
    app = await NestFactory.create<NestFastifyApplication>(
      TestModule,
      new FastifyAdapter(),
      { logger: false, abortOnError: false },
    );
    await app.register(multipart);
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => vi.clearAllMocks());
  it("serves mobile branding before authentication and rejects invalid Store IDs", async () => {
    const request = app.getHttpAdapter().getInstance();
    expect(
      (
        await request.inject({
          method: "GET",
          url: "/api/v1/customer/app/branding",
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await request.inject({
          method: "GET",
          url: "/api/v1/branding?storeId=invalid",
        })
      ).statusCode,
    ).toBe(400);
  });
  it("requires a staff session for logo mutations", async () => {
    expect(
      (
        await app
          .getHttpAdapter()
          .getInstance()
          .inject({ method: "DELETE", url: "/api/v1/admin/branding" })
      ).statusCode,
    ).toBe(401);
    expect(branding.save).not.toHaveBeenCalled();
  });
  it("accepts multipart upload and passes bytes, scoped Store and actual actor", async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: "POST",
        url: "/api/v1/admin/branding?storeId=" + id,
        headers: {
          authorization: "Bearer admin",
          "content-type": "multipart/form-data; boundary=branding-test",
        },
        payload: Buffer.from(
          '--branding-test\r\nContent-Disposition: form-data; name="logo"; filename="logo.png"\r\nContent-Type: image/png\r\n\r\npng-data\r\n--branding-test--\r\n',
        ),
      });
    expect(response.statusCode, response.body).toBe(201);
    expect(branding.save.mock.calls[0]?.[0]).toMatchObject({
      actorId: "actor",
      storeId: id,
      mime: "image/png",
      bytes: Buffer.from("png-data"),
    });
  });
});
