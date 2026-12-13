import {
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { Type } from "class-transformer";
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
import type { FastifyRequest } from "fastify";
import { CustomerAuthService } from "./customer-auth.service.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import { CustomerCatalogActionsService } from "./customer-catalog-actions.service.js";

export class CustomerDiscoveryQueryDto {
  @IsOptional() @IsIn(["ALL", "MEN", "WOMEN"]) audience?:
    "ALL" | "MEN" | "WOMEN";
  @IsOptional() @IsString() @MaxLength(120) search?: string;
  @IsOptional() @IsUUID() storeId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @IsString() @MaxLength(2048) cursor?: string;
  @IsOptional() @IsIn(["RECOMMENDED", "NAME_ASC", "NAME_DESC"]) sort?:
    "RECOMMENDED" | "NAME_ASC" | "NAME_DESC";
}

@Controller("api/v1/customer/discovery")
export class CustomerDiscoveryController {
  constructor(
    private readonly auth: CustomerAuthService,
    private readonly discovery: CustomerDiscoveryService,
    private readonly actions: CustomerCatalogActionsService,
  ) {}
  @Get("products")
  @Header("Cache-Control", "no-store")
  async list(
    @Req() req: FastifyRequest,
    @Query() query: CustomerDiscoveryQueryDto,
  ) {
    await this.auth.requireCustomer(req.headers.authorization);
    return this.discovery.list(query);
  }
  @Get("products/:id")
  @Header("Cache-Control", "no-store")
  async product(@Req() req: FastifyRequest, @Param("id") id: string) {
    await this.auth.requireCustomer(req.headers.authorization);
    return this.discovery.product(id);
  }
  @Get("stores/:id")
  @Header("Cache-Control", "no-store")
  async store(
    @Req() req: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    await this.auth.requireCustomer(req.headers.authorization);
    return this.discovery.store(id);
  }
  @Get("following")
  @Header("Cache-Control", "no-store")
  async following(@Req() req: FastifyRequest) {
    const { customer } = await this.auth.requireCustomer(
      req.headers.authorization,
    );
    return this.actions.following(customer.id);
  }
  @Put("stores/:id/follow")
  @Header("Cache-Control", "no-store")
  async follow(
    @Req() req: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const { customer } = await this.auth.requireCustomer(
      req.headers.authorization,
    );
    return this.actions.follow(customer.id, id);
  }
  @Delete("stores/:id/follow")
  @Header("Cache-Control", "no-store")
  async unfollow(
    @Req() req: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
  ) {
    const { customer } = await this.auth.requireCustomer(
      req.headers.authorization,
    );
    return this.actions.unfollow(customer.id, id);
  }
}
