import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Prisma, type AppReleaseUpload } from "@prisma/client";
import { createSelfxId } from "@selfx/database";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import {
  ApkValidator,
  releasePackage,
  type ReleaseApp,
} from "./apk-validator.js";

export const MAX_APK_BYTES = 200 * 1024 * 1024;
const publicFields = {
  id: true,
  customAppId: true,
  customApp: {
    select: { id: true, slug: true, name: true, description: true },
  },
  packageName: true,
  versionName: true,
  versionCode: true,
  architecture: true,
  minSdk: true,
  sizeBytes: true,
  sha256: true,
  signerSha256: true,
  filename: true,
  releaseNotes: true,
  status: true,
  recommended: true,
  revision: true,
  createdAt: true,
  uploadedAt: true,
  publishedAt: true,
} as const;
const APK_DOWNLOAD_LINK_TTL_SECONDS = 24 * 60 * 60;

function createDownloadToken(): string {
  return randomBytes(9).toString("base64url");
}

@Injectable()
export class AppReleasesService implements OnModuleInit, OnModuleDestroy {
  private uploadWorkerTimer?: ReturnType<typeof setInterval>;
  private uploadWorkerRunning = false;
  private readonly logger = new Logger(AppReleasesService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorageService,
    private readonly validator: ApkValidator,
  ) {}
  onModuleInit() {
    this.uploadWorkerTimer = setInterval(
      () => void this.processPendingUploads(),
      1500,
    );
    this.uploadWorkerTimer.unref();
    void this.processPendingUploads();
  }
  onModuleDestroy() {
    if (this.uploadWorkerTimer) clearInterval(this.uploadWorkerTimer);
  }

  async beginUpload(
    userId: string,
    input: {
      app: ReleaseApp | "CUSTOM";
      companionAppId?: string;
      appName?: string;
      appDescription?: string;
      filename: string;
      sizeBytes: number;
      releaseNotes: string;
    },
  ) {
    if (
      !input.filename.toLowerCase().endsWith(".apk") ||
      !Number.isSafeInteger(input.sizeBytes) ||
      input.sizeBytes < 4 ||
      input.sizeBytes > MAX_APK_BYTES ||
      input.releaseNotes.length > 4000
    )
      throw new ApiErrorException(
        400,
        "APK_UPLOAD_DETAILS_INVALID",
        "Choose an APK no larger than 200 MiB and provide valid release notes.",
      );

    const activeUploads = await this.prisma.appReleaseUpload.count({
      where: {
        createdById: userId,
        status: { in: ["AWAITING_UPLOAD", "QUEUED", "PROCESSING"] },
      },
    });
    if (activeUploads >= 2)
      throw new ApiErrorException(
        429,
        "APK_UPLOAD_BUSY",
        "You already have two APK uploads being processed. Wait for them to finish before starting another.",
      );

    let appName: string | null = null;
    let appDescription = "";
    let companionAppId: string | null = null;
    if (input.app === "CUSTOM") {
      if (input.companionAppId) {
        const existing = await this.prisma.companionApp.findUnique({
          where: { id: input.companionAppId },
          select: { id: true },
        });
        if (!existing)
          throw new ApiErrorException(
            404,
            "COMPANION_APP_NOT_FOUND",
            "The selected app was not found. Refresh and try again.",
          );
        companionAppId = existing.id;
      } else {
        appName = input.appName?.trim() ?? null;
        appDescription = input.appDescription?.trim() ?? "";
        if (
          !appName ||
          appName.length < 2 ||
          appName.length > 120 ||
          appDescription.length > 500
        )
          throw new ApiErrorException(
            400,
            "COMPANION_APP_DETAILS_INVALID",
            "Enter an app name (2–120 characters) and a description no longer than 500 characters.",
          );
      }
    } else {
      this.validator.configuration(input.app);
      if (input.companionAppId || input.appName || input.appDescription)
        throw new ApiErrorException(
          400,
          "APK_UPLOAD_INVALID",
          "Custom app details can only be used with a custom APK.",
        );
    }

    const id = createSelfxId();
    const objectKey = `app-releases/staged/${id}/installer.apk`;
    const expiresAt = new Date(Date.now() + 20 * 60_000);
    const upload = await this.prisma.appReleaseUpload.create({
      data: {
        id,
        createdById: userId,
        app: input.app,
        companionAppId,
        appName,
        appDescription,
        filename: input.filename.slice(0, 255),
        sizeBytes: input.sizeBytes,
        releaseNotes: input.releaseNotes,
        objectKey,
        expiresAt,
      },
      select: { id: true, objectKey: true, expiresAt: true },
    });
    try {
      return {
        id: upload.id,
        url: this.storage.createUploadUrl({
          key: upload.objectKey,
          contentType: "application/vnd.android.package-archive",
          expiresInSeconds: 900,
        }),
        expiresAt: upload.expiresAt,
        headers: { "Content-Type": "application/vnd.android.package-archive" },
      };
    } catch (error) {
      await this.prisma.appReleaseUpload
        .delete({ where: { id: upload.id } })
        .catch(() => {});
      throw error;
    }
  }

