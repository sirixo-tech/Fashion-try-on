import { PlatformRole } from "@prisma/client";

// Historic rows may remain for audit compatibility, but are no longer assignable.
export const RETIRED_PLATFORM_PERMISSION_CODES = [
  "PLATFORM_PRODUCTS_VIEW",
  "PLATFORM_PRODUCTS_MANAGE",
  "KIOSKS_VIEW",
  "KIOSKS_PAIR",
  "KIOSKS_UPDATE",
  "KIOSKS_ASSIGN",
  "KIOSKS_REVOKE",
  "KIOSKS_DELETE",
  "KIOSKS_CONFIGURE",
];

export const PLATFORM_PERMISSIONS = {
  auditLogsView: "AUDIT_LOGS_VIEW",
  auditLogsExport: "AUDIT_LOGS_EXPORT",
  organizationApplicationReview: "ORGANIZATION_APPLICATION_REVIEW",
  organizationApplicationApprove: "ORGANIZATION_APPLICATION_APPROVE",
  organizationApplicationReject: "ORGANIZATION_APPLICATION_REJECT",
  organizationActivate: "ORGANIZATION_ACTIVATE",
  organizationSuspend: "ORGANIZATION_SUSPEND",
  storesView: "STORES_VIEW",
  storesCreate: "STORES_CREATE",
  storesUpdate: "STORES_UPDATE",
  storesDeactivate: "STORES_DEACTIVATE",
  storeUsersView: "STORE_USERS_VIEW",
  storeUsersManage: "STORE_USERS_MANAGE",
  storeRolesView: "STORE_ROLES_VIEW",
  storeRolesManage: "STORE_ROLES_MANAGE",
  usageView: "USAGE_VIEW",
  pricingView: "PRICING_VIEW",
  pricingManage: "PRICING_MANAGE",
  integrationsView: "INTEGRATIONS_VIEW",
  integrationsManage: "INTEGRATIONS_MANAGE",
  developerApiView: "DEVELOPER_API_VIEW",
  developerApiManage: "DEVELOPER_API_MANAGE",
  storeImpersonation: "STORE_IMPERSONATION",
  permissionsView: "PERMISSIONS_VIEW",
  permissionsManage: "PERMISSIONS_MANAGE",
  platformRolesManage: "PLATFORM_ROLES_MANAGE",
  platformUsersManage: "PLATFORM_USERS_MANAGE",
  appReleasesView: "APP_RELEASES_VIEW",
  appReleasesManage: "APP_RELEASES_MANAGE",
  contentReportsView: "CONTENT_REPORTS_VIEW",
  contentReportsManage: "CONTENT_REPORTS_MANAGE",
  photoBoothPresetsView: "PHOTO_BOOTH_PRESETS_VIEW",
  photoBoothPresetsManage: "PHOTO_BOOTH_PRESETS_MANAGE",
} as const;

export type PlatformPermission =
  (typeof PLATFORM_PERMISSIONS)[keyof typeof PLATFORM_PERMISSIONS];

export type PlatformPermissionDefinition = {
  code: PlatformPermission;
  module: string;
  action: string;
  label: string;
  description: string;
  applicability: "PLATFORM_ONLY";
};

