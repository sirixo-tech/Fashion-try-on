import { BrandingModule } from "../platform/branding.module.js";
import { CustomerOutfitSchedulesController } from "./customer-outfit-schedules.controller.js";
import { CustomerOutfitSchedulesService } from "./customer-outfit-schedules.service.js";
import { CustomerWardrobeService } from "./customer-wardrobe.service.js";
import { CustomerWardrobeController } from "./customer-wardrobe.controller.js";
import { Module } from "@nestjs/common";
import { CustomerDiscoveryController } from "./customer-discovery.controller.js";
import { CustomerDiscoveryService } from "./customer-discovery.service.js";
import { CustomerCatalogActionsService } from "./customer-catalog-actions.service.js";
import { CustomerStoreLaunchesService } from "./customer-store-launches.service.js";
import { CustomerStoreLaunchesController } from "./customer-store-launches.controller.js";
import {
  AdminContentReportsController,
  CustomerContentReportsController,
} from "../content-reports/content-reports.controller.js";
import { ContentReportsService } from "../content-reports/content-reports.service.js";
import { JwtService } from "@nestjs/jwt";
import { DatabaseModule } from "../database/database.module.js";
import { MailModule } from "../mail/mail.module.js";
import { PasswordService } from "../auth/password.service.js";
import { CustomerAuthController } from "./customer-auth.controller.js";
import { CustomerAuthService } from "./customer-auth.service.js";
import { CustomerIdentityClient } from "./customer-identity.client.js";
import { AuthModule } from "../auth/auth.module.js";
import { PlatformAuthorizationService } from "../platform/platform-authorization.service.js";
import { CustomerMetricsController } from "./customer-metrics.controller.js";
import { CustomerMetricsService } from "./customer-metrics.service.js";
import { CustomerExperienceService } from "./customer-experience.service.js";
import {
  CustomerExperienceController,
  CustomerStoreQrController,
} from "./customer-experience.controller.js";
import { TryOnModule } from "../try-on/try-on.module.js";
import { EntitlementsModule } from "../entitlements/entitlements.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { RbacModule } from "../rbac/rbac.module.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { StoreImpersonationService } from "../stores/store-impersonation.service.js";
import { MailCrypto } from "../mail/mail-crypto.js";
import { AppsModule } from "../apps/apps.module.js";
import {
  CustomerAppController,
  CustomerNotificationsController,
} from "./customer-app.controller.js";
import { CustomerNotificationsService } from "./customer-notifications.service.js";
import { CustomerPushSender } from "./customer-push.sender.js";
import { CustomerPhoneClient } from "./customer-phone.client.js";
import { CustomerProfilePhotoController } from "./customer-profile-photo.controller.js";
import { CustomerProfilePhotoService } from "./customer-profile-photo.service.js";
import { CustomerAvatarController } from "./customer-avatar.controller.js";
import { CustomerMobilePlansController } from "./customer-mobile-plans.controller.js";
import { CustomerMobilePaymentsService } from "./customer-mobile-payments.service.js";
import {
  CustomerMobilePaymentsController,
  AdminMobilePaymentsController,
} from "./customer-mobile-payments.controller.js";
@Module({
  imports: [
    BrandingModule,
    DatabaseModule,
    MailModule,
    AuthModule,
    TryOnModule,
    EntitlementsModule,
    CatalogModule,
    RbacModule,
    AppsModule,
  ],
  controllers: [
    CustomerStoreLaunchesController,
    CustomerDiscoveryController,
    CustomerOutfitSchedulesController,
    CustomerWardrobeController,
    AdminContentReportsController,
    CustomerContentReportsController,
    CustomerAvatarController,
    CustomerMobilePlansController,
    CustomerMobilePaymentsController,
    AdminMobilePaymentsController,
    CustomerProfilePhotoController,
    CustomerAuthController,
    CustomerMetricsController,
    CustomerExperienceController,
    CustomerStoreQrController,
    CustomerAppController,
    CustomerNotificationsController,
  ],
  providers: [
    CustomerStoreLaunchesService,
    CustomerCatalogActionsService,
    CustomerDiscoveryService,
    CustomerOutfitSchedulesService,
    CustomerWardrobeService,
    ContentReportsService,
    CustomerProfilePhotoService,
    CustomerMobilePaymentsService,
    CustomerPhoneClient,
    CustomerAuthService,
    CustomerNotificationsService,
    CustomerPushSender,
    MailCrypto,
    CustomerExperienceService,
    ObjectStorageService,
    StoreImpersonationService,
    CustomerIdentityClient,
    CustomerMetricsService,
    PlatformAuthorizationService,
    PasswordService,
    JwtService,
  ],
  exports: [CustomerAuthService],
})
export class CustomerModule {}
