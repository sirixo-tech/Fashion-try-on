import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { Type } from "class-transformer";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AuthService } from "../auth/auth.service.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import { PLATFORM_PERMISSIONS } from "../platform/platform-permissions.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import { CursorPaginationQueryDto } from "../common/pagination.dto.js";
import { AppReleasesService } from "./app-releases.service.js";
export class ReleaseListQuery extends CursorPaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number;
  @IsOptional()
  @IsIn(["ALL", "KIOSK", "CUSTOMER", "CUSTOM"])
  app?: "ALL" | "KIOSK" | "CUSTOMER" | "CUSTOM";
}

export class ReleaseActionDto {
  @IsIn(["publish", "recommend", "retire"]) action!:
    "publish" | "recommend" | "retire";
  @IsInt() @Min(0) revision!: number;
}

export class BeginAppReleaseUploadDto {
  @IsIn(["KIOSK", "CUSTOMER", "CUSTOM"])
  app!: "KIOSK" | "CUSTOMER" | "CUSTOM";
  @IsOptional() @IsUUID() companionAppId?: string;
  @IsOptional() @IsString() @MaxLength(120) appName?: string;
  @IsOptional() @IsString() @MaxLength(500) appDescription?: string;
  @IsString() @MaxLength(255) filename!: string;
  @IsInt() @Min(4) @Max(209715200) sizeBytes!: number;
  @IsString() @MaxLength(4000) releaseNotes!: string;
}
@Controller("api/v1/platform/app-releases")
export class AppReleasesController {
  constructor(
    private readonly auth: AuthService,
    private readonly platform: PlatformAuthorizationService,
    private readonly releases: AppReleasesService,
  ) {}
  private async authorize(request: FastifyRequest, manage = false) {
    const user = await this.auth.requireAccessUser(
      request.headers.authorization,
    );
    if (manage)
      await this.platform.requirePermission(
        user.id,
        PLATFORM_PERMISSIONS.appReleasesManage,
        user.authSessionId,
      );
    else if (
      !(await this.platform.hasPermission(
        user.id,
        PLATFORM_PERMISSIONS.appReleasesView,
        user.authSessionId,
      ))
    )
      await this.platform.requirePermission(
        user.id,
        PLATFORM_PERMISSIONS.appReleasesManage,
        user.authSessionId,
      );
    return user;
  }
  @Get("uploads")
  async uploads(@Req() request: FastifyRequest) {
    const user = await this.authorize(request, true);
    return this.releases.listUploads(user.id);
  }
  @Delete("uploads/:id")
  async dismissFailedUpload(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.dismissFailedUpload(user.id, id);
  }
  @Delete("apps/:id")
  async deleteCompanionApp(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.deleteCompanionApp(user.id, id);
  }
  @Delete(":id")
  async deleteRelease(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.deleteRelease(user.id, id);
  }
  @Post("uploads")
  async beginUpload(
    @Req() request: FastifyRequest,
    @Body() input: BeginAppReleaseUploadDto,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.beginUpload(user.id, input);
  }
  @Post("uploads/:id/complete")
  async completeUpload(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.completeUpload(user.id, id);
  }
  // Keep the legacy endpoint as a clear protocol error for older clients. Large
  // APK bytes must go directly to the signed private-storage URL.
  @Post()
  async upload(@Req() request: FastifyRequest): Promise<never> {
    await this.authorize(request, true);
    throw new ApiErrorException(
      410,
      "APK_UPLOAD_PROTOCOL_UPDATED",
      "Request a secure upload URL, upload the APK directly to private storage, then complete the upload.",
    );
  }
  @Get()
  async list(@Req() request: FastifyRequest, @Query() query: ReleaseListQuery) {
    await this.authorize(request);
    return this.releases.list(
      false,
      query.cursor,
      query.pageSize,
      query.app ?? "KIOSK",
      query.page,
    );
  }
  @Post(":id/action")
  async action(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
    @Body() input: ReleaseActionDto,
  ) {
    const user = await this.authorize(request, true);
    return this.releases.change(user.id, id, input.action, input.revision);
  }
  @Post(":id/download")
  async download(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const user = await this.authorize(request);
    if (await this.releases.isPublished(id))
      return this.releases.download(id, false);
    await this.platform.requirePermission(
      user.id,
      PLATFORM_PERMISSIONS.appReleasesManage,
      user.authSessionId,
    );
    return this.releases.download(id, false);
  }
  @Post(":id/share-link")
  async shareLink(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    await this.authorize(request);
    return this.releases.shareLink(id);
  }
}

@Controller("api/v1/apps/downloads")
export class SharedAppDownloadsController {
  constructor(
    private readonly auth: AuthService,
    private readonly releases: AppReleasesService,
  ) {}

  @Get()
  async list(@Req() request: FastifyRequest, @Query() query: ReleaseListQuery) {
    await this.auth.requireAccessUser(request.headers.authorization);
    return this.releases.listPublishedDownloads(
      query.cursor,
      query.pageSize,
      query.app === "ALL" ? undefined : query.app,
      query.page,
    );
  }

  @Post(":id/download")
  async download(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    await this.auth.requireAccessUser(request.headers.authorization);
    return this.releases.downloadPublished(id);
  }

  @Post(":id/share-link")
  async shareLink(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    await this.auth.requireAccessUser(request.headers.authorization);
    return this.releases.shareLink(id);
  }
}

@Controller("api/v1/admin/stores/:storeId/app-releases")
export class StoreAppDownloadsController {
  constructor(
    private readonly auth: AuthService,
    private readonly rbac: StoreRbacService,
    private readonly impersonation: StoreImpersonationService,
    private readonly releases: AppReleasesService,
  ) {}
  private async authorize(request: FastifyRequest, storeId: string) {
    const user = await this.auth.requireAccessUser(
      request.headers.authorization,
    );
    await this.impersonation.resolveStoreContext(
      user.id,
      storeId,
      user.authSessionId,
    );
    await this.rbac.requireStoreResourcePermission(
      user.id,
      storeId,
      "kiosks.view",
      user.authSessionId,
    );
    const access = await this.rbac.effectivePermissions(
      user.id,
      storeId,
      false,
      user.authSessionId,
    );
    if (
      !access.featureKeys.some((key) =>
        ["KIOSK_MANAGEMENT", "KIOSK_RENTAL"].includes(key),
      )
    )
      throw new ApiErrorException(
        403,
        "SELFX_FEATURE_UNAVAILABLE",
        "Your Store plan does not include kiosk access.",
      );
  }
  @Get()
  async list(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Query() query: ReleaseListQuery,
  ) {
    await this.authorize(request, storeId);
    return this.releases.list(true, query.cursor, query.pageSize, "KIOSK", query.page);
  }
  @Post(":id/download")
  async download(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    await this.authorize(request, storeId);
    return this.releases.download(id, true);
  }
}

@Controller("d")
export class PublicAppReleaseDownloadController {
  constructor(private readonly releases: AppReleasesService) {}

  @Get(":token")
  async download(
    @Param("token") token: string,
    @Res() reply: FastifyReply,
  ) {
    if (!/^[A-Za-z0-9_-]{12}$/.test(token))
      throw new ApiErrorException(
        404,
        "APP_RELEASE_LINK_NOT_FOUND",
        "This APK download link was not found.",
      );
    const url = await this.releases.resolveShortDownload(token);
    reply.header("Cache-Control", "private, no-store");
    return reply.redirect(url, 302);
  }
}
