import {
  MembershipStoreScopeMode,
  OrganizationMembershipRole,
} from "@prisma/client";

const ROLE_STORE_SCOPE_MODES = {
  [OrganizationMembershipRole.ORGANIZATION_OWNER]: [
    MembershipStoreScopeMode.ALL_STORES,
  ],
  [OrganizationMembershipRole.ORGANIZATION_ADMIN]: [
    MembershipStoreScopeMode.ALL_STORES,
  ],
  [OrganizationMembershipRole.ORGANIZATION_STAFF]: [
    MembershipStoreScopeMode.ALL_STORES,
    MembershipStoreScopeMode.SELECTED_STORES,
  ],
  [OrganizationMembershipRole.STORE_OWNER]: [
    MembershipStoreScopeMode.SELECTED_STORES,
  ],
  [OrganizationMembershipRole.STORE_MANAGER]: [
    MembershipStoreScopeMode.SELECTED_STORES,
  ],
  [OrganizationMembershipRole.STORE_STAFF]: [
    MembershipStoreScopeMode.SELECTED_STORES,
  ],
  [OrganizationMembershipRole.KIOSK_OPERATOR]: [
    MembershipStoreScopeMode.SELECTED_STORES,
  ],
} satisfies Record<
  OrganizationMembershipRole,
  readonly MembershipStoreScopeMode[]
>;

export function hasOwnershipAuthority(
  role: OrganizationMembershipRole,
): boolean {
  return role === OrganizationMembershipRole.ORGANIZATION_OWNER;
}

export function storeScopeModesForMerchantRole(
  role: OrganizationMembershipRole,
): readonly MembershipStoreScopeMode[] {
  return ROLE_STORE_SCOPE_MODES[role];
}

export function isStoreScopeModeAllowedForRole(
  role: OrganizationMembershipRole,
  storeScopeMode: MembershipStoreScopeMode,
): boolean {
  return (
    ROLE_STORE_SCOPE_MODES[role] as readonly MembershipStoreScopeMode[]
  ).includes(storeScopeMode);
}
