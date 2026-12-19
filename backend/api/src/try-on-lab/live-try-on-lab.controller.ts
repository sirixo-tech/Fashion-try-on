import {
  Body,
  Controller,
  Get,
  Header,
  HttpStatus,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyReply, FastifyRequest } from "fastify";

import { AuthService } from "../auth/auth.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { LiveTryOnLabService } from "./live-try-on-lab.service.js";

@ApiTags("Try-On Lab")
@ApiBearerAuth()
@Controller("api/v1/try-on-lab/live")
export class LiveTryOnLabController {
  constructor(
    private readonly auth: AuthService,
    private readonly liveTryOnLab: LiveTryOnLabService,
  ) {}

  @Get("settings")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Read Live Try-On Lab session settings" })
  async getSettings(@Req() request: FastifyRequest) {
    await this.auth.requireAccessUser(request.headers.authorization);
    return this.liveTryOnLab.getSettings();
  }

  @Post("sessions")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Create an authenticated Live Try-On Lab session" })
  async createSession(
    @Req() request: FastifyRequest,
    @Body() body: { capability?: unknown; queue?: unknown },
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await this.auth.requireAccessUser(request.headers.authorization);
    const idempotencyKey = request.headers["idempotency-key"];
    if (
      body?.capability !== "tryon" ||
      typeof body.queue !== "boolean" ||
      typeof idempotencyKey !== "string" ||
      !/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)
    ) {
      throw new ApiErrorException(
        HttpStatus.BAD_REQUEST,
        "LIVE_TRY_ON_SESSION_INPUT_INVALID",
        "The live session request is invalid.",
      );
    }

    const result = await this.liveTryOnLab.createSession({
      idempotencyKey,
      queue: body.queue,
    });
    reply.header("Cache-Control", "private, no-store");
    reply.code(result.status).send(result.payload);
  }
}
