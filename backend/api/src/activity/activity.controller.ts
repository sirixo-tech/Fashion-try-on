import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AuthService } from "../auth/auth.service.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import {
  ActivityQueryDto,
  ActivityScopeQueryDto,
  ActivityStoresQueryDto,
} from "./activity.dto.js";
import { ActivityService } from "./activity.service.js";

@ApiTags("Activity")
@ApiBearerAuth()
@Controller("api/v1/activity")
export class ActivityController {
  constructor(
    private readonly auth: AuthService,
    private readonly activity: ActivityService,
  ) {}
  private actor(request: FastifyRequest) {
    return this.auth.requireAccessUser(request.headers.authorization);
  }
  @Get("access") @Header("Cache-Control", "no-store") async access(
    @Req() request: FastifyRequest,
    @Query() query: ActivityScopeQueryDto,
  ) {
    return this.activity.access(await this.actor(request), query);
  }
  @Get("events") @Header("Cache-Control", "no-store") async list(
    @Req() request: FastifyRequest,
    @Query() query: ActivityQueryDto,
  ) {
    return this.activity.list(await this.actor(request), query);
  }
  @Get("events/:id") @Header("Cache-Control", "no-store") async detail(
    @Req() request: FastifyRequest,
    @Param("id", SelfxUuidParamPipe) id: string,
    @Query() query: ActivityScopeQueryDto,
  ) {
    return this.activity.detail(await this.actor(request), id, query);
  }
  @Get("stores") @Header("Cache-Control", "no-store") async stores(
    @Req() request: FastifyRequest,
    @Query() query: ActivityStoresQueryDto,
  ) {
    return this.activity.stores(await this.actor(request), query);
  }
  @Get("export") async export(
    @Req() request: FastifyRequest,
    @Query() query: ActivityQueryDto,
    @Res() reply: FastifyReply,
  ) {
    const csv = await this.activity.export(
      await this.actor(request),
      query,
      request.id,
    );
    return reply
      .header("Cache-Control", "no-store")
      .header(
        "Content-Disposition",
        'attachment; filename="selfx-activity.csv"',
      )
      .type("text/csv; charset=utf-8")
      .send(csv);
  }
}
