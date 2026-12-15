import { Body, Controller, Get, Header, Param, Put, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { FastifyRequest } from "fastify";
import { AuthService } from "../auth/auth.service.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import {
  STORE_PERMISSION_CODES,
  type StorePermissionCode,
} from "../rbac/store-permissions.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { StoreImpersonationService } from "./store-impersonation.service.js";
import { UpdateStorefrontContentDto } from "./dto/storefront-content.dto.js";
import { StorefrontContentService } from "./storefront-content.service.js";

@ApiTags("Storefront content")
@ApiBearerAuth()
@Controller("api/v1/admin/stores/:storeId/storefront/content")
export class StorefrontContentController {
  constructor(
    private readonly auth: AuthService,
    private readonly impersonation: StoreImpersonationService,
    private readonly rbac: StoreRbacService,
    private readonly content: StorefrontContentService,
  ) {}
  @Get()
  @Header("Cache-Control", "private, no-store")
  async get(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ) {
    await this.authorize(request, storeId, STORE_PERMISSION_CODES.storesView);
    return this.content.get(storeId);
  }
  @Put()
  @Header("Cache-Control", "private, no-store")
  async save(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() input: UpdateStorefrontContentDto,
  ) {
    const user = await this.authorize(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.content.save(storeId, user.id, input);
  }
  private async authorize(
    request: FastifyRequest,
    storeId: string,
    permission: StorePermissionCode,
  ) {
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
      permission,
      user.authSessionId,
    );
    return user;
  }
}
