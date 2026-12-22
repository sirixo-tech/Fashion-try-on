import { Body, Controller, Delete, Get, Header, HttpStatus, Optional, Param, Patch, Post, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { type FastifyRequest } from "fastify";

import { ApiErrorException } from "../common/api-error.exception.js";
import { TechnicalImageValidationError, validateTechnicalImageBuffer } from "../common/image-validation.js";
import { PrismaService } from "../database/prisma.service.js";
import { EntitlementsService } from "../entitlements/entitlements.service.js";
import { AuthService } from "../auth/auth.service.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import { selectedStoreKioskModules } from "../stores/store-kiosk-modules.js";
import {
  FunnyImageLabService,
} from "../try-on-lab/funny-image-lab.service.js";
import { KioskService } from "./kiosk.service.js";
import { KioskPhotoBoothResultsService } from "./kiosk-photo-booth-results.service.js";
import { PhotoBoothPresetsService } from "./photo-booth-presets.service.js";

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
    private readonly presets: PhotoBoothPresetsService,
    @Optional() private readonly results?: KioskPhotoBoothResultsService,
  ) {}

  @Get("presets")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List published Photo Booth presets for an authorized kiosk" })
  async listPresets(@Req() request: FastifyRequest) {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    await this.requirePhotoBoothEnabled(device.organizationId);
    return this.presets.listPublished();
  }

  @Post("generate")
  @Header("Cache-Control", "private, no-store")
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Generate a Photo Booth image for an authorized kiosk" })
  async generate(@Req() request: FastifyRequest) {
    const device = await this.kiosks.requireDevice(request.headers.authorization);
    if (!device.organizationId) {
      throw unavailable();
    }
    await this.requirePhotoBoothEnabled(device.organizationId);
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
    if (!category || !option) throw invalidInput();
    const preset = await this.presets.requirePublished(category, option);
    const generated = await this.generator.generatePhotoBoothPreset({
      image: image.buffer,
      mimeType: image.mimeType,
      category: preset.category,
      code: preset.code,
      instructions: preset.instructions,
      frameConfig: preset.frameConfig,
      requestId: request.id,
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

  private async requirePhotoBoothEnabled(organizationId: string | null) {
    if (!organizationId) throw unavailable();
    const [store, featureKeys] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { settings: true },
      }),
      this.entitlements.getStoreFeatureKeys(organizationId),
    ]);
    if (!store || !featureKeys.includes("FUNNY_IMAGES") ||
      !selectedStoreKioskModules(store.settings, ["FUNNY_IMAGES", "GARMENTS", "JEWELLERY"]).includes("FUNNY_IMAGES"))
      throw unavailable();
  }
}

@ApiTags("Admin Photo Booth Library")
@ApiBearerAuth()
@Controller("api/v1/admin/photo-booth-presets")
export class AdminPhotoBoothPresetsController {
  constructor(
    private readonly auth: AuthService,
    private readonly platform: PlatformAuthorizationService,
    private readonly presets: PhotoBoothPresetsService,
  ) {}

  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List Photo Booth presets" })
  async list(@Req() request: FastifyRequest) {
    const actor = await this.requirePermission(request, "PHOTO_BOOTH_PRESETS_VIEW");
    const canManage = await this.platform.hasPermission(
      actor.id,
      "PHOTO_BOOTH_PRESETS_MANAGE",
      actor.authSessionId,
    );
    return this.presets.listAll(canManage);
  }

  @Post()
  @Header("Cache-Control", "private, no-store")
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Create a draft Photo Booth preset" })
  async create(@Req() request: FastifyRequest) {
    const actor = await this.requirePermission(request, "PHOTO_BOOTH_PRESETS_MANAGE");
    const uploaded = await readPresetUpload(request, true);
    return this.presets.create(uploaded.input, uploaded.thumbnail!, actor.id);
  }

  @Patch(":id")
  @Header("Cache-Control", "private, no-store")
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Update a Photo Booth preset draft" })
  async update(@Req() request: FastifyRequest, @Param("id") id: string) {
    validatePresetId(id);
    const actor = await this.requirePermission(request, "PHOTO_BOOTH_PRESETS_MANAGE");
    const uploaded = await readPresetUpload(request, false);
    return this.presets.update(id, uploaded.input, uploaded.thumbnail ?? null, actor.id);
  }

  @Patch(":id/status")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Publish or archive a Photo Booth preset" })
  async setStatus(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Body() body: { status?: unknown; version?: unknown },
  ) {
    validatePresetId(id);
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw invalidPresetInput();
    const actor = await this.requirePermission(request, "PHOTO_BOOTH_PRESETS_MANAGE");
    return this.presets.setStatus(id, body.status, body.version, actor.id);
  }

  @Delete(":id")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Delete a Photo Booth preset" })
  async remove(@Req() request: FastifyRequest, @Param("id") id: string, @Body() body: { version?: unknown }) {
    validatePresetId(id);
    const actor = await this.requirePermission(request, "PHOTO_BOOTH_PRESETS_MANAGE");
    return this.presets.remove(id, body?.version, actor.id);
  }

  private async requirePermission(
    request: FastifyRequest,
    permission: "PHOTO_BOOTH_PRESETS_VIEW" | "PHOTO_BOOTH_PRESETS_MANAGE",
  ) {
    const actor = await this.auth.requireAccessUser(request.headers.authorization);
    await this.platform.requirePermission(
      actor.id,
      permission,
      actor.authSessionId,
    );
    return actor;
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

async function readPresetUpload(request: FastifyRequest, required: true): Promise<{
  input: unknown;
  thumbnail: { bytes: Buffer; mimeType: string };
}>;
async function readPresetUpload(request: FastifyRequest, required: false): Promise<{
  input: unknown;
  thumbnail?: { bytes: Buffer; mimeType: string };
}>;
async function readPresetUpload(
  request: FastifyRequest,
  required: boolean,
): Promise<{
  input: unknown;
  thumbnail?: { bytes: Buffer; mimeType: string };
}> {
  if (!request.isMultipart()) throw invalidPresetInput();
  let input: unknown;
  let thumbnail: { bytes: Buffer; mimeType: string } | undefined;
  try {
    for await (const part of request.parts({ limits: { files: 1, fileSize: 2 * 1024 * 1024, fields: 1, parts: 2 } })) {
      if (part.type === "file") {
        if (part.fieldname !== "thumbnail" || thumbnail) throw invalidPresetInput();
        const bytes = await part.toBuffer();
        const metadata = validateTechnicalImageBuffer({ buffer: bytes, declaredContentType: part.mimetype, maxBytes: 2 * 1024 * 1024 });
        if (metadata.width * metadata.height > 16_000_000) throw invalidPresetInput();
        thumbnail = { bytes, mimeType: metadata.mimeType };
      } else {
        if (part.fieldname !== "preset" || input !== undefined || typeof part.value !== "string") throw invalidPresetInput();
        try { input = JSON.parse(part.value) as unknown; } catch { throw invalidPresetInput(); }
      }
    }
  } catch (error) {
    if (error instanceof ApiErrorException) throw error;
    if (error instanceof TechnicalImageValidationError) throw invalidPresetInput();
    throw invalidPresetInput();
  }
  if (input === undefined || (required && !thumbnail)) throw invalidPresetInput();
  return { input, thumbnail };
}

function validatePresetId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw invalidPresetInput();
}

function invalidPresetInput() {
  return new ApiErrorException(HttpStatus.BAD_REQUEST, "PHOTO_BOOTH_PRESET_INVALID", "Choose a valid preset and thumbnail.");
}
