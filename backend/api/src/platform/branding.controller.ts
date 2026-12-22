import {
  Controller,
  Get,
  Post,
  Delete,
  Req,
  Query,
  Header,
} from "@nestjs/common";
import { IsOptional, IsUUID } from "class-validator";
import type { FastifyRequest } from "fastify";
import { BrandingService } from "./branding.service.js";
import { AuthService } from "../auth/auth.service.js";
import { PlatformAuthorizationService } from "./platform-authorization.service.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { STORE_PERMISSION_CODES } from "../rbac/store-permissions.js";
import { ApiErrorException } from "../common/api-error.exception.js";
export class BrandingQuery {
  @IsOptional() @IsUUID() storeId?: string;
}
@Controller(["api/v1/branding", "api/v1/customer/app/branding"])
export class PublicBrandingController {
  constructor(private readonly branding: BrandingService) {}
  @Get() @Header("Cache-Control", "no-store") read(
    @Query() query: BrandingQuery,
  ) {
    return this.branding.read(query.storeId);
  }
}
@Controller("api/v1/admin/branding")
export class BrandingController {
  constructor(
    private readonly branding: BrandingService,
    private readonly auth: AuthService,
    private readonly platform: PlatformAuthorizationService,
    private readonly impersonation: StoreImpersonationService,
    private readonly rbac: StoreRbacService,
  ) {}
  private async authorize(
    req: FastifyRequest,
    storeId?: string,
    write = false,
  ) {
    const user = await this.auth.requireAccessUser(req.headers.authorization);
    if (storeId) {
      await this.impersonation.resolveStoreContext(
        user.id,
        storeId,
        user.authSessionId,
      );
      await this.rbac.requireStoreResourcePermission(
        user.id,
        storeId,
        write
          ? STORE_PERMISSION_CODES.storesUpdate
          : STORE_PERMISSION_CODES.storesView,
        user.authSessionId,
      );
    } else if (!(await this.platform.isSuperadmin(user.id, user.authSessionId)))
      throw new ApiErrorException(
        403,
        "PLATFORM_PERMISSION_DENIED",
        "Only Superadmin can manage platform branding.",
      );
    return user;
  }
  @Get() @Header("Cache-Control", "private, no-store") async read(
    @Req() req: FastifyRequest,
    @Query() q: BrandingQuery,
  ) {
    await this.authorize(req, q.storeId);
    return this.branding.read(q.storeId);
  }
  @Post() @Header("Cache-Control", "private, no-store") async upload(
    @Req() req: FastifyRequest,
    @Query() q: BrandingQuery,
  ) {
    const actor = await this.authorize(req, q.storeId, true);
    const file = await req.file({
      limits: { files: 1, fileSize: 2 * 1024 * 1024, fields: 0 },
    });
    if (!file)
      throw new ApiErrorException(
        400,
        "BRANDING_LOGO_REQUIRED",
        "Choose a logo to upload.",
      );
    const bytes = await file.toBuffer();
    if (file.file.truncated)
      throw new ApiErrorException(
        400,
        "BRANDING_LOGO_INVALID",
        "Choose a logo up to 2 MB.",
      );
    return this.branding.save({
      storeId: q.storeId,
      actorId: actor.id,
      bytes,
      mime: file.mimetype,
      authorize: () => this.authorize(req, q.storeId, true),
    });
  }
  @Delete() @Header("Cache-Control", "private, no-store") async remove(
    @Req() req: FastifyRequest,
    @Query() q: BrandingQuery,
  ) {
    const actor = await this.authorize(req, q.storeId, true);
    return this.branding.save({
      storeId: q.storeId,
      actorId: actor.id,
      authorize: () => this.authorize(req, q.storeId, true),
    });
  }
  @Post("favicon") @Header("Cache-Control", "private, no-store") async uploadFavicon(
    @Req() req: FastifyRequest,
    @Query() q: BrandingQuery,
  ) {
    const actor = await this.authorize(req, q.storeId, true);
    const file = await req.file({ limits: { files: 1, fileSize: 1024 * 1024, fields: 0 } });
    if (!file || file.fieldname !== "favicon")
      throw new ApiErrorException(400, "BRANDING_FAVICON_REQUIRED", "Choose a favicon to upload.");
    const bytes = await file.toBuffer();
    if (file.file.truncated)
      throw new ApiErrorException(400, "BRANDING_FAVICON_INVALID", "Choose a favicon up to 1 MB.");
    return this.branding.save({
      storeId: q.storeId,
      actorId: actor.id,
      bytes,
      mime: file.mimetype,
      kind: "favicon",
      authorize: () => this.authorize(req, q.storeId, true),
    });
  }
  @Delete("favicon") @Header("Cache-Control", "private, no-store") async removeFavicon(
    @Req() req: FastifyRequest,
    @Query() q: BrandingQuery,
  ) {
    const actor = await this.authorize(req, q.storeId, true);
    return this.branding.save({
      storeId: q.storeId,
      actorId: actor.id,
      kind: "favicon",
      authorize: () => this.authorize(req, q.storeId, true),
    });
  }
}
