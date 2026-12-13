import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { IsIn, IsUUID } from "class-validator";
import type { FastifyRequest } from "fastify";
import { AuthService } from "../auth/auth.service.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import { StoreRbacService } from "../rbac/store-rbac.service.js";
import { STORE_PERMISSION_CODES } from "../rbac/store-permissions.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { CustomerStoreLaunchesService } from "./customer-store-launches.service.js";

export class StoreLaunchDto {
  @IsIn(["PRODUCT", "COLLECTION"]) kind!: "PRODUCT" | "COLLECTION";
  @IsUUID() resourceId!: string;
}
@Controller("api/v1/admin/stores/:storeId/customer-launches")
export class CustomerStoreLaunchesController {
  constructor(
    private readonly auth: AuthService,
    private readonly impersonation: StoreImpersonationService,
    private readonly rbac: StoreRbacService,
    private readonly launches: CustomerStoreLaunchesService,
  ) {}
  private async authorize(
    req: FastifyRequest,
    storeId: string,
    kind: StoreLaunchDto["kind"],
  ) {
    const user = await this.auth.requireAccessUser(req.headers.authorization);
    await this.impersonation.resolveStoreContext(
      user.id,
      storeId,
      user.authSessionId,
    );
    await this.rbac.requireStoreResourcePermission(
      user.id,
      storeId,
      kind === "PRODUCT"
        ? STORE_PERMISSION_CODES.productsManage
        : STORE_PERMISSION_CODES.storesUpdate,
      user.authSessionId,
    );
    return user;
  }
  @Get()
  @Header("Cache-Control", "private, no-store")
  async status(
    @Req() req: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Query() input: StoreLaunchDto,
  ) {
    await this.authorize(req, storeId, input.kind);
    return this.launches.status(storeId, input.kind, input.resourceId);
  }
  @Post()
  @Header("Cache-Control", "private, no-store")
  async announce(
    @Req() req: FastifyRequest,
    @Param("storeId", SelfxUuidParamPipe) storeId: string,
    @Body() input: StoreLaunchDto,
  ) {
    const actor = await this.authorize(req, storeId, input.kind);
    return this.launches.announce(storeId, actor.id, input);
  }
}
