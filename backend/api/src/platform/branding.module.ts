import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { BrandingService } from "./branding.service.js";
@Module({
  imports: [DatabaseModule],
  providers: [BrandingService, ObjectStorageService],
  exports: [BrandingService],
})
export class BrandingModule {}
