import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { loadAuthConfig } from "../auth/auth.config.js";
import { DatabaseModule } from "../database/database.module.js";
import { OrganizationsModule } from "../organizations/organizations.module.js";
import { RbacModule } from "../rbac/rbac.module.js";
import { ActivityController } from "./activity.controller.js";
import { ACTIVITY_CONFIG, ActivityService } from "./activity.service.js";

@Module({
  imports: [AuthModule, DatabaseModule, OrganizationsModule, RbacModule],
  controllers: [ActivityController],
  providers: [
    ActivityService,
    { provide: ACTIVITY_CONFIG, useFactory: () => loadAuthConfig() },
  ],
})
export class ActivityModule {}
