import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Prisma, type KioskTryOnRun, type TryOnAsset } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { ApiErrorException } from "../common/api-error.exception.js";
import { inlineTryOnResult } from "../common/inline-try-on-result.js";
import { validateTechnicalImageBuffer } from "../common/image-validation.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  DEFAULT_STARTER_PLAN_CODE,
  DEFAULT_TRIAL_CREDITS,
} from "../entitlements/default-trial.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { lockBillingSubscription } from "../entitlements/postpaid-billing.js";
import { CatalogService } from "../catalog/catalog.service.js";
import { DEMO_PRODUCTS, demoImage } from "./customer-demo-catalog.js";
import {
  ObjectStorageService,
  loadObjectStorageConfig,
} from "../storage/object-storage.js";
import { TryOnExecutionService } from "../try-on/try-on-execution.service.js";
import { TryOnSessionService } from "../try-on/try-on-session.service.js";
import { isValidEan13 } from "../stores/ean13.js";
import { recordCustomerLookNotification } from "./customer-notifications.service.js";
import {
  decryptProviderSecret,
  encryptProviderSecret,
} from "../integrations/provider-secret-cipher.js";
import {
  customerNotificationCopy,
  CUSTOMER_TRANSLATION_VERSION,
} from "./customer-notification-copy.js";
import {
  CUSTOMER_LANGUAGES,
  type CustomerLanguage,
} from "./customer-languages.js";
import {
  validateTryOnLabUploadedImage,
  type CreateTryOnLabRunPayload,
} from "../try-on-lab/try-on-lab-multipart.js";

const DAY = 86400000;
export const CUSTOMER_PHOTO_CONSENT_VERSION = "2026-10-26";
export const CUSTOMER_PHOTO_CONSENT =
  "I allow SelfX to upload and process the photos I choose for virtual Try-On. Original photos and outfit captures expire within 7 days. Generated results expire within 30 days. I can delete my photos and results earlier.";
export const CUSTOMER_STORE_CONSENT =
  "In this Store session, only eligible Store products can be tried on. The Store pays and can view the generated result; my original person photo remains private. My personal credits will not be used as a fallback.";
const terminal = ["COMPLETED", "FAILED"];
type Tx = Prisma.TransactionClient;
type Principal = { id: string; securityVersion: number };
type CustomerBarcodeLookupRow = {
  product_id: string;
  product_name: string;
  product_barcode: string;
  product_description: string | null;
  store_name: string;
  store_id: string;
  price_amount_cents: number | null;
  price_currency: string | null;
  image_url: string | null;
  image_storage_key: string | null;
  image_content_type: string | null;
  image_width: number | null;
  image_height: number | null;
  garment_intent: string;
  garment_category: string;
  garment_photo_type: string;
  product_active: boolean;
  product_vto_enabled: boolean;
};

export type CustomerBarcodeLookupResponse = {
  product: {
    id: string;
    name: string;
    description: string | null;
    barcode: string;
    scannedBarcode: string;
    garmentIntent: string;
    garmentCategory: string;
    garmentPhotoType: string;
    tryOnAvailable: boolean;
    image: {
      url: string | null;
      contentType: string | null;
      width: number | null;
      height: number | null;
    };
  };
  store: { id: string; name: string };
  price: { amountCents: number; currency: string | null } | null;
};

export function personalTrialBalance(account: {
  trialCredits: number;
  usedCredits: number;
  reservedCredits: number;
}) {
  return {
    granted: account.trialCredits,
    used: account.usedCredits,
    reserved: account.reservedCredits,
    remaining: Math.max(
      0,
      account.trialCredits - account.usedCredits - account.reservedCredits,
    ),
  };
}
export function parseStoreQr(value: string): string {
  const raw = value.trim();
  let token = raw;
  if (raw.startsWith("selfx://")) {
    let uri: URL;
    try {
      uri = new URL(raw);
    } catch {
      fail("STORE_QR_INVALID", "Scan a SelfX Store QR code.");
    }
    if (
      uri.hostname !== "store" ||
      uri.port ||
      uri.searchParams.size !== 1 ||
      uri.searchParams.getAll("token").length !== 1 ||
      (uri.pathname && uri.pathname !== "/") ||
      uri.hash ||
      uri.username ||
      uri.password
    )
      fail("STORE_QR_INVALID", "Scan a SelfX Store QR code.");
    token = uri.searchParams.get("token") ?? "";
  }
  if (!/^[A-Za-z0-9_-]{43}$/.test(token))
    fail("STORE_QR_INVALID", "Scan a SelfX Store QR code.");
  return token;
}
const STORE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newStoreAccessCode() {
  return [...randomBytes(8)]
    .map((byte) => STORE_CODE_ALPHABET[byte & 31])
    .join("");
}
function parseStoreAccess(value: string): { token?: string; code?: string } {
  const raw = value.trim();
  if (/^[A-Za-z0-9]{8}$/.test(raw)) return { code: raw.toUpperCase() };
  if (raw.startsWith("selfx://")) {
    let uri: URL;
    try {
      uri = new URL(raw);
    } catch {
      fail("STORE_QR_INVALID", "Enter a valid Store code or scan its QR.");
    }
    if (
      uri.hostname !== "store" ||
      uri.port ||
      (uri.pathname && uri.pathname !== "/") ||
      uri.hash ||
      uri.username ||
      uri.password ||
      uri.searchParams.size !== 1
    )
      fail("STORE_QR_INVALID", "Enter a valid Store code or scan its QR.");
    if (uri.searchParams.has("code")) {
      const values = uri.searchParams.getAll("code");
      if (values.length !== 1 || !/^[A-Za-z0-9]{8}$/.test(values[0] ?? ""))
        fail("STORE_QR_INVALID", "Enter a valid Store code or scan its QR.");
      return { code: values[0]!.toUpperCase() };
    }
  }
  return { token: parseStoreQr(raw) };
}
function digest(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}
function digestStoreCode(value: string) {
  const lookupKey = createHmac("sha256", storeQrEncryptionKey())
    .update("SelfX Store QR lookup key v1")
    .digest();
  return createHmac("sha256", lookupKey).update(value).digest("hex");
}
function storeQrEncryptionKey() {
  const key = Buffer.from(
    process.env.SELFX_INTEGRATION_ENCRYPTION_KEY?.trim() ?? "",
    "base64",
  );
  if (key.length !== 32)
    fail(
      "STORE_QR_CONFIGURATION_UNAVAILABLE",
      "Store QR code display is temporarily unavailable.",
      503,
    );
  return key;
}
function fail(code: string, message: string, status = 400): never {
  throw new ApiErrorException(status, code, message);
}