export const PLATFORM_PERMISSION_REGISTRY: readonly PlatformPermissionDefinition[] =
  [
    {
      code: PLATFORM_PERMISSIONS.auditLogsView,
      module: "platform.audit",
      action: "view",
      label: "View Activity Logs",
      description:
        "View sanitized audit records across the Platform and Stores.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.auditLogsExport,
      module: "platform.audit",
      action: "export",
      label: "Export Activity Logs",
      description: "Export authorized, sanitized audit records as CSV.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.contentReportsView,
      module: "platform.content_reports",
      action: "view",
      label: "View Content Reports",
      description: "View reported AI-generated results and customer feedback.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.contentReportsManage,
      module: "platform.content_reports",
      action: "manage",
      label: "Manage Content Reports",
      description:
        "Review content reports, record internal notes and update status.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.photoBoothPresetsView,
      module: "platform.photo_booth_presets",
      action: "view",
      label: "View Photo Booth Library",
      description: "View shared kiosk Photo Booth presets and thumbnails.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.photoBoothPresetsManage,
      module: "platform.photo_booth_presets",
      action: "manage",
      label: "Manage Photo Booth Library",
      description:
        "Create, edit, publish and archive shared kiosk Photo Booth presets.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.appReleasesView,
      module: "platform.apps",
      action: "view",
      label: "View App Releases",
      description:
        "View kiosk APK drafts, published releases and release history.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.appReleasesManage,
      module: "platform.apps",
      action: "manage",
      label: "Manage App Releases",
      description:
        "Upload, publish, recommend and permanently delete APK releases or companion apps.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.organizationApplicationReview,
      module: "platform.organizations",
      action: "review_application",
      label: "Review Store Applications",
      description: "Review submitted Store onboarding applications.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.organizationApplicationApprove,
      module: "platform.organizations",
      action: "approve_application",
      label: "Approve Store Applications",
      description: "Approve Store applications and activation requirements.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.organizationApplicationReject,
      module: "platform.organizations",
      action: "reject_application",
      label: "Reject Store Applications",
      description: "Reject Store onboarding applications.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.organizationActivate,
      module: "platform.organizations",
      action: "activate",
      label: "Activate Stores",
      description: "Activate approved Stores for operational use.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.organizationSuspend,
      module: "platform.organizations",
      action: "suspend",
      label: "Suspend Stores",
      description: "Suspend Stores from operational use.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storesView,
      module: "platform.stores",
      action: "view",
      label: "View All Stores",
      description: "View Stores across the SelfX platform.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storesCreate,
      module: "platform.stores",
      action: "create",
      label: "Create Stores",
      description: "Create Stores from the SelfX platform console.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storesUpdate,
      module: "platform.stores",
      action: "update",
      label: "Update Stores",
      description: "Update Store records from the SelfX platform console.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storesDeactivate,
      module: "platform.stores",
      action: "deactivate",
      label: "Deactivate Stores",
      description: "Deactivate Stores from the SelfX platform console.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storeUsersView,
      module: "platform.store_users",
      action: "view",
      label: "View Store Users Globally",
      description: "View Store users across Store tenants.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storeUsersManage,
      module: "platform.store_users",
      action: "manage",
      label: "Manage Store Users Globally",
      description: "Manage Store users across Store tenants.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storeRolesView,
      module: "platform.store_roles",
      action: "view",
      label: "View Store Roles Globally",
      description: "View Store roles across Store tenants.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storeRolesManage,
      module: "platform.store_roles",
      action: "manage",
      label: "Manage Store Roles Globally",
      description: "Manage Store roles across Store tenants.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.usageView,
      module: "platform.usage",
      action: "view",
      label: "View Usage & Billing",
      description: "View privacy-safe usage and billing rollups.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.pricingView,
      module: "platform.pricing",
      action: "view",
      label: "View Pricing Plans",
      description: "View SelfX pricing plans, credit packs and kiosk pricing.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.pricingManage,
      module: "platform.pricing",
      action: "manage",
      label: "Manage Pricing Plans",
      description:
        "Create and update SelfX pricing plans, credits and kiosk pricing.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.integrationsView,
      module: "platform.integrations",
      action: "view",
      label: "View Integrations",
      description: "View Store integration status across SelfX.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.integrationsManage,
      module: "platform.integrations",
      action: "manage",
      label: "Manage Integrations",
      description:
        "Connect, disconnect and create Store integration credentials.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.developerApiView,
      module: "platform.developer_api",
      action: "view",
      label: "View Developer API",
      description: "View Store developer API keys across SelfX.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.developerApiManage,
      module: "platform.developer_api",
      action: "manage",
      label: "Manage Developer API",
      description: "Create and revoke Store developer API keys.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.storeImpersonation,
      module: "platform.support",
      action: "impersonate_store",
      label: "Impersonate Store Accounts",
      description:
        "Start short-lived internal support sessions scoped to a Store account.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.permissionsView,
      module: "platform.access",
      action: "view_permissions",
      label: "View Permission Registry",
      description: "View the global SelfX permission registry.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.permissionsManage,
      module: "platform.access",
      action: "manage_protected_access",
      label: "Manage Protected Access Control",
      description:
        "Manage protected Superadmin-level access control authorities.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.platformRolesManage,
      module: "platform.access",
      action: "manage_platform_roles",
      label: "Manage Platform Roles",
      description:
        "Create and update non-protected SelfX Platform roles and their permissions.",
      applicability: "PLATFORM_ONLY",
    },
    {
      code: PLATFORM_PERMISSIONS.platformUsersManage,
      module: "platform.access",
      action: "manage_platform_users",
      label: "Manage Platform Users",
      description:
        "Assign non-protected SelfX Platform roles to Platform users.",
      applicability: "PLATFORM_ONLY",
    },
  ] as const;

export function platformPermissionsWithViewImplied(
  permissionCodes: readonly string[],
): PlatformPermission[] {
  const codes = new Set(permissionCodes);
  for (const permission of PLATFORM_PERMISSION_REGISTRY) {
    if (permission.action === "view" || !codes.has(permission.code)) continue;
    const viewPermission = PLATFORM_PERMISSION_REGISTRY.find(
      (candidate) =>
        candidate.module === permission.module && candidate.action === "view",
    );
    if (viewPermission) codes.add(viewPermission.code);
  }
  return [...codes].filter((code): code is PlatformPermission =>
    (Object.values(PLATFORM_PERMISSIONS) as string[]).includes(code),
  );
}

const SUPER_ADMIN_PERMISSIONS = Object.values(PLATFORM_PERMISSIONS);

const STAFF_ADMIN_PERMISSIONS: readonly PlatformPermission[] =
  SUPER_ADMIN_PERMISSIONS.filter(
    (permission) =>
      permission !== PLATFORM_PERMISSIONS.permissionsManage &&
      permission !== PLATFORM_PERMISSIONS.auditLogsView &&
      permission !== PLATFORM_PERMISSIONS.auditLogsExport &&
      permission !== PLATFORM_PERMISSIONS.organizationSuspend &&
      permission !== PLATFORM_PERMISSIONS.pricingView &&
      permission !== PLATFORM_PERMISSIONS.pricingManage &&
      permission !== PLATFORM_PERMISSIONS.appReleasesManage &&
      permission !== PLATFORM_PERMISSIONS.contentReportsView &&
      permission !== PLATFORM_PERMISSIONS.contentReportsManage &&
      permission !== PLATFORM_PERMISSIONS.photoBoothPresetsView &&
      permission !== PLATFORM_PERMISSIONS.photoBoothPresetsManage &&
      permission !== PLATFORM_PERMISSIONS.appReleasesView,
  );

const ROLE_PERMISSIONS = {
  [PlatformRole.SELFX_SUPER_ADMIN]: SUPER_ADMIN_PERMISSIONS,
  [PlatformRole.SELFX_ADMIN]: STAFF_ADMIN_PERMISSIONS,
} satisfies Record<PlatformRole, readonly PlatformPermission[]>;

export function permissionsForPlatformRole(
  role: PlatformRole,
): readonly PlatformPermission[] {
  return ROLE_PERMISSIONS[role];
}
