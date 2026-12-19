import { Controller, Get, Header, HttpStatus, Optional, Param, Post, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { type FastifyRequest } from "fastify";

import { ApiErrorException } from "../common/api-error.exception.js";
import { TechnicalImageValidationError, validateTechnicalImageBuffer } from "../common/image-validation.js";
import { PrismaService } from "../database/prisma.service.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { selectedStoreKioskModules } from "../stores/store-kiosk-modules.js";
import {
  FunnyImageLabService,
  isFunnyImageOption,
} from "../try-on-lab/funny-image-lab.service.js";
import { KioskService } from "./kiosk.service.js";
import { KioskPhotoBoothResultsService } from "./kiosk-photo-booth-results.service.js";

const maxImageBytes = 8 * 1024 * 1024;

@ApiTags("Kiosk Photo Booth")
@ApiBearerAuth()
@Controller("api/v1/kiosk/photo-booth")
export class KioskPhotoBoothController {
  constructor(
    private readonly kiosks: KioskService,
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly generator: FunnyImageLabService,
    @Optional() private readonly results?: KioskPhotoBoothResultsService,
  ) {}

  @Post("generate")
  @Header("Cache-Control", "private, no-store")
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Generate a Photo Booth image for an authorized kiosk" })
  async generate(@Req() request: FastifyRequest) {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    if (!device.organizationId) {
      throw unavailable();
    }
    const [store, featureKeys] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: device.organizationId },
        select: { settings: true },
      }),
      this.entitlements.getStoreFeatureKeys(device.organizationId),
    ]);
    if (!store || !featureKeys.includes("FUNNY_IMAGES") ||
      !selectedStoreKioskModules(store.settings, ["FUNNY_IMAGES", "GARMENTS", "JEWELLERY"]).includes("FUNNY_IMAGES")) {
      throw unavailable();
    }
    if (!request.isMultipart()) throw invalidInput();
    const fields = new Map<string, string>();
    let image: { buffer: Buffer; mimeType: string } | null = null;
    try {
      for await (const part of request.parts({
        limits: { files: 1, fileSize: maxImageBytes, fields: 3, parts: 4 },
      })) {
        if (part.type === "file") {
          if (part.fieldname !== "personImage" || image) throw invalidInput();
          const buffer = await part.toBuffer();
          const metadata = validateTechnicalImageBuffer({
            buffer, declaredContentType: part.mimetype, maxBytes: maxImageBytes,
          });
          if (metadata.width * metadata.height > 24_000_000) throw invalidInput();
          image = { buffer, mimeType: metadata.mimeType };
        } else {
          if (!["category", "option", "consentAcceptedAt"].includes(part.fieldname) ||
            typeof part.value !== "string" || fields.has(part.fieldname)) throw invalidInput();
          fields.set(part.fieldname, part.value);
        }
      }
    } catch (error) {
      if (error instanceof ApiErrorException) throw error;
      if (error instanceof TechnicalImageValidationError) throw invalidInput();
      throw invalidInput();
    }
    if (!image) throw invalidInput();
    const category = fields.get("category");
    const option = fields.get("option");
    const consentAcceptedAt = new Date(fields.get("consentAcceptedAt") ?? "");
    if (!Number.isFinite(consentAcceptedAt.getTime()) ||
      consentAcceptedAt.getTime() > Date.now() + 60_000 ||
      consentAcceptedAt.getTime() < Date.now() - 30 * 60_000) throw invalidInput();
    if (!option || option === "NONE") throw invalidInput();
    const choices = category === "FUNNY" && isFunnyImageOption("FUNNY", option)
      ? { funny: option, background: "NONE" as const, frame: "NONE" as const }
      : category === "BACKGROUND" && isFunnyImageOption("BACKGROUND", option)
      ? { funny: "NONE" as const, background: option, frame: "NONE" as const }
      : category === "FRAME" && isFunnyImageOption("FRAME", option)
      ? { funny: "NONE" as const, background: "NONE" as const, frame: option }
      : null;
    if (!choices) throw invalidInput();
    const generated = await this.generator.generateForKiosk({
      image: image.buffer, mimeType: image.mimeType, requestId: request.id, ...choices,
    });
    if (!this.results) return generated;
    const share = await this.results.create({
      organizationId: device.organizationId,
      kioskDeviceId: device.id,
      imageDataUri: generated.imageDataUri,
      consentAcceptedAt,
    });
    return { ...generated, ...share };
  }
}

@ApiTags("Public Photo Booth")
@Controller("api/v1/public/photo-booth")
export class PublicPhotoBoothController {
  constructor(private readonly results: KioskPhotoBoothResultsService) {}

  @Get(":token")
  @Header("Cache-Control", "private, no-store")
  async read(@Param("token") token: string) {
    return this.results.read(token);
  }
}

function unavailable(): ApiErrorException {
  return new ApiErrorException(HttpStatus.FORBIDDEN, "PHOTO_BOOTH_UNAVAILABLE", "Photo Booth is not enabled for this Store.");
}

function invalidInput(): ApiErrorException {
  return new ApiErrorException(HttpStatus.BAD_REQUEST, "PHOTO_BOOTH_INPUT_INVALID", "Choose a supported look and a JPEG, PNG, or WebP photo up to 8 MB.");
}
