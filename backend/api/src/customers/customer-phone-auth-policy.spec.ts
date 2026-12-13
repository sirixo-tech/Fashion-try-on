import "reflect-metadata";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomerAuthService } from "./customer-auth.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { PasswordService } from "../auth/password.service.js";
import type { JwtService } from "@nestjs/jwt";
import type { CustomerIdentityClient } from "./customer-identity.client.js";
import type { MailSettingsService } from "../mail/mail-settings.service.js";
import type { MailOutboxService } from "../mail/mail-outbox.service.js";
import type { MailCrypto } from "../mail/mail-crypto.js";
import type { CustomerPhoneClient } from "./customer-phone.client.js";

describe("Dormant customer phone authentication", () => {
  afterEach(() => vi.unstubAllEnvs());

  function service() {
    vi.stubEnv("SELFX_CUSTOMER_AUTH_ENABLED", "true");
    vi.stubEnv(
      "SELFX_CUSTOMER_JWT_SECRET",
      "customer-phone-policy-test-secret-20261213",
    );
    const phone = { ready: vi.fn().mockReturnValue(true), verify: vi.fn() };
    const db = { $queryRaw: vi.fn(), $transaction: vi.fn() };
    const auth = new CustomerAuthService(
      db as unknown as PrismaService,
      {} as PasswordService,
      {} as JwtService,
      {} as CustomerIdentityClient,
      {} as MailSettingsService,
      {} as MailOutboxService,
      {} as MailCrypto,
      phone as unknown as CustomerPhoneClient,
    );
    return { auth, phone, db };
  }

  it("advertises phone authentication as unavailable even with configured Firebase", () => {
    expect(service().auth.capabilities().providers.phone).toBe(false);
  });

  it.each(["request", "login", "link", "password alias"])(
    "rejects %s before database or Firebase access, including old clients",
    async (method) => {
      const { auth, phone, db } = service();
      const result =
        method === "request"
          ? auth.phoneRequest("+919876543210", "127.0.0.1")
          : method === "login"
            ? auth.phoneLogin("firebase-token", "127.0.0.1", undefined, true)
            : method === "link"
              ? auth.linkPhone(
                  "Bearer existing-session",
                  "firebase-token",
                  "127.0.0.1",
                )
              : auth.login("+919876543210", "password", "127.0.0.1");
      await expect(result).rejects.toMatchObject({
        status: 403,
        response: { error: { code: "CUSTOMER_PHONE_DISABLED" } },
      });
      expect(phone.verify).not.toHaveBeenCalled();
      expect(db.$queryRaw).not.toHaveBeenCalled();
      expect(db.$transaction).not.toHaveBeenCalled();
    },
  );
});
