import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyRequest } from "fastify";
import { AuthService } from "../auth/auth.service.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import {
  STORE_PERMISSION_CODES,
  type StorePermissionCode,
} from "../rbac/store-permissions.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { StoreImpersonationService } from "./store-impersonation.service.js";
import {
  CreateStorefrontHomepageAssetUploadDto,
  UpdateStorefrontHomepageDto,
} from "./dto/storefront-homepage.dto.js";
import { StorefrontHomepageService } from "./storefront-homepage.service.js";

@ApiTags("Storefront Homepage Draft")
@ApiBearerAuth()
@Controller("api/v1/admin/stores/:storeId/storefront/homepage")
export class StorefrontHomepageController {
  constructor(
    private readonly auth: AuthService,
    private readonly impersonation: StoreImpersonationService,
    private readonly rbac: StoreRbacService,
    private readonly homepage: StorefrontHomepageService,
  ) {}

  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Read a Store's private storefront homepage draft" })
  async get(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
  ) {
    await this.requireStorePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesView,
    );
    return this.homepage.get(storeId);
  }

  @Put()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Save a Store's private storefront homepage draft" })
  async save(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() input: UpdateStorefrontHomepageDto,
  ) {
    const user = await this.requireStorePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.homepage.save(storeId, user.id, input);
  }

  @Post("assets/upload-intent")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Create a Storefront image upload URL" })
  async createAssetUploadIntent(
    @Req() request: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() input: CreateStorefrontHomepageAssetUploadDto,
  ) {
    await this.requireStorePermission(
      request,
      storeId,
      STORE_PERMISSION_CODES.storesUpdate,
    );
    return this.homepage.createAssetUploadIntent(storeId, input);
  }

  private async requireStorePermission(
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
