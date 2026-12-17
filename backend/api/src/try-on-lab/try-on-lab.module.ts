import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { TryOnModule } from "../try-on/try-on.module.js";
import { FunnyImageLabController } from "./funny-image-lab.controller.js";
import { FunnyImageLabService } from "./funny-image-lab.service.js";
import { JewelleryTryOnLabController } from "./jewellery-try-on-lab.controller.js";
import { JewelleryTryOnLabRunRegistryService } from "./jewellery-try-on-lab-run-registry.service.js";
import { JewelleryTryOnLabService } from "./jewellery-try-on-lab.service.js";
import { TryOnLabController } from "./try-on-lab.controller.js";
import { TryOnLabRunRegistryService } from "./try-on-lab-run-registry.service.js";
import { TryOnLabService } from "./try-on-lab.service.js";

@Module({
  imports: [AuthModule, TryOnModule],
  controllers: [TryOnLabController, JewelleryTryOnLabController, FunnyImageLabController],
  providers: [
    TryOnLabRunRegistryService,
    TryOnLabService,
    JewelleryTryOnLabRunRegistryService,
    JewelleryTryOnLabService,
    FunnyImageLabService,
  ],
})
export class TryOnLabModule {}