@Injectable()
export class CustomerExperienceService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(CustomerExperienceService.name);
  private timer?: ReturnType<typeof setInterval>;
  private cleaning = false;
  constructor(
    private readonly db: PrismaService,
    private readonly sessions: TryOnSessionService,
    private readonly execution: TryOnExecutionService,
    private readonly storage: ObjectStorageService,
    private readonly entitlements: EntitlementsService,
    private readonly catalog: CatalogService,
  ) {}

  onModuleInit() {
    if (process.env.SELFX_CUSTOMER_AUTH_ENABLED !== "true") return;
    this.timer = setInterval(
      () =>
        void this.cleanup().catch(() =>
          this.logger.warn({ event: "customer_media_cleanup_retry" }),
        ),
      60000,
    );
    this.timer.unref();
    void this.cleanup().catch(() =>
      this.logger.warn({ event: "customer_media_cleanup_pending" }),
    );
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async available() {
    if (process.env.SELFX_CUSTOMER_AUTH_ENABLED !== "true") return false;
    try {
      const config = loadObjectStorageConfig();
      if (
        ![
          config.endpoint,
          config.bucket,
          config.accessKeyId,
          config.secretAccessKey,
          config.region,
        ].every(Boolean)
      )
        return false;
      this.execution.assertConfigured();
      const rows = await this.db.$queryRaw<
        Array<{ ready: boolean }>
      >`SELECT to_regclass('public.customer_credit_accounts') IS NOT NULL AS ready`;
      return rows[0]?.ready === true;
    } catch {
      return false;
    }
  }

  private async lockCustomer(tx: Tx, customer: Principal) {
    await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customer.id}::uuid FOR UPDATE`;
    const current = await tx.customer.findUnique({
      where: { id: customer.id },
    });
    if (
      !current ||
      current.status !== "ACTIVE" ||
      current.securityVersion !== customer.securityVersion
    )
      fail("CUSTOMER_SESSION_INVALID", "Sign in again to continue.", 401);
    return current;
  }
  private async account(tx: Tx, customerId: string) {
    const plan = await tx.pricingPlan.findUnique({
      where: { code: DEFAULT_STARTER_PLAN_CODE },
      select: { trialCredits: true },
    });
    return tx.customerCreditAccount.upsert({
      where: { customerId },
      update: {},
      create: {
        customerId,
        trialCredits: plan?.trialCredits ?? DEFAULT_TRIAL_CREDITS,
        trialPlanCode: DEFAULT_STARTER_PLAN_CODE,
      },
    });
  }
  async summary(customer: Principal) {
    const account = await this.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, customer);
      return this.account(tx, customer.id);
    });
    const [generationAvailable, saved, pending, grants] = await Promise.all([
      this.available(),
      this.db.tryOnLook.count({
        where: {
          session: { customerId: customer.id },
          expiresAt: { gt: new Date() },
          resultAsset: { deletedAt: null, readyAt: { not: null } },
        },
      }),
      this.db.kioskTryOnRun.findFirst({
        where: {
          customerId: customer.id,
          status: { in: ["QUEUED", "PROCESSING"] },
        },
        select: { id: true },
      }),
      this.db.customerPaidCreditGrant.findMany({
        where: {
          customerId: customer.id,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { credits: true, usedCredits: true, reservedCredits: true },
      }),
    ]);
    const paid = {
      granted: grants.reduce((n, grant) => n + grant.credits, 0),
      used: grants.reduce((n, grant) => n + grant.usedCredits, 0),
      reserved: grants.reduce((n, grant) => n + grant.reservedCredits, 0),
      remaining: grants.reduce(
        (n, grant) =>
          n + grant.credits - grant.usedCredits - grant.reservedCredits,
        0,
      ),
    };
    return {
      generationAvailable,
      consentVersion: CUSTOMER_PHOTO_CONSENT_VERSION,
      consentStatement: CUSTOMER_PHOTO_CONSENT,
      storeConsentStatement: CUSTOMER_STORE_CONSENT,
      trial: personalTrialBalance(account),
      paid,
      personalCreditsRemaining:
        personalTrialBalance(account).remaining + paid.remaining,
      plan: { kind: "FREE_TRIAL", name: "Free trial", paid: false },
      saved,
      pendingRunId: pending?.id ?? null,
      resultRetentionDays: 30,
      inputRetentionDays: 7,
    };
  }

  async createSession(
    customer: Principal,
    input: {
      consentAccepted?: boolean;
      consentVersion?: string;
      consentLanguage?: string;
      storeVisitId?: string;
    },
  ) {
    const explicitPhotoConsent =
      input.consentAccepted !== undefined || input.consentVersion !== undefined;
    if (
      explicitPhotoConsent &&
      (input.consentAccepted !== true ||
        input.consentVersion !== CUSTOMER_PHOTO_CONSENT_VERSION)
    )
      fail(
        "CUSTOMER_PHOTO_CONSENT_REQUIRED",
        "Read and accept photo processing consent before choosing photos.",
      );
    if (!(await this.available()))
      fail(
        "CUSTOMER_GENERATION_UNAVAILABLE",
        "SelfX Try-On is temporarily unavailable. Please try again later.",
        503,
      );
    const visit = input.storeVisitId
      ? await this.requireVisit(customer.id, input.storeVisitId)
      : null;
    const language = CUSTOMER_LANGUAGES.includes(
      input.consentLanguage as CustomerLanguage,
    )
      ? input.consentLanguage!
      : "en";
    const copy = customerNotificationCopy(language);
    const consent = await this.db.$transaction(async (tx) => {
      const current = await this.lockCustomer(tx, customer);
      if (!current.termsVersion || !current.termsAcceptedAt)
        fail(
          "CUSTOMER_TERMS_REQUIRED",
          "Accept the Terms and Privacy Policy when signing in.",
        );
      // Keep legacy sheet records unchanged. New apps reference the account's
      // existing policy acceptance, including its original date; they do not
      // claim the customer has accepted a new photo sheet or a translation.
      const policyStatement =
        `Consent basis: previously accepted Terms and Privacy Policy.\n` +
        `Terms version: ${current.termsVersion}\n` +
        `Terms accepted at: ${current.termsAcceptedAt.toISOString()}\n\n` +
        "SelfX uploads and processes the photos the customer chooses for virtual Try-On. " +
        "Original photos and outfit captures expire within 7 days. " +
        "Mobile generated results expire within 30 days. Photos and results can be deleted earlier." +
        (visit
          ? " In this Store-sponsored Try-On, only eligible Store products can be tried on. The Store pays and can view the generated result; the original person photo remains private. Personal credits are not used as a fallback."
          : "");
      return tx.customerPhotoConsent.create({
        data: {
          id: createSelfxId(),
          customerId: customer.id,
          storeVisitId: visit?.id,
          sponsoringStoreId: visit?.qr.organizationId,
          version: explicitPhotoConsent
            ? CUSTOMER_PHOTO_CONSENT_VERSION
            : current.termsVersion,
          statement: explicitPhotoConsent
            ? CUSTOMER_PHOTO_CONSENT +
              (visit ? ` ${CUSTOMER_STORE_CONSENT}` : "") +
              `\n\nPresentation language: ${language}\nTranslation version: ${CUSTOMER_TRANSLATION_VERSION}\n${copy.photoConsent}${visit ? ` ${copy.storeConsent}` : ""}`
            : policyStatement,
          ...(explicitPhotoConsent
            ? {}
            : { acceptedAt: current.termsAcceptedAt }),
          merchantResultAccess: Boolean(visit),
        },
      });
    });
    const session = await this.sessions.createSession({
      customerId: customer.id,
      customerConsentId: consent.id,
      customerStoreVisitId: visit?.id,
      assignmentScope: visit ? "ORGANIZATION" : "PLATFORM",
      organizationId: visit?.qr.organizationId ?? null,
      storeId: null,
      expiresAt: new Date(Date.now() + 30 * DAY),
    });
    return {
      id: session.id,
      expiresAt: session.expiresAt.toISOString(),
      payer: visit ? "STORE" : "PERSONAL",
      store: visit
        ? { id: visit.qr.organizationId, name: visit.qr.organization.name }
        : null,
    };
  }
  private async ownSession(customerId: string, id: string) {
    const session = await this.db.tryOnSession.findFirst({
      where: {
        id,
        customerId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
        customerConsent: { withdrawnAt: null },
      },
      include: { customerConsent: true },
    });
    if (!session)
      fail(
        "CUSTOMER_SESSION_NOT_FOUND",
        "Start a new Try-On before choosing photos.",
        404,
      );
    return session;
  }
  async upload(
    customer: Principal,
    sessionId: string,
    purpose: "PERSON" | "GARMENT",
    body: Buffer,
    mimeType: string,
  ) {
    const session = await this.ownSession(customer.id, sessionId);
    if (session.customerStoreVisitId && purpose === "GARMENT")
      fail(
        "STORE_PRODUCT_REQUIRED",
        "Choose an eligible product from this Store.",
      );
    const image = validateTryOnLabUploadedImage(
      purpose === "PERSON" ? "personImage" : "garmentImage",
      "photo",
      mimeType,
      body,
    );
    const metadata = validateTechnicalImageBuffer({
      buffer: body,
      declaredContentType: mimeType,
      maxBytes: 16 * 1024 * 1024,
    });
    const storageKey = `customer-mobile/inputs/${customer.id}/${session.id}/${createSelfxId()}`;
    const storageInput = {
      sessionId,
      customerId: customer.id,
      storageKey,
      contentType: image.mimeType,
      sizeBytes: body.length,
      width: metadata.width,
      height: metadata.height,
      readyAt: null,
      expiresAt: new Date(Date.now() + 7 * DAY),
    };
    const asset =
      purpose === "PERSON"
        ? await this.sessions.attachPersonAsset(storageInput)
        : await this.sessions.attachGarmentAsset(storageInput);
    try {
      await this.storage.putObject({
        key: storageKey,
        contentType: image.mimeType,
        body,
        timeoutMs: 60000,
      });
      const updated = await this.db.tryOnAsset.updateMany({
        where: {
          id: asset.id,
          deletedAt: null,
          session: { customerId: customer.id, customer: { status: "ACTIVE" } },
        },
        data: { readyAt: new Date() },
      });
      if (!updated.count) throw new Error("Upload was cancelled");
      return this.assetDto({ ...asset, readyAt: new Date() });
    } catch {
      await this.db.tryOnAsset.update({
        where: { id: asset.id },
        data: {
          deletedAt: new Date(),
          expiresAt: new Date(),
          storageDeletedAt: null,
        },
      });
      fail(
        "CUSTOMER_UPLOAD_FAILED",
        "Your photo could not be uploaded. Please try again.",
        503,
      );
    }
  }
  async useDemo(
    customer: Principal,
    sessionId: string,
    purpose: "PERSON" | "GARMENT",
    demoId: string,
  ) {
    const session = await this.ownSession(customer.id, sessionId);
    if (session.customerStoreVisitId && purpose === "GARMENT")
      fail(
        "STORE_PRODUCT_REQUIRED",
        "Choose an eligible product from this Store.",
      );
    const body = await demoImage(purpose, demoId);
    // Use the same consented, owned, seven-day input path as ordinary photos.
    return this.upload(customer, sessionId, purpose, body, "image/webp");
  }
  private assetDto(asset: TryOnAsset | null) {
    if (
      !asset ||
      asset.deletedAt ||
      !asset.readyAt ||
      asset.expiresAt <= new Date()
    )
      return null;
    const ttl = Math.min(
      60,
      Math.floor((asset.expiresAt.getTime() - Date.now()) / 1000),
    );
    if (ttl < 1) return null;
    return {
      id: asset.id,
      url: this.storage.createReadUrl({
        key: asset.storageKey,
        expiresInSeconds: ttl,
      }),
      expiresAt: asset.expiresAt.toISOString(),
      width: asset.width,
      height: asset.height,
    };
  }
  async getAsset(customerId: string, id: string) {
    const asset = await this.db.tryOnAsset.findFirst({
      where: {
        id,
        session: { customerId },
        deletedAt: null,
        readyAt: { not: null },
        expiresAt: { gt: new Date() },
      },
    });
    if (!asset)
      fail(
        "CUSTOMER_PHOTO_NOT_FOUND",
        "This photo has expired or was deleted.",
        404,
      );
    return this.assetDto(asset);
  }
  async downloadResult(customerId: string, id: string) {
    const asset = await this.db.tryOnAsset.findFirst({
      where: {
        id,
        purpose: "RESULT",
        session: { customerId },
        deletedAt: null,
        readyAt: { not: null },
        expiresAt: { gt: new Date() },
      },
    });
    if (!asset)
      fail(
        "CUSTOMER_PHOTO_NOT_FOUND",
        "This result has expired or was deleted.",
        404,
      );
    const body = await this.storage.readObject(
      asset.storageKey,
      20 * 1024 * 1024,
      60000,
    );
    return {
      body,
      contentType: asset.contentType ?? "image/png",
      extension:
        asset.contentType === "image/jpeg"
          ? "jpg"
          : asset.contentType === "image/webp"
            ? "webp"
            : "png",
    };
  }

  async createRun(
    customer: Principal,
    input: {
      sessionId: string;
      clientRequestId: string;
      personAssetId: string;
      garmentAssetId?: string;
      productId?: string;
    },
  ) {
    const fingerprint = digest(
      JSON.stringify([
        input.sessionId,
        input.personAssetId,
        input.garmentAssetId ?? null,
        input.productId ?? null,
      ]),
    );
    const existing = await this.db.kioskTryOnRun.findUnique({
      where: {
        customerId_clientRequestId: {
          customerId: customer.id,
          clientRequestId: input.clientRequestId,
        },
      },
    });
    if (existing) {
      if (existing.customerRequestFingerprint !== fingerprint)
        fail(
          "CUSTOMER_REQUEST_CONFLICT",
          "Start a new Try-On for different photos.",
          409,
        );
      return this.getRun(customer.id, existing.id);
    }
    const session = await this.ownSession(customer.id, input.sessionId);
    const visit = session.customerStoreVisitId
      ? await this.requireVisit(customer.id, session.customerStoreVisitId)
      : null;
    if (visit && (!input.productId || input.garmentAssetId))
      fail(
        "STORE_PRODUCT_REQUIRED",
        "Choose an eligible product from this Store.",
      );
    if (!visit && !input.garmentAssetId && !input.productId)
      fail("CUSTOMER_OUTFIT_REQUIRED", "Choose your outfit photo.");
    if (input.productId && input.garmentAssetId)
      fail("CUSTOMER_OUTFIT_CONFLICT", "Choose one outfit for this Try-On.");
    const person = await this.requireInput(
      customer.id,
      session.id,
      input.personAssetId,
      "PERSON",
    );
    const personBody = await this.storage.readObject(
      person.storageKey,
      16 * 1024 * 1024,
      60000,
    );
    const personImage = validateTryOnLabUploadedImage(
      "personImage",
      "person",
      person.contentType!,
      personBody,
    );
    const personalProductStore =
      !visit && input.productId
        ? await this.db.product.findFirst({
            where: {
              id: input.productId,
              scope: "STORE",
              productVertical: "GARMENT",
              organization: { status: "ACTIVE" },
            },
            select: {
              organizationId: true,
              organization: { select: { name: true } },
            },
          })
        : null;
    if (!visit && input.productId && !personalProductStore?.organizationId)
      fail(
        "CUSTOMER_PRODUCT_NOT_FOUND",
        "This Store product is unavailable.",
        404,
      );
    const product = input.productId
      ? await this.catalog.resolveKioskProductForTryOn(
          visit?.qr.organizationId ?? personalProductStore!.organizationId!,
          input.productId,
        )
      : null;
    const productStoreName =
      visit?.qr.organization.name ??
      personalProductStore?.organization?.name ??
      null;
    let garment: TryOnAsset;
    if (product) {
      // Catalog assets are selected server-side; Store sessions reject arbitrary outfits.
      const copy = await this.storeCatalogCopy(
        customer,
        session.id,
        product.garmentImage.buffer,
        product.garmentImage.mimeType,
      );
      garment = copy;
    } else
      garment = await this.requireInput(
        customer.id,
        session.id,
        input.garmentAssetId!,
        "GARMENT",
      );
    const garmentBody = await this.storage.readObject(
      garment.storageKey,
      16 * 1024 * 1024,
      60000,
    );
    const garmentImage = validateTryOnLabUploadedImage(
      "garmentImage",
      "outfit",
      garment.contentType!,
      garmentBody,
    );
    const payload: CreateTryOnLabRunPayload = {
      personImage,
      garmentImage,
      garmentSource: product ? "SELFX_CATALOG" : "DIRECT_UPLOAD",
      garmentIntent: (product?.garmentIntent ??
        "AUTO") as CreateTryOnLabRunPayload["garmentIntent"],
      category: (product?.garmentCategory ??
        "AUTO") as CreateTryOnLabRunPayload["category"],
      garmentPhotoType: (product?.garmentPhotoType ??
        "AUTO") as CreateTryOnLabRunPayload["garmentPhotoType"],
      generationProfile: "BALANCED",
      categoryResolutionSource: product
        ? "SELFX_CATALOG_METADATA"
        : "AUTO_FALLBACK",
      photoTypeResolutionSource: product
        ? "SELFX_CATALOG_METADATA"
        : "AUTO_FALLBACK",
      profileResolutionSource: "PLATFORM_DEFAULT",
      disambiguationRequired: false,
      disambiguationResolved: false,
      garmentAnalysisReasonCodes: [],
      qualityWarningCodes: [],
      qualityOverrideAccepted: false,
    };
    this.execution.assertConfigured();
    if (visit)
      await this.entitlements.ensureTrialCredits(visit.qr.organizationId);
    const provider = this.execution.metadata();
    const outcome = await this.db.$transaction(
      async (tx) => {
        await this.lockCustomer(tx, customer);
        const repeat = await tx.kioskTryOnRun.findUnique({
          where: {
            customerId_clientRequestId: {
              customerId: customer.id,
              clientRequestId: input.clientRequestId,
            },
          },
        });
        if (repeat) {
          if (repeat.customerRequestFingerprint !== fingerprint)
            fail(
              "CUSTOMER_REQUEST_CONFLICT",
              "Start a new Try-On for different photos.",
              409,
            );
          return { run: repeat, created: false };
        }
        const live = await tx.tryOnSession.findFirst({
          where: {
            id: session.id,
            customerId: customer.id,
            status: "ACTIVE",
            expiresAt: { gt: new Date() },
            customerConsent: { withdrawnAt: null },
          },
        });
        if (!live)
          fail(
            "CUSTOMER_SESSION_NOT_FOUND",
            "This photo session has ended.",
            409,
          );
        const readyInputs = await tx.tryOnAsset.count({
          where: {
            id: { in: [person.id, garment.id] },
            sessionId: session.id,
            deletedAt: null,
            readyAt: { not: null },
            expiresAt: { gt: new Date() },
          },
        });
        if (readyInputs !== 2)
          fail(
            "CUSTOMER_PHOTO_NOT_FOUND",
            "Choose current photos before trying on.",
            409,
          );
        if (
          await tx.kioskTryOnRun.count({
            where: {
              customerId: customer.id,
              status: { in: ["QUEUED", "PROCESSING"] },
            },
          })
        )
          fail(
            "CUSTOMER_TRYON_IN_PROGRESS",
            "Wait for your current Try-On to finish.",
            409,
          );
        const id = createSelfxId();
        let admission:
          | Awaited<ReturnType<EntitlementsService["consumeTryOnCredit"]>>
          | undefined;
        let paidGrantId: string | undefined;
        if (visit) {
          await this.assertStoreAdmission(tx, customer.id, visit.id);
          admission = await this.entitlements.consumeTryOnCredit(
            {
              organizationId: visit.qr.organizationId,
              channel: "MOBILE",
              idempotencyKey: `customer-store:${id}`,
              kioskTryOnRunId: id,
              tryOnSessionId: session.id,
              productId: input.productId,
              reason: "Store-sponsored mobile Try-On",
            },
            tx,
          );
        } else {
          const account = await this.account(tx, customer.id);
          if (personalTrialBalance(account).remaining > 0) {
            await tx.customerCreditAccount.update({
              where: { customerId: customer.id },
              data: { reservedCredits: { increment: 1 } },
            });
          } else {
            const grants = await tx.customerPaidCreditGrant.findMany({
              where: {
                customerId: customer.id,
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              },
              orderBy: [{ expiresAt: "asc" }, { createdAt: "asc" }],
            });
            const grant = grants.find(
              (item) =>
                item.credits - item.usedCredits - item.reservedCredits > 0,
            );
            if (!grant)
              fail(
                "CUSTOMER_CREDITS_EXHAUSTED",
                "Your personal credits are used up. Choose a mobile plan or use a participating Store QR session.",
                402,
              );
            paidGrantId = grant.id;
            await tx.customerPaidCreditGrant.update({
              where: { id: grant.id },
              data: {
                reservedCredits: { increment: 1 },
              },
            });
          }
        }
        const run = await tx.kioskTryOnRun.create({
          data: {
            id,
            customerId: customer.id,
            customerRequestFingerprint: fingerprint,
            customerCreditState: visit
              ? null
              : paidGrantId
                ? "PAID_RESERVED"
                : "RESERVED",
            customerPaidGrantId: paidGrantId,
            clientRequestId: input.clientRequestId,
            tryOnSessionId: session.id,
            assignmentScope: session.assignmentScope,
            organizationId: session.organizationId,
            storeId: null,
            kioskDeviceId: null,
            billingChannel: "MOBILE",
            billingCycleId: admission?.billingCycleId,
            creditReservationId: admission?.creditReservationId,
            shopifyReservationId: admission?.shopifyReservationId,
            personAssetId: person.id,
            garmentAssetId: garment.id,
            productId: input.productId,
            productNameSnapshot: product?.name ?? null,
            productBarcodeSnapshot: product?.barcode ?? null,
            productStoreNameSnapshot: productStoreName,
            productPriceAmountCents:
              product?.minimumPriceAmountCents ??
              product?.priceAmountCents ??
              null,
            productPriceMaximumAmountCents:
              product?.maximumPriceAmountCents ??
              product?.priceAmountCents ??
              null,
            productPriceCurrency: product?.priceCurrency ?? null,
            catalogSource: product ? "SELFX" : null,
            provider: provider.provider,
            providerDisplayName: provider.providerDisplayName,
            providerModel: provider.model,
            garmentSource: payload.garmentSource,
            garmentIntent: payload.garmentIntent,
            garmentCategory: payload.category,
            garmentPhotoType: payload.garmentPhotoType,
            generationProfile: payload.generationProfile,
            expiresAt: new Date(Date.now() + 30 * DAY),
          },
        });
        return { run, created: true };
      },
      { timeout: 15000 },
    );
    if (outcome.created)
      void this.process(outcome.run, payload).catch(() =>
        this.logger.warn({
          event: "customer_tryon_finalization_retry",
          runId: outcome.run.id,
        }),
      );
    return this.getRun(customer.id, outcome.run.id);
  }
  private async requireInput(
    customerId: string,
    sessionId: string,
    id: string,
    purpose: "PERSON" | "GARMENT",
  ) {
    const asset = await this.db.tryOnAsset.findFirst({
      where: {
        id,
        sessionId,
        purpose,
        session: { customerId },
        deletedAt: null,
        readyAt: { not: null },
        expiresAt: { gt: new Date() },
      },
    });
    if (!asset)
      fail(
        "CUSTOMER_PHOTO_NOT_FOUND",
        "Choose a current photo from this Try-On session.",
        404,
      );
    return asset;
  }
  private async storeCatalogCopy(
    customer: Principal,
    sessionId: string,
    body: Buffer,
    mimeType: string,
  ) {
    const metadata = validateTechnicalImageBuffer({
      buffer: body,
      declaredContentType: mimeType,
      maxBytes: 16 * 1024 * 1024,
    });
    const storageKey = `customer-mobile/inputs/${customer.id}/${sessionId}/${createSelfxId()}`;
    const asset = await this.sessions.attachGarmentAsset({
      customerId: customer.id,
      sessionId,
      storageKey,
      contentType: metadata.mimeType,
      sizeBytes: body.length,
      width: metadata.width,
      height: metadata.height,
      readyAt: null,
      expiresAt: new Date(Date.now() + 7 * DAY),
    });
    try {
      await this.storage.putObject({
        key: storageKey,
        contentType: metadata.mimeType,
        body,
        timeoutMs: 60000,
      });
      const updated = await this.db.tryOnAsset.updateMany({
        where: {
          id: asset.id,
          deletedAt: null,
          session: {
            status: "ACTIVE",
            customer: { status: "ACTIVE" },
            customerConsent: { withdrawnAt: null },
          },
        },
        data: { readyAt: new Date() },
      });
      if (!updated.count)
        fail(
          "CUSTOMER_SESSION_NOT_FOUND",
          "This Try-On session has ended.",
          409,
        );
      return this.db.tryOnAsset.findUniqueOrThrow({ where: { id: asset.id } });
    } catch (error) {
      await this.db.tryOnAsset.update({
        where: { id: asset.id },
        data: {
          deletedAt: new Date(),
          expiresAt: new Date(),
          storageDeletedAt: null,
        },
      });
      throw error;
    }
  }
  private async process(run: KioskTryOnRun, payload: CreateTryOnLabRunPayload) {
    await this.execution.process(payload, {
      onStarted: async (startedAt) => {
        await this.db.kioskTryOnRun.updateMany({
          where: { id: run.id, status: "QUEUED" },
          data: { startedAt },
        });
      },
      onSubmitted: async (providerPredictionId) => {
        await this.db.kioskTryOnRun.updateMany({
          where: { id: run.id, status: { in: ["QUEUED", "PROCESSING"] } },
          data: {
            status: "PROCESSING",
            providerPredictionId,
            submittedAt: new Date(),
          },
        });
      },
      onStatus: async (status) => {
        if (status.status === "COMPLETED" && status.resultImage)
          await this.persistResult(run, status.resultImage);
        else if (status.status === "FAILED")
          await this.failRun(run.id, status.errorCode ?? "TRY_ON_FAILED");
      },
      onTimedOut: async () => {
        await this.failRun(run.id, "TRY_ON_TIMEOUT");
      },
      onError: async (error) => {
        await this.failRun(run.id, error.errorCode);
      },
    });
  }
  private async persistResult(run: KioskTryOnRun, image: string) {
    const before = await this.db.kioskTryOnRun.findUnique({
      where: { id: run.id },
      select: { status: true },
    });
    if (!before || terminal.includes(before.status)) return;
    const inline = await inlineTryOnResult(image);
    const match =
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(
        inline,
      );
    if (!match) throw new Error("Invalid result format");
    const body = Buffer.from(match[2]!, "base64");
    const metadata = validateTechnicalImageBuffer({
      buffer: body,
      declaredContentType: match[1],
      maxBytes: 20 * 1024 * 1024,
    });
    const expiresAt = new Date(Date.now() + 30 * DAY);
    const asset = await this.db.tryOnAsset.create({
      data: {
        id: createSelfxId(),
        sessionId: run.tryOnSessionId!,
        purpose: "RESULT",
        assignmentScope: run.assignmentScope,
        organizationId: run.organizationId,
        storeId: null,
        kioskDeviceId: null,
        storageKey: `customer-mobile/results/${run.customerId}/${run.tryOnSessionId}/${run.id}`,
        contentType: metadata.mimeType,
        sizeBytes: body.length,
        width: metadata.width,
        height: metadata.height,
        readyAt: null,
        expiresAt,
      },
    });
    try {
      await this.storage.putObject({
        key: asset.storageKey,
        contentType: metadata.mimeType,
        body,
        timeoutMs: 60000,
      });
      await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${run.customerId}::uuid FOR UPDATE`;
        const current = await tx.kioskTryOnRun.findFirst({
          where: {
            id: run.id,
            status: { in: ["QUEUED", "PROCESSING"] },
            customer: { status: "ACTIVE" },
            tryOnSession: {
              status: "ACTIVE",
              customerConsent: { withdrawnAt: null },
            },
          },
        });
        if (!current) throw new Error("Run ended before its result was saved");
        const now = new Date();
        await tx.tryOnAsset.update({
          where: { id: asset.id },
          data: { readyAt: now },
        });
        await tx.kioskTryOnRun.update({
          where: { id: run.id },
          data: {
            status: "COMPLETED",
            completedAt: now,
            expiresAt,
            resultImage: null,
            customerCreditState: run.organizationId ? null : "USED",
          },
        });
        await this.sessions.recordLook(
          {
            customerId: run.customerId!,
            sessionId: run.tryOnSessionId!,
            kioskTryOnRunId: run.id,
            personAssetId: run.personAssetId!,
            garmentAssetId: run.garmentAssetId,
            productId: run.productId,
            productNameSnapshot: run.productNameSnapshot,
            productBarcodeSnapshot: run.productBarcodeSnapshot,
            productStoreNameSnapshot: run.productStoreNameSnapshot,
            priceAmountCents: run.productPriceAmountCents,
            priceMaximumAmountCents: run.productPriceMaximumAmountCents,
            priceCurrency: run.productPriceCurrency,
            expiresAt,
            existingResultAssetId: asset.id,
            resultAsset: { storageKey: asset.storageKey, expiresAt },
          },
          tx,
        );
        await recordCustomerLookNotification(
          tx,
          run.customerId!,
          run.id,
          expiresAt,
        );
        if (!run.organizationId && current.customerCreditState === "RESERVED")
          await tx.customerCreditAccount.update({
            where: { customerId: run.customerId! },
            data: {
              reservedCredits: { decrement: 1 },
              usedCredits: { increment: 1 },
            },
          });
        if (
          !run.organizationId &&
          current.customerCreditState === "PAID_RESERVED" &&
          current.customerPaidGrantId
        )
          await tx.customerPaidCreditGrant.update({
            where: { id: current.customerPaidGrantId },
            data: {
              reservedCredits: { decrement: 1 },
              usedCredits: { increment: 1 },
            },
          });
      });
    } catch (error) {
      await this.db.tryOnAsset.update({
        where: { id: asset.id },
        data: {
          deletedAt: new Date(),
          expiresAt: new Date(),
          storageDeletedAt: null,
        },
      });
      throw error;
    }
  }
  async failRun(id: string, errorCode: string) {
    await this.db.$transaction(async (tx) => {
      const run = await tx.kioskTryOnRun.findUnique({ where: { id } });
      if (!run?.customerId || terminal.includes(run.status)) return;
      await tx.$queryRaw`SELECT id FROM customers WHERE id = ${run.customerId}::uuid FOR UPDATE`;
      const changed = await tx.kioskTryOnRun.updateMany({
        where: { id, status: { in: ["QUEUED", "PROCESSING"] } },
        data: {
          status: "FAILED",
          errorCode,
          errorMessage: "We couldn't create this look. Please try again.",
          completedAt: new Date(),
          customerCreditState: ["RESERVED", "PAID_RESERVED"].includes(
            run.customerCreditState ?? "",
          )
            ? "RELEASED"
            : run.customerCreditState,
        },
      });
      if (!changed.count) return;
      if (!run.organizationId && run.customerCreditState === "RESERVED")
        await tx.customerCreditAccount.update({
          where: { customerId: run.customerId },
          data: { reservedCredits: { decrement: 1 } },
        });
      if (
        !run.organizationId &&
        run.customerCreditState === "PAID_RESERVED" &&
        run.customerPaidGrantId
      )
        await tx.customerPaidCreditGrant.update({
          where: { id: run.customerPaidGrantId },
          data: {
            reservedCredits: { decrement: 1 },
          },
        });
      if (run.organizationId)
        await this.entitlements.refundFailedTryOnCredit(
          {
            organizationId: run.organizationId,
            runId: run.id,
            debitKey: `customer-store:${run.id}`,
            shopifyReservationId: run.shopifyReservationId,
          },
          tx,
        );
    });
  }
  async getRun(customerId: string, id: string) {
    const run = await this.db.kioskTryOnRun.findFirst({
      where: { id, customerId },
      include: { resultAsset: true },
    });
    if (!run || run.expiresAt <= new Date())
      fail(
        "CUSTOMER_TRYON_NOT_FOUND",
        "This Try-On has expired or was deleted.",
        404,
      );
    return {
      id: run.id,
      sessionId: run.tryOnSessionId,
      status: run.status,
      payer: run.organizationId ? "STORE" : "PERSONAL",
      createdAt: run.createdAt.toISOString(),
      expiresAt:
        run.resultAsset?.expiresAt.toISOString() ?? run.expiresAt.toISOString(),
      result:
        run.status === "COMPLETED" ? this.assetDto(run.resultAsset) : null,
      errorCode: run.status === "FAILED" ? run.errorCode : null,
      message:
        run.status === "FAILED"
          ? run.organizationId
            ? "We couldn't create this look. The Store was not charged for this result."
            : "We couldn't create this look. Your credit is available to try again."
          : null,
    };
  }
  async saved(customerId: string, page = 1) {
    const take = 20,
      now = new Date();
    const where: Prisma.TryOnLookWhereInput = {
      session: { customerId },
      expiresAt: { gt: now },
      resultAsset: {
        deletedAt: null,
        readyAt: { not: null },
        expiresAt: { gt: now },
      },
    };
    const [total, rows] = await Promise.all([
      this.db.tryOnLook.count({ where }),
      this.db.tryOnLook.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        skip: (page - 1) * take,
        include: {
          resultAsset: true,
          garmentAsset: true,
          personAsset: true,
          product: { select: { name: true } },
        },
      }),
    ]);
    return {
      data: rows.map((row) => ({
        id: row.id,
        runId: row.kioskTryOnRunId,
        name: row.productNameSnapshot ?? row.product?.name ?? "Your look",
        nameIsDefault: !row.productNameSnapshot && !row.product,
        storeProductId: row.productId,
        productBarcode: row.productBarcodeSnapshot,
        storeName: row.productStoreNameSnapshot,
        priceAmountCents: row.priceAmountCents,
        priceMaximumAmountCents: row.priceMaximumAmountCents,
        priceCurrency: row.priceCurrency,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        result: this.assetDto(row.resultAsset),
        person: this.assetDto(row.personAsset),
        outfit: this.assetDto(row.garmentAsset),
        payer: row.organizationId ? "STORE" : "PERSONAL",
      })),
      pagination: { page, total, hasMore: page * take < total },
    };
  }
  async deleteLook(customerId: string, id: string) {
    const look = await this.db.tryOnLook.findFirst({
      where: { id, session: { customerId } },
    });
    if (!look)
      fail("CUSTOMER_LOOK_NOT_FOUND", "This saved look was not found.", 404);
    const now = new Date();
    await this.db.$transaction([
      this.db.tryOnLook.update({ where: { id }, data: { expiresAt: now } }),
      this.db.tryOnAsset.update({
        where: { id: look.resultAssetId },
        data: { expiresAt: now, deletedAt: now },
      }),
    ]);
    await this.cleanup();
    return { message: "Look deleted." };
  }
  async eraseCustomerPhotos(customerId: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
      const active = await tx.kioskTryOnRun.findMany({
        where: { customerId, status: { in: ["QUEUED", "PROCESSING"] } },
      });
      for (const run of active) {
        await tx.kioskTryOnRun.update({
          where: { id: run.id },
          data: {
            status: "FAILED",
            errorCode: "CUSTOMER_SESSION_ENDED",
            completedAt: new Date(),
            customerCreditState: ["RESERVED", "PAID_RESERVED"].includes(
              run.customerCreditState ?? "",
            )
              ? "RELEASED"
              : run.customerCreditState,
          },
        });
        if (!run.organizationId && run.customerCreditState === "RESERVED")
          await tx.customerCreditAccount.update({
            where: { customerId },
            data: { reservedCredits: { decrement: 1 } },
          });
        if (
          !run.organizationId &&
          run.customerCreditState === "PAID_RESERVED" &&
          run.customerPaidGrantId
        )
          await tx.customerPaidCreditGrant.update({
            where: { id: run.customerPaidGrantId },
            data: {
              reservedCredits: { decrement: 1 },
            },
          });
        if (run.organizationId)
          await this.entitlements.refundFailedTryOnCredit(
            {
              organizationId: run.organizationId,
              runId: run.id,
              debitKey: "customer-store:" + run.id,
              shopifyReservationId: run.shopifyReservationId,
            },
            tx,
          );
      }
      const now = new Date();
      await tx.customerWardrobeItem.updateMany({
        where: { customerId, deletedAt: null },
        data: {
          deletedAt: now,
          readyAt: null,
          name: "Deleted garment",
          colour: null,
          notes: null,
        },
      });
      await tx.customerProfilePhoto.updateMany({
        where: { customerId, deletedAt: null },
        data: { deletedAt: now, expiresAt: now },
      });
      await tx.tryOnAsset.updateMany({
        where: { session: { customerId }, storageDeletedAt: null },
        data: { deletedAt: now, expiresAt: now },
      });
      await tx.tryOnLook.updateMany({
        where: { session: { customerId } },
        data: { expiresAt: now },
      });
      await tx.tryOnSession.updateMany({
        where: { customerId },
        data: {
          status: "COMPLETED",
          completedAt: now,
          currentPersonAssetId: null,
        },
      });
      await tx.customerPhotoConsent.updateMany({
        where: { customerId, withdrawnAt: null },
        data: { withdrawnAt: now },
      });
      await tx.customerNotification.deleteMany({ where: { customerId } });
      await tx.customerStoreVisit.updateMany({
        where: { customerId, endedAt: null },
        data: { endedAt: now },
      });
    });
    await this.cleanup();
  }

  async createQr(
    organizationId: string,
    createdByUserId: string,
    label: string,
    dailyCustomerLimit: number,
  ) {
    await this.requireStore(organizationId);
    const token = randomBytes(32).toString("base64url");
    const accessCode = newStoreAccessCode();
    const encodedCode = encryptProviderSecret(
      accessCode,
      storeQrEncryptionKey(),
    );
    const row = await this.db.$transaction(async (tx) => {
      // Serialize QR replacement per Store so concurrent creates cannot leave
      // multiple unrevoked codes behind.
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE`;
      const now = new Date();
      await tx.customerStoreQr.updateMany({
        where: { organizationId, revokedAt: null },
        data: { revokedAt: now, revokedByUserId: createdByUserId },
      });
      return tx.customerStoreQr.create({
        data: {
          id: createSelfxId(),
          organizationId,
          createdByUserId,
          tokenHash: digest(token),
          accessCodeHash: digestStoreCode(accessCode),
          accessCodeCiphertext: encodedCode.encryptedPayload,
          accessCodeIv: encodedCode.initializationVector,
          accessCodeTag: encodedCode.authenticationTag,
          label,
          dailyCustomerLimit,
          expiresAt: new Date(Date.now() + 365 * DAY),
        },
      });
    });
    return {
      ...this.qrDto(row),
      code: accessCode,
      payload: `selfx://store?code=${accessCode}`,
    };
  }
  private qrDto(row: {
    id: string;
    label: string;
    dailyCustomerLimit: number;
    expiresAt: Date;
    revokedAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: row.id,
      label: row.label,
      dailyCustomerLimit: row.dailyCustomerLimit,
      expiresAt: row.expiresAt.toISOString(),
      revokedAt: row.revokedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
  async listQrs(organizationId: string) {
    const rows = await this.db.customerStoreQr.findMany({
      where: {
        organizationId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    return {
      data: rows.map((row) => ({
        ...this.qrDto(row),
        ...this.storeQrAccess(row),
      })),
    };
  }
  async revokeQr(organizationId: string, id: string, actorId: string) {
    await this.db.customerStoreQr.updateMany({
      where: { id, organizationId, revokedAt: null },
      data: { revokedAt: new Date(), revokedByUserId: actorId },
    });
    return { message: "QR access revoked." };
  }
  async joinStore(customerId: string, value: string) {
    const access = parseStoreAccess(value);
    const qr = await this.db.customerStoreQr.findUnique({
      where: access.code
        ? { accessCodeHash: digestStoreCode(access.code) }
        : { tokenHash: digest(access.token!) },
      include: { organization: true },
    });
    if (
      !qr ||
      qr.revokedAt ||
      qr.expiresAt <= new Date() ||
      qr.organization.status !== "ACTIVE"
    )
      fail(
        "STORE_QR_UNAVAILABLE",
        "This Store QR is expired or unavailable.",
        404,
      );
    const visit = await this.db.customerStoreVisit.create({
      data: {
        id: createSelfxId(),
        customerId,
        qrId: qr.id,
        expiresAt: new Date(Date.now() + 3 * 3600000),
      },
    });
    return {
      id: visit.id,
      expiresAt: visit.expiresAt.toISOString(),
      store: { id: qr.organizationId, name: qr.organization.name },
      dailyCustomerLimit: qr.dailyCustomerLimit,
      payer: "STORE",
    };
  }
  private storeQrAccess(row: {
    accessCodeHash: string | null;
    accessCodeCiphertext: string | null;
    accessCodeIv: string | null;
    accessCodeTag: string | null;
  }) {
    if (
      !row.accessCodeHash ||
      !row.accessCodeCiphertext ||
      !row.accessCodeIv ||
      !row.accessCodeTag
    )
      return {};
    const code = decryptProviderSecret<string>(
      {
        encryptedPayload: row.accessCodeCiphertext,
        initializationVector: row.accessCodeIv,
        authenticationTag: row.accessCodeTag,
      },
      storeQrEncryptionKey(),
    );
    return { code, payload: `selfx://store?code=${code}` };
  }
  private async requireVisit(customerId: string, id: string) {
    const visit = await this.db.customerStoreVisit.findFirst({
      where: {
        id,
        customerId,
        endedAt: null,
        expiresAt: { gt: new Date() },
        qr: {
          revokedAt: null,
          expiresAt: { gt: new Date() },
          organization: { status: "ACTIVE" },
        },
      },
      include: { qr: { include: { organization: true } } },
    });
    if (!visit)
      fail(
        "STORE_SESSION_EXPIRED",
        "This Store session has ended. Scan the Store's QR again.",
        404,
      );
    return visit;
  }
  async storeProducts(customerId: string, id: string, page = 1) {
    const visit = await this.requireVisit(customerId, id);
    return this.catalog.listKioskProducts(visit.qr.organizationId, {
      page,
      pageSize: 20,
      productVertical: "GARMENT",
    });
  }
  async lookupProductByBarcode(
    barcode: string,
  ): Promise<CustomerBarcodeLookupResponse> {
    if (!isValidEan13(barcode))
      fail(
        "CUSTOMER_PRODUCT_BARCODE_INVALID",
        "Scan a valid SelfX product barcode.",
      );
    const rows = await this.db.$queryRaw<CustomerBarcodeLookupRow[]>`
      SELECT
        p.id AS product_id,
        p.name AS product_name,
        p.barcode AS product_barcode,
        p.description AS product_description,
        o.name AS store_name,
        o.id AS store_id,
        p.price_amount_cents,
        p.price_currency,
        p.image_url,
        p.image_storage_key,
        p.image_content_type,
        p.image_width,
        p.image_height,
        p.garment_intent,
        p.garment_category,
        p.garment_photo_type,
        p.active AS product_active,
        p.vto_enabled AS product_vto_enabled
      FROM products p
      INNER JOIN organizations o ON o.id = p.organization_id
      WHERE (
          p.barcode = ${barcode}
          OR EXISTS (
            SELECT 1
            FROM external_product_mappings m
            WHERE m.product_id = p.id
              AND m.organization_id = p.organization_id
              AND m.external_variant_id IS NULL
              AND m.metadata_json->'sourceBarcodes' ? ${barcode}
          )
        )
        AND p.scope::text = 'STORE'
        AND p.product_vertical::text = 'GARMENT'
        AND o.status::text = 'ACTIVE'
      LIMIT 2
    `;
    const product = rows[0];
    if (!product)
      fail(
        "CUSTOMER_PRODUCT_NOT_FOUND",
        "No active Store product was found for this barcode.",
        404,
      );
    if (rows.length > 1)
      fail(
        "CUSTOMER_PRODUCT_BARCODE_AMBIGUOUS",
        "This barcode matches products from more than one Store. Scan the SelfX label to identify the exact Store product.",
        409,
      );
    return {
      product: {
        id: product.product_id,
        name: product.product_name,
        description: product.product_description,
        barcode: product.product_barcode,
        scannedBarcode: barcode,
        garmentIntent: product.garment_intent,
        garmentCategory: product.garment_category,
        garmentPhotoType: product.garment_photo_type,
        tryOnAvailable: product.product_active && product.product_vto_enabled,
        image: {
          url:
            product.image_url ??
            (product.image_storage_key
              ? this.storage.createReadUrl({
                  key: product.image_storage_key,
                  expiresInSeconds: 900,
                })
              : null),
          contentType: product.image_content_type,
          width: product.image_width,
          height: product.image_height,
        },
      },
      store: { id: product.store_id, name: product.store_name },
      price:
        product.price_amount_cents === null
          ? null
          : {
              amountCents: product.price_amount_cents,
              currency: product.price_currency,
            },
    };
  }
  private async activeSavedGarmentStoreIds(customerId: string) {
    const visits = await this.db.customerStoreVisit.findMany({
      where: {
        customerId,
        endedAt: null,
        expiresAt: { gt: new Date() },
        qr: {
          revokedAt: null,
          expiresAt: { gt: new Date() },
          organization: { status: "ACTIVE" },
        },
      },
      include: { qr: true },
    });
    return [...new Set(visits.map((visit) => visit.qr.organizationId))];
  }
  async savedGarments(customerId: string) {
    const [saved, allowedStoreIds] = await Promise.all([
      this.db.customerSavedGarment.findMany({
        where: { customerId },
        orderBy: { createdAt: "desc" },
      }),
      this.activeSavedGarmentStoreIds(customerId),
    ]);
    const visibleStoreIds = [
      ...new Set([
        ...allowedStoreIds,
        ...saved
          .filter((item) => item.source === "STORE" && item.organizationId)
          .map((item) => item.organizationId!),
      ]),
    ];
    const storeProducts = visibleStoreIds.length
      ? await this.db.product.findMany({
          where: {
            id: {
              in: saved
                .filter((item) => item.source === "STORE")
                .map((item) => item.sourceItemId),
            },
            organizationId: { in: visibleStoreIds },
            scope: "STORE",
            active: true,
            vtoEnabled: true,
            productVertical: "GARMENT",
            organization: { status: "ACTIVE" },
            category: { active: true, scope: "STORE" },
          },
          include: { category: true },
        })
      : [];
    return {
      items: saved.map((item) => {
        const product =
          item.source === "DEMO"
            ? DEMO_PRODUCTS.find(
                (candidate) => candidate.id === item.sourceItemId,
              )
            : storeProducts.find(
                (candidate) =>
                  candidate.id === item.sourceItemId &&
                  candidate.organizationId === item.organizationId &&
                  candidate.category.organizationId ===
                    candidate.organizationId,
              );
        return {
          source: item.source,
          id: item.sourceItemId,
          createdAt: item.createdAt,
          product:
            product &&
            item.source === "STORE" &&
            "organizationId" in product
              ? {
                  id: product.id,
                  name: product.name,
                  storeId: product.organizationId,
                  image: {
                    url:
                      "imageUrl" in product
                        ? (product.imageUrl ??
                          (product.imageStorageKey
                            ? this.storage.createReadUrl({
                                key: product.imageStorageKey,
                                expiresInSeconds: 900,
                              })
                            : null))
                        : null,
                  },
                }
              : (product ?? null),
        };
      }),
    };
  }
  async saveGarment(
    customerId: string,
    input: { source: "DEMO" | "STORE"; id: string },
  ) {
    let organizationId: string | null = null;
    if (input.source === "DEMO") {
      if (!DEMO_PRODUCTS.some((item) => item.id === input.id))
        fail("DEMO_ITEM_INVALID", "Choose an available demo garment.", 404);
    } else {
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          input.id,
        )
      )
        fail("PRODUCT_INVALID", "Choose an available Store garment.", 400);
      const product = await this.db.product.findFirst({
        where: {
          id: input.id,
          scope: "STORE",
          active: true,
          vtoEnabled: true,
          productVertical: "GARMENT",
          organization: { status: "ACTIVE" },
          category: { active: true, scope: "STORE" },
        },
        include: { category: true },
      });
      if (
        !product ||
        product.category.organizationId !== product.organizationId
      )
        fail("PRODUCT_UNAVAILABLE", "This Store garment is unavailable.", 404);
      organizationId = product.organizationId;
    }
    await this.db.customerSavedGarment.upsert({
      where: {
        customerId_source_sourceItemId: {
          customerId,
          source: input.source,
          sourceItemId: input.id,
        },
      },
      create: {
        id: createSelfxId(),
        customerId,
        source: input.source,
        sourceItemId: input.id,
        organizationId,
      },
      update: {},
    });
    return { saved: true };
  }
  async removeGarment(customerId: string, source: string, id: string) {
    if (source !== "DEMO" && source !== "STORE")
      fail("SAVED_GARMENT_INVALID", "Choose a saved garment.", 400);
    await this.db.customerSavedGarment.deleteMany({
      where: { customerId, source, sourceItemId: id },
    });
    return { saved: false };
  }
  async leaveStore(customerId: string, id: string) {
    await this.db.customerStoreVisit.updateMany({
      where: { id, customerId },
      data: { endedAt: new Date() },
    });
    return {
      message: "Store session ended. Personal Try-Ons use your own allowance.",
    };
  }
  private async requireStore(id: string) {
    const store = await this.db.organization.findFirst({
      where: { id, status: "ACTIVE" },
    });
    if (!store) fail("STORE_UNAVAILABLE", "This Store is unavailable.", 404);
    return store;
  }
  private async assertStoreAdmission(
    tx: Tx,
    customerId: string,
    visitId: string,
  ) {
    const visit = await tx.customerStoreVisit.findFirst({
      where: {
        id: visitId,
        customerId,
        endedAt: null,
        expiresAt: { gt: new Date() },
        qr: {
          revokedAt: null,
          expiresAt: { gt: new Date() },
          organization: { status: "ACTIVE" },
        },
      },
      include: { qr: true },
    });
    if (!visit) fail("STORE_SESSION_EXPIRED", "Scan the Store QR again.", 409);
    await lockBillingSubscription(tx, visit.qr.organizationId);
    const subscription = await tx.storeSubscription.findUnique({
      where: { organizationId: visit.qr.organizationId },
    });
    if (
      !subscription ||
      !["TRIALING", "ACTIVE"].includes(subscription.status) ||
      !Array.isArray(subscription.channels) ||
      !subscription.channels.includes("MOBILE")
    )
      fail(
        "STORE_MOBILE_UNAVAILABLE",
        "This Store's plan does not currently include Store QR Try-On.",
        402,
      );
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const count = await tx.kioskTryOnRun.count({
      where: {
        customerId,
        organizationId: visit.qr.organizationId,
        billingChannel: "MOBILE",
        createdAt: { gte: today },
        status: { in: ["QUEUED", "PROCESSING", "COMPLETED"] },
      },
    });
    if (count >= visit.qr.dailyCustomerLimit)
      fail(
        "STORE_VISITOR_LIMIT",
        "You have reached this Store's daily Try-On limit. Your personal credits have not been used.",
        429,
      );
  }
  async cleanup() {
    if (this.cleaning) return;
    this.cleaning = true;
    try {
      const now = new Date();
      const stale = await this.db.kioskTryOnRun.findMany({
        where: {
          customerId: { not: null },
          status: { in: ["QUEUED", "PROCESSING"] },
          createdAt: { lt: new Date(Date.now() - 12 * 60000) },
        },
        take: 100,
        select: { id: true },
      });
      for (const row of stale) await this.failRun(row.id, "TRY_ON_TIMEOUT");
      const expired = await this.db.tryOnAsset.findMany({
        where: {
          storageDeletedAt: null,
          session: { customerId: { not: null } },
          AND: [
            {
              OR: [
                { readyAt: { not: null } },
                { createdAt: { lt: new Date(Date.now() - 5 * 60000) } },
              ],
            },
          ],
          OR: [
            { expiresAt: { lte: now } },
            { deletedAt: { not: null } },
            { session: { customer: { status: "DELETED" } } },
          ],
        },
        take: 100,
      });
      for (const row of expired) {
        try {
          await this.storage.deleteObject(row.storageKey);
          await this.db.tryOnAsset.update({
            where: { id: row.id },
            data: { deletedAt: now, storageDeletedAt: now, readyAt: null },
          });
        } catch {
          this.logger.warn({
            event: "customer_asset_delete_retry",
            assetId: row.id,
          });
        }
      }
    } finally {
      this.cleaning = false;
    }
  }
}
