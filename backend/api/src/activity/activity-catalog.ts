import type { Prisma } from "@prisma/client";
import type { ActivityStatus } from "@selfx/shared";

// Ordered: specific event families precede broad Store/customer families.
export const ACTIVITY_CATEGORIES = [
  {
    value: "authentication",
    label: "Authentication",
    prefixes: ["AUTH_", "GOOGLE_AUTH_", "CUSTOMER_AUTH_"],
  },
  {
    value: "impersonation",
    label: "Impersonation",
    prefixes: ["IMPERSONATION_"],
  },
  {
    value: "users",
    label: "Users",
    prefixes: [
      "USER_",
      "STORE_USER_",
      "STORE_ADMIN_ACCOUNT_",
      "FIRST_STORE_ADMIN_",
    ],
  },
  {
    value: "permissions",
    label: "Roles and permissions",
    prefixes: [
      "PLATFORM_ROLE_",
      "PLATFORM_USER_ROLES_",
      "GLOBAL_STORE_ROLE_",
      "STORE_ROLE_",
      "STORE_MEMBERSHIP_",
      "PERMISSION_",
    ],
  },
  {
    value: "catalog",
    label: "Products and catalog",
    prefixes: ["PRODUCT_", "CATALOG_", "STOCK_", "STORE_PRODUCT_"],
  },
  {
    value: "payments",
    label: "Payments and credits",
    prefixes: [
      "PAYMENT_",
      "PHONEPE_",
      "CREDIT_",
      "ORDER_",
      "STORE_PAYMENT_",
      "PLATFORM_PAYMENT_",
      "MOBILE_PAYMENT_",
    ],
  },
  {
    value: "billing",
    label: "Plans and subscriptions",
    prefixes: [
      "SUBSCRIPTION_",
      "PRICING_",
      "PLAN_",
      "BILLING_",
      "POSTPAID_",
      "CUSTOM_CREDIT_",
      "MOBILE_PLAN_",
      "STORE_PLAN_",
      "STORE_PAYG_",
    ],
  },
  { value: "kiosks", label: "Kiosks and devices", prefixes: ["KIOSK_"] },
  {
    value: "integrations",
    label: "Integrations and API",
    prefixes: [
      "INTEGRATION_",
      "SHOPIFY_",
      "WOOCOMMERCE_",
      "PUBLIC_API_",
      "API_KEY_",
      "WEBHOOK_",
      "STORE_ARCHIVE_INTEGRATION_",
    ],
  },
  {
    value: "settings",
    label: "Settings and mail",
    prefixes: [
      "PLATFORM_SETTINGS_",
      "STORE_SETTINGS_",
      "MAIL_",
      "MEDIA_UPLOAD_",
      "LOGIN_PAGE_",
      "PLATFORM_MAIL_",
      "CUSTOM_MAIL_",
      "STORE_TAX_",
    ],
  },
  { value: "stores", label: "Stores", prefixes: ["STORE_", "ORGANIZATION_"] },
  {
    value: "customers",
    label: "Customer administration",
    prefixes: ["CUSTOMER_"],
  },
  {
    value: "system",
    label: "System and administration",
    prefixes: ["AUDIT_", "APP_RELEASE_", "CONTENT_REPORT_", "COMPANION_APP_"],
  },
  { value: "other", label: "Other", prefixes: [] },
] as const;