  async completeUpload(userId: string, id: string) {
    const upload = await this.prisma.appReleaseUpload.findFirst({
      where: { id, createdById: userId },
    });
    if (!upload)
      throw new ApiErrorException(
        404,
        "APP_RELEASE_UPLOAD_NOT_FOUND",
        "Upload was not found.",
      );
    if (upload.status !== "AWAITING_UPLOAD") return this.uploadStatus(upload);
    if (upload.expiresAt <= new Date())
      throw new ApiErrorException(
        410,
        "APP_RELEASE_UPLOAD_EXPIRED",
        "This upload expired. Start the upload again.",
      );
    const stored = await this.storage.headObject(upload.objectKey, 15000);
    if (
      stored.sizeBytes !== upload.sizeBytes ||
      stored.sizeBytes > MAX_APK_BYTES
    ) {
      await this.prisma.appReleaseUpload.update({
        where: { id },
        data: { status: "FAILED", failureCode: "APK_UPLOAD_SIZE_MISMATCH" },
      });
      await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
      throw new ApiErrorException(
        400,
        "APK_UPLOAD_SIZE_MISMATCH",
        "The uploaded APK did not match the selected file. Choose it again and retry.",
      );
    }
    const queued = await this.prisma.appReleaseUpload.update({
      where: { id },
      data: {
        status: "QUEUED",
        expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
      },
    });
    void this.processPendingUploads();
    return this.uploadStatus(queued);
  }

