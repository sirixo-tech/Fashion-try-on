import { Controller, Get, Header, HttpStatus, Post, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyRequest } from "fastify";

import { AuthService } from "../auth/auth.service.js";
import { PhotoBoothPresetsService } from "../kiosks/photo-booth-presets.service.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { TechnicalImageValidationError, validateTechnicalImageBuffer } from "../common/image-validation.js";
import {
  FunnyImageLabService,
} from "./funny-image-lab.service.js";
import { TRY_ON_LAB_MAX_IMAGE_BYTES } from "./try-on-lab.constants.js";

@ApiTags("Try-On Lab")
@ApiBearerAuth()
@Controller("api/v1/try-on-lab/funny-images")
export class FunnyImageLabController {
  constructor(
    private readonly auth: AuthService,
    private readonly lab: FunnyImageLabService,
    private readonly presets: PhotoBoothPresetsService,
  ) {}

  @Get("presets")
  @Header("Cache-Control", "private, no-store")
  async listPresets(@Req() request: FastifyRequest) {
    await this.auth.requireAccessUser(request.headers.authorization);
    this.lab.assertEnabled();
    return this.presets.listPublishedOptions();
  }

  @Post()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Generate a temporary photo transformation Lab result" })
  @ApiConsumes("multipart/form-data")
  async create(@Req() request: FastifyRequest) {
    await this.auth.requireAccessUser(request.headers.authorization);
    this.lab.assertEnabled();
    if (!request.isMultipart()) {
      throw invalidInput("Upload a photo and choose an image option.");
    }

    let image: { buffer: Buffer; mimeType: string } | undefined;
    const fields = new Map<string, string>();
    try {
      for await (const part of request.parts({
        limits: { files: 1, fileSize: TRY_ON_LAB_MAX_IMAGE_BYTES, fields: 4, parts: 5 },
      })) {
        if (part.type === "file") {
          if (part.fieldname !== "personImage" || image) throw invalidInput("Upload one person photo.");
          const buffer = await part.toBuffer();
          const metadata = validateTechnicalImageBuffer({
            buffer,
            declaredContentType: part.mimetype,
            maxBytes: TRY_ON_LAB_MAX_IMAGE_BYTES,
          });
          if (metadata.width * metadata.height > 24_000_000) {
            throw invalidInput("Choose a photo with no more than 24 megapixels.");
          }
          image = { buffer, mimeType: metadata.mimeType };
        } else {
          if (!["funny", "background", "frame"].includes(part.fieldname) ||
            typeof part.value !== "string" || fields.has(part.fieldname)) {
            throw invalidInput("Choose supported image options.");
          }
          fields.set(part.fieldname, part.value);
        }
      }
    } catch (error) {
      if (error instanceof ApiErrorException) throw error;
      if (error instanceof TechnicalImageValidationError) {
        throw invalidInput(error.message);
      }
      throw invalidInput("The photo could not be uploaded. Use a JPEG, PNG, or WebP up to 8 MB.");
    }
    const funny = fields.get("funny");
    const background = fields.get("background");
    const frame = fields.get("frame");
    if (!image || !funny || !background || !frame ||
      ![funny, background, frame].every((value) => /^[A-Z0-9_]{1,64}$/.test(value))) {
      throw invalidInput("Upload a photo and choose supported image options.");
    }
    if (funny === "NONE" && background === "NONE" && frame === "NONE") {
      throw invalidInput("Choose at least one image option.");
    }
    const [funnyPreset, backgroundPreset, framePreset] = await Promise.all([
      funny === "NONE" ? null : this.presets.requirePublished("FUNNY", funny),
      background === "NONE" ? null : this.presets.requirePublished("BACKGROUND", background),
      frame === "NONE" ? null : this.presets.requirePublished("FRAME", frame),
    ]);
    return this.lab.generateFromPresets({
      image: image.buffer,
      mimeType: image.mimeType,
      funny: funnyPreset,
      background: backgroundPreset,
      frame: framePreset,
      requestId: request.id,
    });
  }
}

function invalidInput(message: string): ApiErrorException {
  return new ApiErrorException(HttpStatus.BAD_REQUEST, "FUNNY_IMAGE_INPUT_INVALID", message);
}