export const ACTIVITY_ACTIONS: Record<string, string> = {
  AUTH_LOGIN_SUCCESS: "Signed in",
  AUTH_LOGIN_FAILED: "Sign-in failed",
  AUTH_LOGOUT: "Signed out",
  AUTH_LOGOUT_ALL: "Signed out of all sessions",
  AUTH_SIGNUP_SUCCESS: "Account registered",
  AUTH_REFRESH_REJECTED: "Session refresh rejected",
  AUTH_REFRESH_SUCCESS: "Session refreshed",
  AUTH_GOOGLE_LINKED: "Google account linked",
  AUTH_PASSWORD_RESET_COMPLETED: "Password reset completed",
  USER_UPDATED: "User updated",
  USER_ACCOUNT_UPDATED: "User account updated",
  USER_SOFT_DELETED: "User deleted",
  USER_HARD_DELETED: "User permanently deleted",
  STORE_USER_DELETED: "Store user deleted",
  STORE_ADMIN_ACCOUNT_CREATED: "Store Admin account created",
  GLOBAL_STORE_ROLE_PERMISSIONS_UPDATED:
    "Shared Store role permissions updated",
  PLATFORM_ROLE_CREATED: "Platform role created",
  PLATFORM_ROLE_UPDATED: "Platform role updated",
  PLATFORM_ROLE_PERMISSIONS_UPDATED: "Platform role permissions updated",
  PLATFORM_USER_ROLES_UPDATED: "Platform user roles updated",
  IMPERSONATION_SESSION_STARTED: "Store impersonation started",
  IMPERSONATION_SESSION_ENDED: "Store impersonation ended",
  STORE_CREATED: "Store created",
  STORE_ONBOARDED: "Store onboarded",
  STORE_UPDATED: "Store updated",
  STORE_PERMANENTLY_DELETED: "Store permanently deleted",
  STORE_PRODUCT_STOCK_UPDATED: "Product stock updated",
  STORE_PLAN_ASSIGNED: "Store plan assigned",
  STORE_PLAN_CHANGE_REQUESTED: "Store plan change requested",
  STORE_PLAN_CHANGE_ACTIVATED: "Store plan change activated",
  STORE_PAYG_DISABLED: "Store pay as you go disabled",
  PRICING_PLAN_CREATED: "Pricing plan created",
  PRICING_PLAN_UPDATED: "Pricing plan updated",
  MOBILE_PLAN_CREATED: "Mobile plan created",
  MOBILE_PLAN_UPDATED: "Mobile plan updated",
  MOBILE_PAYMENT_CONFIGURATION_SAVED: "Mobile payment configuration saved",
  CUSTOM_CREDIT_PLAN_SAVED: "Custom credit plan saved",
  KIOSK_PAIRED: "Kiosk paired",
  KIOSK_ASSIGNED: "Kiosk assigned",
  KIOSK_ACTIVATED: "Kiosk activated",
  KIOSK_DEACTIVATED: "Kiosk deactivated",
  KIOSK_REVOKED: "Kiosk revoked",
  KIOSK_UNPAIRED: "Kiosk unpaired",
  KIOSK_REASSIGNED: "Kiosk reassigned",
  KIOSK_CONFIGURED: "Kiosk configured",
  KIOSK_UPDATED: "Kiosk updated",
  KIOSK_DELETED: "Kiosk deleted",
  INTEGRATION_CONNECTED: "Integration connected",
  INTEGRATION_DISCONNECTED: "Integration disconnected",
  SHOPIFY_OAUTH_CONNECTED: "Shopify connected",
  SHOPIFY_APP_UNINSTALLED: "Shopify app uninstalled",
  WOOCOMMERCE_PLUGIN_LINKED: "WooCommerce linked",
  STORE_ARCHIVE_INTEGRATION_DISCONNECTED:
    "Archived Store integration disconnected",
  PLATFORM_MAIL_SETTINGS_UPDATED: "Platform mail settings updated",
  PLATFORM_MAIL_TEST_STARTED: "Mail test started",
  MAIL_TEMPLATE_UPDATED: "Mail template updated",
  CUSTOM_MAIL_QUEUED: "Custom mail queued",
  CUSTOMER_ACCOUNT_DELETED: "Customer account deleted",
  APP_RELEASE_UPLOADED: "App release uploaded",
  APP_RELEASE_DELETED: "App release deleted",
  AUDIT_LOG_EXPORTED: "Activity records exported",
};
export const ACTIVITY_SOURCES = [
  "WEB_ADMIN",
  "MOBILE",
  "KIOSK",
  "SHOPIFY",
  "WOOCOMMERCE",
  "PUBLIC_API",
  "SYSTEM",
];
const statusSuffixes: Record<Exclude<ActivityStatus, "RECORDED">, string[]> = {
  DENIED: ["_DENIED", "_FORBIDDEN"],
  FAILURE: ["_FAILED", "_REJECTED"],
  SUCCESS: [
    "_SUCCESS",
    "_CREATED",
    "_UPDATED",
    "_DELETED",
    "_STARTED",
    "_ENDED",
    "_APPROVED",
    "_ACTIVATED",
    "_DEACTIVATED",
    "_PAIRED",
    "_UNPAIRED",
    "_REASSIGNED",
    "_CONFIGURED",
    "_CONNECTED",
    "_DISCONNECTED",
    "_REVOKED",
    "_PUBLISHED",
    "_EXPORTED",
    "_COMPLETED",
    "_SUCCEEDED",
    "_LOGOUT",
    "_LOGOUT_ALL",
  ],
};
export function activityLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}
export function activityCategory(action: string): string {
  return (
    ACTIVITY_CATEGORIES.find((category) =>
      category.prefixes.some((prefix) => action.startsWith(prefix)),
    )?.value ?? "other"
  );
}
export function activityCategoryWhere(
  category: string,
): Prisma.AuditLogWhereInput {
  const index = ACTIVITY_CATEGORIES.findIndex(
    (item) => item.value === category,
  );
  const previous = ACTIVITY_CATEGORIES.slice(0, index).flatMap((item) =>
    item.prefixes.map((prefix) => ({ action: { startsWith: prefix } })),
  );
  const prefixes = ACTIVITY_CATEGORIES[index]?.prefixes ?? [];
  return {
    AND: [
      ...(prefixes.length
        ? [
            {
              OR: prefixes.map((prefix) => ({
                action: { startsWith: prefix },
              })),
            },
          ]
        : []),
      ...(previous.length ? [{ NOT: { OR: previous } }] : []),
    ],
  };
}
export function activityStatus(action: string): ActivityStatus {
  return (
    (Object.entries(statusSuffixes).find(([, suffixes]) =>
      suffixes.some((suffix) => action.endsWith(suffix)),
    )?.[0] as ActivityStatus | undefined) ?? "RECORDED"
  );
}
export function activityStatusWhere(
  status: ActivityStatus,
): Prisma.AuditLogWhereInput {
  const derived = (
    Object.entries(statusSuffixes) as [ActivityStatus, string[]][]
  ).flatMap(([value, suffixes]) =>
    suffixes.map((suffix) => ({
      value,
      where: { action: { endsWith: suffix } },
    })),
  );
  return status === "RECORDED"
    ? { NOT: { OR: derived.map((entry) => entry.where) } }
    : {
        OR: derived
          .filter((entry) => entry.value === status)
          .map((entry) => entry.where),
      };
}