  async listUploads(userId: string) {
    const uploads = await this.prisma.appReleaseUpload.findMany({
      where: {
        createdById: userId,
        status: { in: ["AWAITING_UPLOAD", "QUEUED", "PROCESSING", "FAILED"] },
        createdAt: { gt: new Date(Date.now() - 7 * 24 * 60 * 60_000) },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return { data: uploads.map((upload) => this.uploadStatus(upload)) };
  }

  async dismissFailedUpload(userId: string, id: string) {
    const upload = await this.prisma.appReleaseUpload.findFirst({
      where: { id, createdById: userId, status: "FAILED" },
      select: { id: true, objectKey: true },
    });
    if (!upload)
      throw new ApiErrorException(
        404,
        "APP_RELEASE_UPLOAD_NOT_FOUND",
        "Failed upload was not found.",
      );

    const deleted = await this.prisma.appReleaseUpload.deleteMany({
      where: { id: upload.id, createdById: userId, status: "FAILED" },
    });
    if (deleted.count > 0)
      await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
    return { dismissed: deleted.count > 0 };
  }

  async deleteRelease(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(2101021)`;
      const release = await tx.appRelease.findUnique({ where: { id } });
      if (!release)
        throw new ApiErrorException(
          404,
          "APP_RELEASE_NOT_FOUND",
          "Release was not found.",
        );

      const uploads = await tx.appReleaseUpload.findMany({
        where: { releaseId: id },
        select: { id: true, objectKey: true, status: true },
      });
      if (
        uploads.some(({ status }) =>
          ["AWAITING_UPLOAD", "QUEUED", "PROCESSING"].includes(status),
        )
      )
        throw new ApiErrorException(
          409,
          "APP_RELEASE_DELETE_BUSY",
          "This APK is still being validated. Try deleting it again when validation finishes.",
        );

      await this.deleteAppReleaseObjects([
        release.objectKey,
        ...uploads.map(({ objectKey }) => objectKey),
      ]);
      await tx.appReleaseUpload.deleteMany({ where: { releaseId: id } });
      await tx.appRelease.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          id: createSelfxId(),
          actorUserId: userId,
          action: "APP_RELEASE_DELETED",
          resourceType: "app_release",
          resourceId: id,
          metadata: {
            packageName: release.packageName,
            versionCode: release.versionCode,
            architecture: release.architecture,
          },
        },
      });
      return { deleted: true };
    });
  }

  async deleteCompanionApp(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      // The parent row lock prevents a concurrent upload intent from attaching
      // new staged files while the app and its release history are removed.
      const apps = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM companion_apps WHERE id = ${id}::uuid FOR UPDATE
      `;
      if (apps.length === 0)
        throw new ApiErrorException(
          404,
          "COMPANION_APP_NOT_FOUND",
          "App was not found.",
        );

      const [app, releases, uploads] = await Promise.all([
        tx.companionApp.findUnique({ where: { id } }),
        tx.appRelease.findMany({
          where: { customAppId: id },
          select: { id: true, objectKey: true },
        }),
        tx.appReleaseUpload.findMany({
          where: { companionAppId: id },
          select: { id: true, objectKey: true, status: true },
        }),
      ]);
      if (!app)
        throw new ApiErrorException(
          404,
          "COMPANION_APP_NOT_FOUND",
          "App was not found.",
        );
      if (
        uploads.some(({ status }) =>
          ["AWAITING_UPLOAD", "QUEUED", "PROCESSING"].includes(status),
        )
      )
        throw new ApiErrorException(
          409,
          "COMPANION_APP_DELETE_BUSY",
          "This app has APKs still being validated. Try deleting it again when validation finishes.",
        );

      await this.deleteAppReleaseObjects([
        ...releases.map(({ objectKey }) => objectKey),
        ...uploads.map(({ objectKey }) => objectKey),
      ]);
      await tx.appReleaseUpload.deleteMany({ where: { companionAppId: id } });
      await tx.appRelease.deleteMany({ where: { customAppId: id } });
      await tx.companionApp.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          id: createSelfxId(),
          actorUserId: userId,
          action: "COMPANION_APP_DELETED",
          resourceType: "companion_app",
          resourceId: id,
          metadata: {
            packageName: app.packageName,
            releaseCount: releases.length,
            uploadCount: uploads.length,
          },
        },
      });
      return { deleted: true };
    });
  }

  private async deleteAppReleaseObjects(keys: string[]) {
    try {
      await Promise.all(
        [...new Set(keys)].map((key) => this.storage.deleteObject(key)),
      );
    } catch {
      throw new ApiErrorException(
        503,
        "APP_RELEASE_STORAGE_DELETE_FAILED",
        "The APK files could not be deleted from private storage. No release records were removed; retry the deletion.",
      );
    }
  }

  private uploadStatus(
    upload: Pick<
      AppReleaseUpload,
      "id" | "status" | "filename" | "createdAt" | "failureCode" | "releaseId"
    >,
  ) {
    return {
      id: upload.id,
      status: upload.status,
      filename: upload.filename,
      createdAt: upload.createdAt,
      failureCode: upload.failureCode,
      releaseId: upload.releaseId,
    };
  }

  private async processPendingUploads() {
    if (this.uploadWorkerRunning) return;
    this.uploadWorkerRunning = true;
    try {
      await this.expireUnfinishedUploads();
      for (let i = 0; i < 2; i++) if (!(await this.processNextUpload())) break;
    } catch {
      this.logger.warn("APK upload processing will retry.");
    } finally {
      this.uploadWorkerRunning = false;
    }
  }

  private async expireUnfinishedUploads() {
    const now = new Date();
    const expired = await this.prisma.appReleaseUpload.findMany({
      where: {
        status: { in: ["AWAITING_UPLOAD", "QUEUED", "PROCESSING"] },
        expiresAt: { lte: now },
      },
      select: { id: true, objectKey: true },
      take: 10,
    });
    for (const upload of expired) {
      const updated = await this.prisma.appReleaseUpload.updateMany({
        where: {
          id: upload.id,
          status: { in: ["AWAITING_UPLOAD", "QUEUED", "PROCESSING"] },
          expiresAt: { lte: now },
        },
        data: { status: "FAILED", failureCode: "APP_RELEASE_UPLOAD_EXPIRED" },
      });
      if (updated.count > 0)
        await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
    }

    const exhausted = await this.prisma.appReleaseUpload.findMany({
      where: {
        status: "PROCESSING",
        attempts: { gte: 3 },
        leaseUntil: { lt: now },
      },
      select: { id: true, objectKey: true },
      take: 10,
    });
    for (const upload of exhausted) {
      const updated = await this.prisma.appReleaseUpload.updateMany({
        where: {
          id: upload.id,
          status: "PROCESSING",
          attempts: { gte: 3 },
          leaseUntil: { lt: now },
        },
        data: {
          status: "FAILED",
          failureCode: "APK_PROCESSING_RETRY_EXHAUSTED",
          leaseUntil: null,
        },
      });
      if (updated.count > 0)
        await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
    }

    const failed = await this.prisma.appReleaseUpload.findMany({
      where: {
        status: "FAILED",
        createdAt: { gt: new Date(Date.now() - 7 * 24 * 60 * 60_000) },
      },
      select: { objectKey: true },
      take: 10,
    });
    for (const upload of failed)
      await this.deleteStagedObjectIfUnreferenced(upload.objectKey);

    const stale = await this.prisma.appReleaseUpload.findMany({
      where: {
        status: "FAILED",
        createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60_000) },
      },
      select: { id: true },
      take: 100,
    });
    if (stale.length > 0)
      await this.prisma.appReleaseUpload.deleteMany({
        where: { id: { in: stale.map(({ id }) => id) }, status: "FAILED" },
      });
  }

  private async deleteStagedObjectIfUnreferenced(objectKey: string) {
    const release = await this.prisma.appRelease.findFirst({
      where: { objectKey },
      select: { id: true },
    });
    if (!release) await this.storage.deleteObject(objectKey).catch(() => {});
  }

  private async processNextUpload() {
    const lease = new Date(Date.now() + 8 * 60_000);
    const rows = await this.prisma.$queryRaw<AppReleaseUpload[]>`
      UPDATE app_release_uploads
      SET status = 'PROCESSING', lease_until = ${lease}, attempts = attempts + 1, updated_at = NOW()
      WHERE id = (
        SELECT id FROM app_release_uploads
        WHERE attempts < 3 AND expires_at > NOW() AND available_at <= NOW()
          AND (status = 'QUEUED' OR (status = 'PROCESSING' AND lease_until < NOW()))
        ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
      )
      RETURNING id, created_by_id AS "createdById", app, companion_app_id AS "companionAppId",
        app_name AS "appName", app_description AS "appDescription", filename, size_bytes AS "sizeBytes",
        release_notes AS "releaseNotes", object_key AS "objectKey", status, attempts,
        available_at AS "availableAt",
        lease_until AS "leaseUntil", expires_at AS "expiresAt", failure_code AS "failureCode",
        release_id AS "releaseId", created_at AS "createdAt", updated_at AS "updatedAt"
    `;
    const upload = rows[0];
    if (!upload) return false;
    const leaseWhere = {
      id: upload.id,
      status: "PROCESSING" as const,
      leaseUntil: lease,
    };
    try {
      const stored = await this.storage.headObject(upload.objectKey, 30000);
      if (
        stored.sizeBytes !== upload.sizeBytes ||
        stored.sizeBytes > MAX_APK_BYTES
      )
        throw new ApiErrorException(
          400,
          "APK_UPLOAD_SIZE_MISMATCH",
          "Uploaded APK size did not match.",
        );
      const buffer = await this.storage.readObject(
        upload.objectKey,
        MAX_APK_BYTES,
        180000,
      );
      const release =
        upload.app === "CUSTOM"
          ? await this.uploadCustom(
              upload.createdById,
              buffer,
              upload.releaseNotes,
              upload.companionAppId
                ? { companionAppId: upload.companionAppId }
                : {
                    name: upload.appName ?? "",
                    description: upload.appDescription,
                  },
              upload.objectKey,
            )
          : await this.upload(
              upload.createdById,
              buffer,
              upload.releaseNotes,
              upload.app as ReleaseApp,
              upload.objectKey,
            );
      await this.prisma.appReleaseUpload.updateMany({
        where: leaseWhere,
        data: {
          status: "COMPLETED",
          releaseId: release.id,
          leaseUntil: null,
          failureCode: null,
        },
      });
      await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
    } catch (error) {
      const response =
        error instanceof ApiErrorException ? error.getResponse() : null;
      const code =
        response && typeof response === "object" && "error" in response
          ? String(
              (response.error as { code?: unknown }).code ??
                "APK_VALIDATION_FAILED",
            )
          : "APK_PROCESSING_UNAVAILABLE";
      const permanent =
        error instanceof ApiErrorException &&
        error.getStatus() >= 400 &&
        error.getStatus() < 500;
      const exhausted = upload.attempts >= 3;
      if (permanent || exhausted) {
        await this.prisma.appReleaseUpload.updateMany({
          where: leaseWhere,
          data: {
            status: "FAILED",
            failureCode: code.slice(0, 80),
            leaseUntil: null,
          },
        });
        await this.deleteStagedObjectIfUnreferenced(upload.objectKey);
      } else {
        await this.prisma.appReleaseUpload.updateMany({
          where: leaseWhere,
          data: {
            status: "QUEUED",
            failureCode: code.slice(0, 80),
            leaseUntil: null,
            availableAt: new Date(Date.now() + 15000),
          },
        });
      }
      this.logger.warn({
        event: "app_release_upload_processing_failed",
        uploadId: upload.id,
        code,
        attempts: upload.attempts,
      });
    }
    return true;
  }
  async upload(
    userId: string,
    buffer: Buffer,
    releaseNotes: string,
    app: ReleaseApp = "KIOSK",
    stagedObjectKey?: string,
  ) {
    if (
      buffer.length < 4 ||
      buffer.length > MAX_APK_BYTES ||
      buffer.readUInt32LE(0) !== 0x04034b50
    )
      throw new ApiErrorException(
        400,
        "APK_INVALID_FILE",
        "Choose an APK file no larger than 200 MiB.",
      );
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const existing = await this.prisma.appRelease.findUnique({
      where: { sha256 },
      select: publicFields,
    });
    if (existing) {
      if (existing.packageName !== releasePackage(app))
        throw new ApiErrorException(
          400,
          "APK_WRONG_APP",
          "This APK belongs to the other SelfX app.",
        );
      return this.refreshDuplicateUpload(userId, existing.id);
    }
    this.validator.configuration(app);
    const directory = await mkdtemp(join(tmpdir(), "selfx-apk-"));
    try {
      const path = join(directory, "release.apk");
      await writeFile(path, buffer, { mode: 0o600 });
      const metadata = await this.validator.inspect(path, app);
      const id = createSelfxId();
      const objectKey = stagedObjectKey ?? `app-releases/${id}/${sha256}.apk`;
      if (!stagedObjectKey)
        await this.storage.putObject({
          key: objectKey,
          contentType: "application/vnd.android.package-archive",
          body: buffer,
        });
      try {
        return await this.prisma.$transaction(async (tx) => {
          const release = await tx.appRelease.create({
            data: {
              id,
              ...metadata,
              sha256,
              objectKey,
              filename: `selfx-${app === "CUSTOMER" ? "mobile" : "kiosk"}-${metadata.versionCode}-${metadata.architecture.toLowerCase()}.apk`,
              sizeBytes: buffer.length,
              uploadedById: userId,
              releaseNotes,
            },
            select: publicFields,
          });
          await tx.auditLog.create({
            data: {
              id: createSelfxId(),
              actorUserId: userId,
              action: "APP_RELEASE_UPLOADED",
              resourceType: "app_release",
              resourceId: id,
              metadata: {
                sha256,
                versionCode: metadata.versionCode,
                architecture: metadata.architecture,
              },
            },
          });
          return release;
        });
      } catch (error) {
        if (!stagedObjectKey)
          await this.storage.deleteObject(objectKey).catch(() => {});
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          const duplicate = await this.prisma.appRelease.findUnique({
            where: { sha256 },
            select: publicFields,
          });
          if (duplicate) return duplicate;
          throw new ApiErrorException(
            409,
            "APP_RELEASE_VERSION_CONFLICT",
            "This version code and architecture already exist. Build a new version code.",
          );
        }
        throw error;
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  async uploadCustom(
    userId: string,
    buffer: Buffer,
    releaseNotes: string,
    input: { companionAppId: string } | { name: string; description: string },
    stagedObjectKey?: string,
  ) {
    if (
      buffer.length < 4 ||
      buffer.length > MAX_APK_BYTES ||
      buffer.readUInt32LE(0) !== 0x04034b50
    )
      throw new ApiErrorException(
        400,
        "APK_INVALID_FILE",
        "Choose an APK file no larger than 200 MiB.",
      );
    if (
      "name" in input &&
      (input.name.trim().length < 2 ||
        input.name.trim().length > 120 ||
        input.description.trim().length > 500)
    )
      throw new ApiErrorException(
        400,
        "COMPANION_APP_DETAILS_INVALID",
        "Enter an app name (2–120 characters) and a description no longer than 500 characters.",
      );

    const directory = await mkdtemp(join(tmpdir(), "selfx-apk-"));
    try {
      const path = join(directory, "release.apk");
      await writeFile(path, buffer, { mode: 0o600 });
      const registered =
        "companionAppId" in input
          ? await this.prisma.companionApp.findUnique({
              where: { id: input.companionAppId },
            })
          : null;
      if ("companionAppId" in input && !registered)
        throw new ApiErrorException(
          404,
          "COMPANION_APP_NOT_FOUND",
          "The selected app was not found. Refresh and try again.",
        );
      const metadata = await this.validator.inspectCustom(
        path,
        registered?.packageName,
        registered?.signerSha256,
      );
      const builtInPackage = [
        releasePackage("KIOSK"),
        releasePackage("CUSTOMER"),
      ].includes(metadata.packageName);
      if (builtInPackage)
        throw new ApiErrorException(
          409,
          "COMPANION_APP_BUILTIN_PACKAGE",
          "This APK belongs to a built-in SelfX app. Choose that app in the selector.",
        );

      let companionAppId = registered?.id ?? createSelfxId();
      let companionAppSlug = registered?.slug ?? "";
      let companionAppName = registered?.name ?? "";
      let companionAppDescription = registered?.description ?? "";
      const createCompanionApp = !registered;
      if (!registered) {
        const existingPackage = await this.prisma.companionApp.findUnique({
          where: { packageName: metadata.packageName },
        });
        if (existingPackage)
          throw new ApiErrorException(
            409,
            "COMPANION_APP_ALREADY_EXISTS",
            "This APK package is already registered. Select its existing app to upload another release.",
          );
        const requested = input as { name: string; description: string };
        const normalizedName = requested.name.trim();
        const slugBase =
          normalizedName
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 80) || "app";
        const suffix = createHash("sha256")
          .update(metadata.packageName)
          .digest("hex")
          .slice(0, 10);
        companionAppSlug = `${slugBase}-${suffix}`;
        companionAppName = normalizedName;
        companionAppDescription = requested.description.trim();
      }

      const sha256 = createHash("sha256").update(buffer).digest("hex");
      const duplicate = await this.prisma.appRelease.findUnique({
        where: { sha256 },
        select: publicFields,
      });
      if (duplicate) {
        if (duplicate.customAppId === companionAppId)
          return this.refreshDuplicateUpload(userId, duplicate.id);
        throw new ApiErrorException(
          409,
          "APK_ALREADY_ASSIGNED",
          "This APK has already been uploaded for another app.",
        );
      }

      const id = createSelfxId();
      const objectKey = stagedObjectKey ?? `app-releases/${id}/${sha256}.apk`;
      const filename = `${companionAppSlug}-${metadata.versionCode}-${metadata.architecture.toLowerCase()}.apk`;
      if (!stagedObjectKey)
        await this.storage.putObject({
          key: objectKey,
          contentType: "application/vnd.android.package-archive",
          body: buffer,
        });
      try {
        return await this.prisma.$transaction(async (tx) => {
          if (createCompanionApp)
            await tx.companionApp.create({
              data: {
                id: companionAppId,
                slug: companionAppSlug,
                name: companionAppName,
                description: companionAppDescription,
                packageName: metadata.packageName,
                signerSha256: metadata.signerSha256,
                createdById: userId,
              },
            });
          const release = await tx.appRelease.create({
            data: {
              id,
              ...metadata,
              customAppId: companionAppId,
              sha256,
              objectKey,
              filename,
              sizeBytes: buffer.length,
              uploadedById: userId,
              releaseNotes,
            },
            select: publicFields,
          });
          if (createCompanionApp)
            await tx.auditLog.create({
              data: {
                id: createSelfxId(),
                actorUserId: userId,
                action: "COMPANION_APP_CREATED",
                resourceType: "companion_app",
                resourceId: companionAppId,
                metadata: { packageName: metadata.packageName },
              },
            });
          await tx.auditLog.create({
            data: {
              id: createSelfxId(),
              actorUserId: userId,
              action: "APP_RELEASE_UPLOADED",
              resourceType: "app_release",
              resourceId: id,
              metadata: {
                appId: companionAppId,
                sha256,
                versionCode: metadata.versionCode,
                architecture: metadata.architecture,
              },
            },
          });
          return release;
        });
      } catch (error) {
        if (!stagedObjectKey)
          await this.storage.deleteObject(objectKey).catch(() => {});
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          const sameBinary = await this.prisma.appRelease.findUnique({
            where: { sha256 },
            select: publicFields,
          });
          if (sameBinary?.customAppId === companionAppId) return sameBinary;
          throw new ApiErrorException(
            409,
            "APP_RELEASE_VERSION_CONFLICT",
            "This version code and architecture already exist for the selected app. Build a new version code.",
          );
        }
        throw error;
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  private refreshDuplicateUpload(userId: string, releaseId: string) {
    return this.prisma.appRelease.update({
      where: { id: releaseId },
      data: { uploadedAt: new Date(), uploadedById: userId },
      select: publicFields,
    });
  }

  async list(
    publishedOnly: boolean,
    cursor?: string,
    pageSize = 25,
    app: ReleaseApp | "CUSTOM" | "ALL" = "KIOSK",
    page?: number,
  ) {
    const where = {
      ...(app === "ALL"
        ? {
            OR: [
              {
                packageName: {
                  in: [releasePackage("KIOSK"), releasePackage("CUSTOMER")],
                },
                customAppId: null,
              },
              { customAppId: { not: null } },
            ],
          }
        : app === "CUSTOM"
          ? { customAppId: { not: null } }
          : { packageName: releasePackage(app), customAppId: null }),
      ...(publishedOnly ? { status: "PUBLISHED" as const } : {}),
      ...(!page && cursor ? { id: { lt: cursor } } : {}),
    };
    const total = page
      ? await this.prisma.appRelease.count({ where })
      : undefined;
    const rows = await this.prisma.appRelease.findMany({
      where,
      orderBy: { id: "desc" },
      ...(page ? { skip: (page - 1) * pageSize } : {}),
      take: pageSize + 1,
      select: {
        ...publicFields,
        ...(!publishedOnly
          ? { uploadedBy: { select: { displayName: true, email: true } } }
          : {}),
      },
    });
    const hasMore = rows.length > pageSize;
    const data = rows.slice(0, pageSize).map((release) => ({
      ...release,
      app: release.customAppId
        ? ("CUSTOM" as const)
        : release.packageName === releasePackage("CUSTOMER")
          ? ("CUSTOMER" as const)
          : ("KIOSK" as const),
    }));
    const apps =
      !publishedOnly && (app === "ALL" || app === "CUSTOM")
        ? await this.prisma.companionApp.findMany({
            select: { id: true, slug: true, name: true, description: true },
            orderBy: { name: "asc" },
          })
        : undefined;
    return {
      data,
      apps,
      hasMore,
      nextCursor: hasMore ? data.at(-1)!.id : null,
      ...(page
        ? {
            page,
            pageSize,
            total: total!,
            totalPages: Math.max(1, Math.ceil(total! / pageSize)),
          }
        : {}),
    };
  }
  async listPublishedDownloads(
    cursor?: string,
    pageSize = 25,
    app?: ReleaseApp | "CUSTOM",
    page?: number,
  ) {
    const where = {
      status: "PUBLISHED" as const,
      ...(app === "CUSTOM"
        ? { customAppId: { not: null } }
        : app
          ? { packageName: releasePackage(app), customAppId: null }
          : {
              OR: [
                {
                  packageName: {
                    in: [releasePackage("KIOSK"), releasePackage("CUSTOMER")],
                  },
                  customAppId: null,
                },
                { customAppId: { not: null } },
              ],
            }),
      ...(!page && cursor ? { id: { lt: cursor } } : {}),
    };
    const total = page
      ? await this.prisma.appRelease.count({ where })
      : undefined;
    const rows = await this.prisma.appRelease.findMany({
      where,
      orderBy: { id: "desc" },
      ...(page ? { skip: (page - 1) * pageSize } : {}),
      take: pageSize + 1,
      select: publicFields,
    });
    const hasMore = rows.length > pageSize;
    const data = rows.slice(0, pageSize).map((release) => ({
      ...release,
      app: release.customAppId
        ? ("CUSTOM" as const)
        : release.packageName === releasePackage("CUSTOMER")
          ? ("CUSTOMER" as const)
          : ("KIOSK" as const),
    }));
    return {
      data,
      hasMore,
      nextCursor: hasMore ? data.at(-1)!.id : null,
      ...(page
        ? {
            page,
            pageSize,
            total: total!,
            totalPages: Math.max(1, Math.ceil(total! / pageSize)),
          }
        : {}),
    };
  }
  async change(
    userId: string,
    id: string,
    action: "publish" | "recommend" | "retire",
    revision: number,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize lifecycle changes, including recommendation replacement.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(2101021)`;
        const release = await tx.appRelease.findUnique({ where: { id } });
        if (!release)
          throw new ApiErrorException(
            404,
            "APP_RELEASE_NOT_FOUND",
            "Release was not found.",
          );
        if (release.revision !== revision)
          throw new ApiErrorException(
            409,
            "APP_RELEASE_STALE",
            "This release changed. Refresh before trying again.",
          );
        if (
          (action === "publish" && release.status !== "DRAFT") ||
          (action === "recommend" && release.status !== "PUBLISHED") ||
          (action === "retire" && release.status === "RETIRED")
        )
          throw new ApiErrorException(
            409,
            "APP_RELEASE_STATE_INVALID",
            "This action is unavailable for the current release state.",
          );
        if (action === "publish") {
          const registeredApp = release.customAppId
            ? await tx.companionApp.findUnique({
                where: { id: release.customAppId },
              })
            : null;
          const app: ReleaseApp =
            release.packageName === releasePackage("CUSTOMER")
              ? "CUSTOMER"
              : "KIOSK";
          const trustedPackage =
            registeredApp?.packageName ?? releasePackage(app);
          const trustedSigner =
            registeredApp?.signerSha256 ??
            this.validator.configuration(app).signer;
          if (
            release.packageName !== trustedPackage ||
            release.signerSha256 !== trustedSigner
          )
            throw new ApiErrorException(
              409,
              "APP_RELEASE_SIGNER_CHANGED",
              "This draft does not match the currently trusted signer.",
            );
          const newer = await tx.appRelease.findFirst({
            where: {
              architecture: release.architecture,
              packageName: release.packageName,
              status: "PUBLISHED",
              versionCode: { gte: release.versionCode },
            },
          });
          if (newer)
            throw new ApiErrorException(
              409,
              "APP_RELEASE_DOWNGRADE",
              "Publish a version code newer than currently published releases for this architecture.",
            );
        }
        if (action === "recommend")
          await tx.appRelease.updateMany({
            where: {
              packageName: release.packageName,
              architecture: release.architecture,
              recommended: true,
            },
            data: { recommended: false, revision: { increment: 1 } },
          });
        if (action === "publish")
          await tx.appRelease.updateMany({
            where: {
              packageName: release.packageName,
              architecture: release.architecture,
              status: "PUBLISHED",
              id: { not: release.id },
              downloadToken: { not: null },
            },
            data: { downloadToken: null, downloadTokenExpiresAt: null },
          });
        const data =
          action === "publish"
            ? {
                status: "PUBLISHED" as const,
                publishedAt: new Date(),
                downloadToken: createDownloadToken(),
                downloadTokenExpiresAt: new Date(
                  Date.now() + APK_DOWNLOAD_LINK_TTL_SECONDS * 1000,
                ),
              }
            : action === "retire"
              ? {
                  status: "RETIRED" as const,
                  recommended: false,
                  downloadToken: null,
                  downloadTokenExpiresAt: null,
                }
              : { recommended: true };
        const result = await tx.appRelease.update({
          where: { id },
          data: { ...data, revision: { increment: 1 } },
          select: publicFields,
        });
        await tx.auditLog.create({
          data: {
            id: createSelfxId(),
            actorUserId: userId,
            action: `APP_RELEASE_${action.toUpperCase()}`,
            resourceType: "app_release",
            resourceId: id,
          },
        });
        return result;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ApiErrorException(
          409,
          "APP_RELEASE_CONFLICT",
          "Release changed. Refresh and retry.",
        );
      throw error;
    }
  }
  async download(
    id: string,
    publishedOnly: boolean,
    app: ReleaseApp = "KIOSK",
  ) {
    const release = await this.prisma.appRelease.findFirst({
      where: {
        id,
        ...(publishedOnly
          ? { status: "PUBLISHED" as const, packageName: releasePackage(app) }
          : {}),
      },
    });
    if (!release)
      throw new ApiErrorException(
        404,
        "APP_RELEASE_NOT_FOUND",
        "Release is unavailable.",
      );
    return release.status === "PUBLISHED"
      ? this.shortDownloadLink(release)
      : this.signedDownload(release);
  }
  async isPublished(id: string) {
    const release = await this.prisma.appRelease.findUnique({
      where: { id },
      select: { status: true },
    });
    return release?.status === "PUBLISHED";
  }
  async downloadPublished(id: string) {
    const release = await this.prisma.appRelease.findFirst({
      where: {
        id,
        status: "PUBLISHED",
        OR: [
          {
            packageName: {
              in: [releasePackage("KIOSK"), releasePackage("CUSTOMER")],
            },
            customAppId: null,
          },
          { customAppId: { not: null } },
        ],
      },
    });
    if (!release)
      throw new ApiErrorException(
        404,
        "APP_RELEASE_NOT_FOUND",
        "Release is unavailable.",
      );
    return this.shortDownloadLink(release);
  }
  async shareLink(id: string) {
    const release = await this.prisma.appRelease.findFirst({
      where: { id, status: "PUBLISHED" },
    });
    if (!release)
      throw new ApiErrorException(
        404,
        "APP_RELEASE_NOT_FOUND",
        "Published release is unavailable.",
      );
    return this.shortDownloadLink(release, true);
  }
  async resolveShortDownload(token: string): Promise<string> {
    const now = new Date();
    const release = await this.prisma.appRelease.findFirst({
      where: {
        downloadToken: token,
        status: "PUBLISHED",
        downloadTokenExpiresAt: { gt: now },
      },
      select: {
        objectKey: true,
        filename: true,
      },
    });
    if (!release)
      throw new ApiErrorException(
        410,
        "APP_RELEASE_LINK_EXPIRED",
        "This APK link has expired or was replaced. Copy the latest link from Apps & Downloads.",
      );
    return this.storage.createAppReleaseReadUrl({
      key: release.objectKey,
      expiresInSeconds: APK_DOWNLOAD_LINK_TTL_SECONDS,
      responseContentType: "application/vnd.android.package-archive",
      responseContentDisposition: `attachment; filename="${release.filename}"`,
    });
  }
  private async shortDownloadLink(
    release: {
      id: string;
      downloadToken: string | null;
      downloadTokenExpiresAt: Date | null;
    },
    renew = false,
  ) {
    const now = new Date();
    let token = release.downloadToken;
    let expiresAt = release.downloadTokenExpiresAt;
    if (renew || !token || !expiresAt || expiresAt <= now) {
      token = createDownloadToken();
      expiresAt = new Date(
        now.getTime() + APK_DOWNLOAD_LINK_TTL_SECONDS * 1000,
      );
      const updated = await this.prisma.appRelease.updateMany({
        where: {
          id: release.id,
          status: "PUBLISHED",
          downloadToken: release.downloadToken,
          downloadTokenExpiresAt: release.downloadTokenExpiresAt,
        },
        data: { downloadToken: token, downloadTokenExpiresAt: expiresAt },
      });
      if (!updated.count) {
        const current = await this.prisma.appRelease.findFirst({
          where: {
            id: release.id,
            status: "PUBLISHED",
            downloadTokenExpiresAt: { gt: now },
          },
          select: { downloadToken: true, downloadTokenExpiresAt: true },
        });
        if (!current?.downloadToken || !current.downloadTokenExpiresAt)
          throw new ApiErrorException(
            409,
            "APP_RELEASE_LINK_UNAVAILABLE",
            "A fresh APK link could not be created. Refresh and try again.",
          );
        token = current.downloadToken;
        expiresAt = current.downloadTokenExpiresAt;
      }
    }
    const configuredBase = process.env.SELFX_API_BASE_URL?.trim();
    const base = configuredBase?.replace(/\/+$/, "");
    const url = base ? `${base}/d/${token}` : `/d/${token}`;
    return {
      url,
      expiresAt,
      expiresInSeconds: Math.max(
        0,
        Math.floor((expiresAt.getTime() - now.getTime()) / 1000),
      ),
    };
  }
  private signedDownload(release: { objectKey: string; filename: string }) {
    return {
      url: this.storage.createAppReleaseReadUrl({
        key: release.objectKey,
        expiresInSeconds: APK_DOWNLOAD_LINK_TTL_SECONDS,
        responseContentType: "application/vnd.android.package-archive",
        responseContentDisposition: `attachment; filename="${release.filename}"`,
      }),
      expiresInSeconds: APK_DOWNLOAD_LINK_TTL_SECONDS,
    };
  }
  async customerUpdate(versionCode: number, architecture: string, sdk: number) {
    const release = await this.prisma.appRelease.findFirst({
      where: {
        packageName: releasePackage("CUSTOMER"),
        status: "PUBLISHED",
        versionCode: { gt: versionCode },
        architecture: { in: [architecture, "UNIVERSAL"] },
        minSdk: { lte: sdk },
      },
      orderBy: [{ versionCode: "desc" }, { id: "desc" }],
      select: publicFields,
    });
    return { update: release ?? null };
  }
}
