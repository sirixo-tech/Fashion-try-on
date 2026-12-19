import { Body, Controller, Get, Header, HttpStatus, Param, Post, Req, Res } from "@nestjs/common";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { type FastifyReply, type FastifyRequest } from "fastify";

import { ApiErrorException } from "../common/api-error.exception.js";
import { SelfxUuidParamPipe } from "../common/uuid-param.pipe.js";
import { KioskService } from "./kiosk.service.js";
import { KioskLiveTryOnService, maxLiveRecordingBytes } from "./kiosk-live-try-on.service.js";

@ApiTags("Kiosk Live Try-On")
@ApiBearerAuth()
@Controller("api/v1/kiosk/live-try-on")
export class KioskLiveTryOnController {
  constructor(private readonly kiosks: KioskService, private readonly live: KioskLiveTryOnService) {}

  @Get("settings")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Get authorized kiosk Live Try-On settings" })
  async settings(@Req() request: FastifyRequest) {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    return this.live.getSettings(device);
  }

  @Post("sessions")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Create a device-authenticated live session" })
  async createSession(
    @Req() request: FastifyRequest,
    @Body() body: { productId?: unknown; queue?: unknown; consentAccepted?: unknown },
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    const requestId = request.headers["idempotency-key"];
    if (typeof requestId !== "string" || !uuid(requestId) ||
        typeof body?.productId !== "string" || !uuid(body.productId) ||
        typeof body.queue !== "boolean" || body.consentAccepted !== true) throw invalidInput();
    const result = await this.live.createSession({
      device, productId: body.productId, requestId, queue: body.queue,
    });
    reply.header("Cache-Control", "private, no-store");
    reply.code(result.status).send(result.payload);
  }

  @Post("sessions/:sessionId/recording")
  @Header("Cache-Control", "private, no-store")
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Save a consented kiosk live session video for download" })
  async recording(
    @Req() request: FastifyRequest,
    @Param("sessionId", SelfxUuidParamPipe) sessionId: string,
  ) {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    if (!request.isMultipart()) throw invalidInput();
    let video: Buffer | null = null;
    try {
      for await (const part of request.parts({ limits: { files: 1, fields: 0, parts: 1, fileSize: maxLiveRecordingBytes } })) {
        if (part.type !== "file" || part.fieldname !== "video" || part.mimetype !== "video/webm" || video) throw invalidInput();
        video = await part.toBuffer();
      }
    } catch {
      throw invalidInput();
    }
    if (!video || video.length < 4 || video.readUInt32BE(0) !== 0x1a45dfa3) throw invalidInput();
    return this.live.saveRecording({ device, sessionId, body: video });
  }
}

@ApiTags("Public Live Try-On")
@Controller("api/v1/public/live-try-on")
export class PublicKioskLiveTryOnController {
  constructor(private readonly live: KioskLiveTryOnService) {}

  @Get(":token")
  @Header("Cache-Control", "private, no-store")
  async read(@Param("token") token: string) {
    return this.live.readRecording(token);
  }
}

function uuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function invalidInput(): ApiErrorException {
  return new ApiErrorException(HttpStatus.BAD_REQUEST, "LIVE_TRY_ON_INPUT_INVALID", "Live Try-On request is invalid.");
}
