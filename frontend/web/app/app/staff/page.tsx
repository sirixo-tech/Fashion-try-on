"use client";
import { RegionalDateTime } from "@/lib/regional-settings";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import {
  CreditCardIcon,
  SlidersHorizontalIcon,
  LoaderCircleIcon,
  PencilIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  SearchIcon,
  UserPlusIcon,
} from "lucide-react";

import {
  Badge,
  AdminUiScope,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Input,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";

import {
  addPlatformUser,
  getCurrentPlatformAccess,
  listPlatformRoles,
  listPlatformUsers,
  replacePlatformUserRoles,
  type CurrentPlatformAccess,
  type PlatformRole,
  type PlatformUser,
} from "@/lib/access-control";
import { SafeApiError } from "@/lib/api";
import { deleteStoreUser } from "@/lib/users";
import { UserDeleteDialog } from "@/components/user-delete-dialog";
import {
  getCurrentMerchantStore,
  getCurrentMerchantStoreAccess,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import {
  addStoreUser,
  getEffectiveStorePermissions,
  listStoreRoles,
  listStoreUsers,
  listStores,
  replaceStoreUserRoles,
  updateStoreUserStatus,
  type AdminStore,
  type EffectiveStorePermissions,
  type StoreRole,
  type StoreUser,
} from "@/lib/stores";

type StaffScope = "platform" | "store";
type StoreOption = { id: string; name: string };

export default function StaffPage() {
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [scope, setScope] = useState<StaffScope>("store");
  const [storeId, setStoreId] = useState("");
  const [storeOptions, setStoreOptions] = useState<StoreOption[]>([]);
  const [platformAccess, setPlatformAccess] =
    useState<CurrentPlatformAccess | null>(null);
  const [storeAccess, setStoreAccess] =
    useState<EffectiveStorePermissions | null>(null);
  const [platformUsers, setPlatformUsers] = useState<PlatformUser[]>([]);
  const [platformRoles, setPlatformRoles] = useState<PlatformRole[]>([]);
  const [storeUsers, setStoreUsers] = useState<StoreUser[]>([]);
  const [deletingUser, setDeletingUser] = useState<StoreUser | null>(null);
  const [deletedFilter, setDeletedFilter] = useState("active");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("");
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);
  const [storeRoles, setStoreRoles] = useState<StoreRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [platformDialogUser, setPlatformDialogUser] = useState<
    PlatformUser | "new" | null
  >(null);
  const [storeDialogUser, setStoreDialogUser] = useState<
    StoreUser | "new" | null
  >(null);

  const platformPermissions = platformAccess?.permissions ?? [];
  const canViewPlatformUsers = Boolean(
    platformAccess?.isSuperadmin ||
    platformPermissions.includes("PERMISSIONS_VIEW") ||
    platformPermissions.includes("PERMISSIONS_MANAGE") ||
    platformPermissions.includes("PLATFORM_USERS_MANAGE"),
  );
  const canManagePlatformUsers = Boolean(
    platformAccess?.isSuperadmin ||
    platformPermissions.includes("PERMISSIONS_MANAGE") ||
    platformPermissions.includes("PLATFORM_USERS_MANAGE"),
  );
  const canViewStoreStaffGlobally = Boolean(
    platformAccess?.isSuperadmin ||
    platformPermissions.includes("STORE_USERS_VIEW") ||
    platformPermissions.includes("STORE_USERS_MANAGE"),
  );
  const canManageStoreStaffGlobally = Boolean(
    platformAccess?.isSuperadmin ||
    platformPermissions.includes("STORE_USERS_MANAGE"),
  );
  const canViewStoreRolesGlobally = Boolean(
    platformAccess?.isSuperadmin ||
    platformPermissions.includes("STORE_ROLES_VIEW") ||
    platformPermissions.includes("STORE_ROLES_MANAGE"),
  );

  const storePermissions = storeAccess?.permissions ?? [];
  const hasStoreBypass = storeAccess?.platformBypass ?? false;
  const storeTeamLocationsUnlocked = Boolean(
    scope !== "store" ||
    !storeId ||
    planAllowsTeamLocations(storeAccess?.storeLocationLimit),
  );
  const showStoreTeamLocked = Boolean(
    scope === "store" &&
    storeId &&
    storeAccess &&
    !planAllowsTeamLocations(storeAccess.storeLocationLimit),
  );
  const canViewSelectedStoreStaff = Boolean(
    storeTeamLocationsUnlocked &&
    (hasStoreBypass ||
      canViewStoreStaffGlobally ||
      storePermissions.includes("users.view")),
  );
  const canInviteSelectedStoreStaff = Boolean(
    storeTeamLocationsUnlocked &&
    (hasStoreBypass ||
      canManageStoreStaffGlobally ||
      storePermissions.includes("users.invite")),
  );
  const canUpdateSelectedStoreStaff = Boolean(
    storeTeamLocationsUnlocked &&
    (hasStoreBypass ||
      canManageStoreStaffGlobally ||
      storePermissions.includes("users.deactivate") ||
      storePermissions.includes("users.update")),
  );
  const canAssignSelectedStoreRoles = Boolean(
    storeTeamLocationsUnlocked &&
    (hasStoreBypass ||
      canManageStoreStaffGlobally ||
      storePermissions.includes("roles.assign")),
  );
  const canLoadSelectedStoreRoles = Boolean(
    storeTeamLocationsUnlocked &&
    (hasStoreBypass ||
      canViewStoreRolesGlobally ||
      storePermissions.includes("roles.view")),
  );

  const selectedStoreName = useMemo(
    () =>
      storeOptions.find((store) => store.id === storeId)?.name ??
      "Selected Store",
    [storeId, storeOptions],
  );

  useEffect(() => {
    if (!accessToken) {
      setPlatformAccess(null);
      setStoreOptions([]);
      setStoreId("");
      return;
    }

    const token = accessToken;
    let cancelled = false;

    async function loadAccess() {
      setError(null);
      try {
        const context = await getCurrentMerchantStoreAccess(token);
        const nextAccess = context.impersonation
          ? { isSuperadmin: false, permissions: [] }
          : await getCurrentPlatformAccess(token);
        if (cancelled) {
          return;
        }
        setPlatformAccess(nextAccess);

        if (
          nextAccess.isSuperadmin ||
          nextAccess.permissions.includes("STORES_VIEW")
        ) {
          const stores = await listStores(token, { pageSize: 100 });
          if (!cancelled) {
            const options = stores.data.map(storeOptionFromAdminStore);
            setStoreOptions(options);
            setStoreId((current) => current || options[0]?.id || "");
          }
          return;
        }

        const currentStore = await getCurrentMerchantStore(token);
        if (!cancelled) {
          const options = currentStore
            ? [{ id: currentStore.id, name: currentStore.name }]
            : [];
          setStoreOptions(options);
          setStoreId((current) => current || options[0]?.id || "");
        }
      } catch (caught) {
        if (!cancelled) {
          setError(messageFor(caught));
          setPlatformAccess({ isSuperadmin: false, permissions: [] });
        }
      }
    }

    void loadAccess();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !storeId || scope !== "store") {
      setStoreAccess(null);
      return;
    }

    const token = accessToken;
    const selectedStoreId = storeId;
    let cancelled = false;

    getEffectiveStorePermissions(token, selectedStoreId)
      .then((nextAccess) => {
        if (!cancelled) {
          setStoreAccess(nextAccess);
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setStoreAccess(null);
          setError(messageFor(caught));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, scope, storeId]);

  useEffect(() => {
    if (canViewPlatformUsers && !storeId) {
      setScope("platform");
    }
  }, [canViewPlatformUsers, storeId]);

  const loadStaff = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (scope === "platform") {
        if (!canViewPlatformUsers) {
          setPlatformUsers([]);
          setPlatformRoles([]);
          return;
        }
        const [nextUsers, nextRoles] = await Promise.all([
          listPlatformUsers(accessToken),
          listPlatformRoles(accessToken),
        ]);
        setPlatformUsers(nextUsers.data);
        setPlatformRoles(nextRoles.data.filter((role) => role.isActive));
        return;
      }

      if (!storeId || !canViewSelectedStoreStaff) {
        setStoreUsers([]);
        setStoreRoles([]);
        return;
      }

      const nextUsers = await listStoreUsers(accessToken, storeId, {
        deleted: deletedFilter,
        pageSize: 100,
      });
      setStoreUsers(nextUsers.data);

      if (canLoadSelectedStoreRoles) {
        const nextRoles = await listStoreRoles(accessToken, storeId, {
          pageSize: 100,
        });
        setStoreRoles(nextRoles.data.filter((role) => role.isActive));
      } else {
        setStoreRoles([]);
      }
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [
    accessToken,
    canLoadSelectedStoreRoles,
    canViewPlatformUsers,
    canViewSelectedStoreStaff,
    deletedFilter,
    scope,
    storeId,
  ]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const visibleUsers = scope === "platform" ? platformUsers : storeUsers;
  const activeCount = visibleUsers.filter(
    (user) => user.status === "ACTIVE",
  ).length;
  const suspendedCount = visibleUsers.filter(
    (user) => user.status === "SUSPENDED",
  ).length;
  const availableRoles = scope === "platform" ? platformRoles : storeRoles;
  const activeFilterCount =
    Number(statusFilter !== "all") +
    Number(Boolean(roleFilter)) +
    Number(scope === "store" && deletedFilter !== "active");
  function matchesStaff(user: PlatformUser | StoreUser) {
    const roles = "platformRoles" in user ? user.platformRoles : user.roles;
    return (
      (!query.trim() ||
        `${user.displayName ?? ""} ${user.email}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())) &&
      (statusFilter === "all" || user.status === statusFilter) &&
      (!roleFilter || roles.some((role) => role.id === roleFilter))
    );
  }
  const filteredPlatformUsers = platformUsers.filter(matchesStaff);
  const filteredStoreUsers = storeUsers.filter(matchesStaff);

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="People"
          title="Staff"
          description="Manage staff accounts, assigned roles and access."
          status={
            <Badge variant="secondary">
              {scope === "platform" ? "Platform" : selectedStoreName}
            </Badge>
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={loading || Boolean(pendingMemberId)}
                onClick={() => void loadStaff()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
              {scope === "platform" ? (
                <Button
                  disabled={!canManagePlatformUsers || Boolean(pendingMemberId)}
                  onClick={() => setPlatformDialogUser("new")}
                >
                  <UserPlusIcon aria-hidden="true" />
                  Add Platform User
                </Button>
              ) : (
                <Button
                  disabled={
                    !storeId ||
                    !canInviteSelectedStoreStaff ||
                    Boolean(pendingMemberId)
                  }
                  onClick={() => setStoreDialogUser("new")}
                >
                  <UserPlusIcon aria-hidden="true" />
                  Add Store Staff
                </Button>
              )}
            </div>
          }
        />

        <PageSection>
          <div className="flex flex-wrap items-end gap-4 border-b pb-5">
            <label className="grid gap-2 text-sm font-medium">
              Scope
              <SelectMenu
                ariaLabel="Staff scope"
                disabled={Boolean(pendingMemberId)}
                value={scope}
                options={[
                  {
                    value: "store",
                    label: "Store Staff",
                    disabled:
                      storeOptions.length === 0 && !canViewStoreStaffGlobally,
                  },
                  {
                    value: "platform",
                    label: "Platform Staff",
                    disabled: !canViewPlatformUsers,
                  },
                ]}
                className="h-10"
                onChange={(next) => {
                  setScope(next);
                  setRoleFilter("");
                }}
              />
            </label>
            {scope === "store" && canViewStoreStaffGlobally ? (
              <label className="grid gap-2 text-sm font-medium">
                Store
                <SelectMenu
                  ariaLabel="Store"
                  value={storeId}
                  disabled={
                    Boolean(pendingMemberId) || storeOptions.length === 0
                  }
                  options={[
                    { value: "", label: "Select Store" },
                    ...storeOptions.map((store) => ({
                      value: store.id,
                      label: store.name,
                    })),
                  ]}
                  className="h-10"
                  onChange={(next) => {
                    setStoreId(next);
                    setRoleFilter("");
                  }}
                />
              </label>
            ) : scope === "store" ? (
              <div className="grid gap-2 text-sm font-medium">
                SelfX account
                <div className="flex h-10 items-center rounded-md border bg-muted/25 px-3 text-sm font-normal">
                  {selectedStoreName}
                </div>
              </div>
            ) : null}
            <div className="flex items-end text-sm text-muted-foreground">
              {scope === "platform"
                ? "SelfX Platform roles do not create merchant Store access."
                : "Store roles apply only inside the selected Store."}
            </div>
          </div>
        </PageSection>

        {error ? <AccessError message={error} /> : null}

        {showStoreTeamLocked ? (
          <LockedStoreTeamNotice />
        ) : (
          <>
            <PageSection>
              <div className="flex w-full flex-wrap items-end gap-3">
                <label className="relative min-w-0 flex-1 basis-64">
                  <span className="sr-only">Search staff</span>
                  <SearchIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    className="pl-9"
                    placeholder="Search name or email"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <Button
                  variant="outline"
                  aria-expanded={filtersOpen}
                  aria-controls="staff-filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <SlidersHorizontalIcon aria-hidden="true" />
                  Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
                </Button>
                {query || activeFilterCount ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                      setRoleFilter("");
                      setDeletedFilter("active");
                    }}
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
              {filtersOpen ? (
                <div
                  id="staff-filters"
                  className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <label className="grid gap-2 text-sm font-medium">
                    Role
                    <SelectMenu
                      ariaLabel="Staff role"
                      value={roleFilter}
                      onChange={setRoleFilter}
                      options={[
                        { value: "", label: "All roles" },
                        ...availableRoles.map((role) => ({
                          value: role.id,
                          label: role.name,
                        })),
                      ]}
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    Status
                    <SelectMenu
                      ariaLabel="Staff status"
                      value={statusFilter}
                      onChange={setStatusFilter}
                      options={[
                        { value: "all", label: "All statuses" },
                        ...Array.from(
                          new Set(visibleUsers.map((user) => user.status)),
                        )
                          .sort()
                          .map((status) => ({
                            value: status,
                            label:
                              status.charAt(0) +
                              status
                                .slice(1)
                                .toLowerCase()
                                .replaceAll("_", " "),
                          })),
                      ]}
                    />
                  </label>
                  {scope === "store" ? (
                    <label className="grid gap-2 text-sm font-medium">
                      Accounts
                      <SelectMenu
                        ariaLabel="Store deleted users filter"
                        value={deletedFilter}
                        onChange={setDeletedFilter}
                        options={[
                          { value: "active", label: "Current users" },
                          { value: "only", label: "Deleted users" },
                          { value: "all", label: "All users" },
                        ]}
                      />
                    </label>
                  ) : null}
                </div>
              ) : null}
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                {loading
                  ? "Loading staff…"
                  : `${displayNumber(visibleUsers.length)} staff · ${displayNumber(activeCount)} active · ${displayNumber(suspendedCount)} suspended · ${displayNumber(availableRoles.length)} roles`}
              </p>
            </PageSection>

            <PageSection>
              {scope === "platform" ? (
                <PlatformStaffTable
                  loading={loading}
                  users={filteredPlatformUsers}
                  canManage={canManagePlatformUsers}
                  onEdit={setPlatformDialogUser}
                />
              ) : (
                <StoreStaffTable
                  loading={loading}
                  users={filteredStoreUsers}
                  pendingMemberId={pendingMemberId}
                  canAssignRoles={
                    canAssignSelectedStoreRoles && storeRoles.length > 0
                  }
                  canUpdateStatus={canUpdateSelectedStoreStaff}
                  onEdit={setStoreDialogUser}
                  onDelete={setDeletingUser}
                  onStatus={(user, status) =>
                    void updateStoreStatus(user, status)
                  }
                />
              )}
            </PageSection>
          </>
        )}

        {deletingUser && accessToken ? (
          <UserDeleteDialog
            name={deletingUser.displayName || deletingUser.email}
            email={deletingUser.email}
            description="Remove this user's access to this Store and retain their name and email marked as deleted. Access to other Stores or the Platform will be preserved."
            onClose={() => setDeletingUser(null)}
            onDelete={async (confirmEmail) => {
              await deleteStoreUser(
                accessToken,
                storeId,
                deletingUser,
                confirmEmail,
              );
              await loadStaff();
            }}
          />
        ) : null}
        <PlatformUserDialog
          user={platformDialogUser}
          roles={platformRoles}
          onOpenChange={(open) => {
            if (!open) {
              setPlatformDialogUser(null);
            }
          }}
          onSubmit={async (input) => {
            if (!accessToken) {
              return;
            }
            if (platformDialogUser === "new") {
              await addPlatformUser(accessToken, input);
            } else if (platformDialogUser) {
              await replacePlatformUserRoles(
                accessToken,
                platformDialogUser.id,
                input.roleIds,
              );
            }
            setPlatformDialogUser(null);
            await loadStaff();
          }}
        />

        <StoreUserDialog
          user={storeDialogUser}
          roles={storeRoles}
          canAssignRoles={canAssignSelectedStoreRoles && storeRoles.length > 0}
          onOpenChange={(open) => {
            if (!open) {
              setStoreDialogUser(null);
            }
          }}
          onSubmit={async (input) => {
            if (!accessToken || !storeId) {
              return;
            }
            if (storeDialogUser === "new") {
              await addStoreUser(accessToken, storeId, input);
            } else if (storeDialogUser) {
              await replaceStoreUserRoles(
                accessToken,
                storeId,
                storeDialogUser.membershipId,
                input.roleIds,
              );
            }
            setStoreDialogUser(null);
            await loadStaff();
          }}
        />
      </PageContainer>
    </AdminUiScope>
  );

  async function updateStoreStatus(
    user: StoreUser,
    status: "ACTIVE" | "SUSPENDED",
  ) {
    if (!accessToken || !storeId || pendingMemberId) {
      return;
    }
    setError(null);
    setPendingMemberId(user.membershipId);
    try {
      const updated = await updateStoreUserStatus(
        accessToken,
        storeId,
        user.membershipId,
        status,
      );
      setStoreUsers((current) =>
        current.map((entry) =>
          entry.membershipId === updated.membershipId ? updated : entry,
        ),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setPendingMemberId(null);
    }
  }
}

function PlatformStaffTable({
  loading,
  users,
  canManage,
  onEdit,
}: {
  loading: boolean;
  users: PlatformUser[];
  canManage: boolean;
  onEdit: (user: PlatformUser) => void;
}) {
  return (
    <TableContainer>
      <Table aria-label="Platform staff">
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Platform Roles</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={4}>Loading Platform staff...</TableCell>
            </TableRow>
          ) : users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4}>No Platform staff found.</TableCell>
            </TableRow>
          ) : (
            users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="font-medium">
                    {user.displayName ?? user.email}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {user.email}
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={user.status} label={user.status} />
                </TableCell>
                <TableCell>
                  {user.isProtectedSuperadmin
                    ? "Protected Superadmin"
                    : roleNames(user.platformRoles)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!canManage || user.isProtectedSuperadmin}
                    onClick={() => onEdit(user)}
                  >
                    <PencilIcon aria-hidden="true" />
                    Roles
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function StoreStaffTable({
  loading,
  users,
  pendingMemberId,
  canAssignRoles,
  canUpdateStatus,
  onEdit,
  onStatus,
  onDelete,
}: {
  loading: boolean;
  users: StoreUser[];
  pendingMemberId: string | null;
  canAssignRoles: boolean;
  canUpdateStatus: boolean;
  onEdit: (user: StoreUser) => void;
  onStatus: (user: StoreUser, status: "ACTIVE" | "SUSPENDED") => void;
  onDelete: (user: StoreUser) => void;
}) {
  return (
    <TableContainer>
      <Table aria-label="Store staff">
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Store Roles</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={5}>Loading Store staff...</TableCell>
            </TableRow>
          ) : users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>No Store staff found.</TableCell>
            </TableRow>
          ) : (
            users.map((user) => (
              <TableRow key={user.membershipId}>
                <TableCell>
                  <div className="font-medium">
                    {user.displayName ?? user.email}
                    {user.deletedAt ? " (Deleted user)" : ""}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {user.email}
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={user.status} label={user.status} />
                </TableCell>
                <TableCell>{roleNames(user.roles)}</TableCell>
                <TableCell>{formatDate(user.joinedAt)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        !canAssignRoles ||
                        Boolean(user.deletedAt) ||
                        Boolean(pendingMemberId)
                      }
                      onClick={() => onEdit(user)}
                    >
                      <PencilIcon aria-hidden="true" />
                      Roles
                    </Button>
                    {user.status === "SUSPENDED" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          !canUpdateStatus ||
                          Boolean(user.deletedAt) ||
                          Boolean(pendingMemberId)
                        }
                        aria-busy={pendingMemberId === user.membershipId}
                        onClick={() => onStatus(user, "ACTIVE")}
                      >
                        {pendingMemberId === user.membershipId
                          ? "Updating…"
                          : "Reactivate"}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          !canUpdateStatus ||
                          Boolean(user.deletedAt) ||
                          Boolean(pendingMemberId)
                        }
                        aria-busy={pendingMemberId === user.membershipId}
                        onClick={() => onStatus(user, "SUSPENDED")}
                      >
                        {pendingMemberId === user.membershipId
                          ? "Updating…"
                          : "Suspend"}
                      </Button>
                    )}
                    {canUpdateStatus &&
                    !user.deletedAt &&
                    !user.roles.some(
                      (role) => role.systemCode === "store-admin",
                    ) ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={Boolean(pendingMemberId)}
                        onClick={() => onDelete(user)}
                      >
                        Delete
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function PlatformUserDialog({
  user,
  roles,
  onOpenChange,
  onSubmit,
}: {
  user: PlatformUser | "new" | null;
  roles: PlatformRole[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: { email: string; roleIds: string[] }) => Promise<void>;
}) {
  const open = user !== null;
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedRoles = useMemo(() => new Set(roleIds), [roleIds]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setError(null);
    if (user === "new") {
      setEmail("");
      setRoleIds([]);
    } else {
      setEmail(user.email);
      setRoleIds(user.platformRoles.map((role) => role.id));
    }
  }, [open, user]);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ email: email.trim(), roleIds });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent size="standard" closeDisabled={saving}>
        <DialogHeader>
          <DialogTitle>
            {user === "new" ? "Add Platform User" : "Edit Platform Roles"}
          </DialogTitle>
          <DialogDescription>
            Platform roles grant SelfX-wide administration permissions.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <RoleDialogBody
            disabled={saving}
            email={email}
            emailDisabled={user !== "new"}
            roles={roles}
            selectedRoles={selectedRoles}
            roleSummary={(role) => `${role.permissionsCount} permissions`}
            error={error}
            onEmail={setEmail}
            onToggle={(roleId) => setRoleIds(toggleId(roleIds, roleId))}
          />
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            aria-busy={saving}
            disabled={saving || !email.trim()}
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircleIcon
                className="selfx-dialog-spinner"
                aria-hidden="true"
              />
            ) : null}
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StoreUserDialog({
  user,
  roles,
  canAssignRoles,
  onOpenChange,
  onSubmit,
}: {
  user: StoreUser | "new" | null;
  roles: StoreRole[];
  canAssignRoles: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: { email: string; roleIds: string[] }) => Promise<void>;
}) {
  const open = user !== null;
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedRoles = useMemo(() => new Set(roleIds), [roleIds]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setError(null);
    if (user === "new") {
      setEmail("");
      setRoleIds([]);
    } else {
      setEmail(user.email);
      setRoleIds(user.roles.map((role) => role.id));
    }
  }, [open, user]);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ email: email.trim(), roleIds });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent size="standard" closeDisabled={saving}>
        <DialogHeader>
          <DialogTitle>
            {user === "new" ? "Add Store Staff" : "Edit Store Roles"}
          </DialogTitle>
          <DialogDescription>
            Store roles grant access only within this Store.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <RoleDialogBody
            disabled={saving}
            email={email}
            emailDisabled={user !== "new"}
            roles={canAssignRoles ? roles : []}
            selectedRoles={selectedRoles}
            roleSummary={(role) => role.description ?? "Store role"}
            error={error}
            emptyRoles="Role selection is unavailable; new users will receive the default Staff role when allowed."
            onEmail={setEmail}
            onToggle={(roleId) => setRoleIds(toggleId(roleIds, roleId))}
          />
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            aria-busy={saving}
            disabled={
              saving || !email.trim() || (user !== "new" && !canAssignRoles)
            }
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircleIcon
                className="selfx-dialog-spinner"
                aria-hidden="true"
              />
            ) : null}
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RoleDialogBody<Role extends { id: string; name: string }>({
  disabled,
  email,
  emailDisabled,
  roles,
  selectedRoles,
  roleSummary,
  error,
  emptyRoles = "No active roles are available.",
  onEmail,
  onToggle,
}: {
  disabled: boolean;
  email: string;
  emailDisabled: boolean;
  roles: Role[];
  selectedRoles: Set<string>;
  roleSummary: (role: Role) => string;
  error: string | null;
  emptyRoles?: string;
  onEmail: (value: string) => void;
  onToggle: (roleId: string) => void;
}) {
  const emailId = useId();
  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}
      <div className="grid gap-2 text-sm">
        <Label htmlFor={emailId}>Email</Label>
        <Input
          id={emailId}
          value={email}
          disabled={emailDisabled || disabled}
          placeholder="user@example.com"
          onChange={(event) => onEmail(event.target.value)}
        />
      </div>
      <fieldset className="min-w-0 space-y-3 border-t pt-4" disabled={disabled}>
        <legend className="text-sm font-medium">Access roles</legend>
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyRoles}</p>
        ) : (
          roles.map((role) => (
            <div key={role.id} className="flex items-start gap-3 text-sm">
              <Checkbox
                id={`${emailId}-${role.id}`}
                aria-describedby={`${emailId}-${role.id}-description`}
                disabled={disabled}
                className="mt-1"
                checked={selectedRoles.has(role.id)}
                onCheckedChange={() => onToggle(role.id)}
              />
              <div>
                <Label htmlFor={`${emailId}-${role.id}`}>{role.name}</Label>
                <p
                  id={`${emailId}-${role.id}-description`}
                  className="text-xs text-muted-foreground"
                >
                  {roleSummary(role)}
                </p>
              </div>
            </div>
          ))
        )}
      </fieldset>
    </div>
  );
}

function AccessError({ message }: { message: string }) {
  return (
    <PageSection>
      <div
        role="alert"
        className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
      >
        <ShieldAlertIcon size={18} aria-hidden="true" />
        {message}
      </div>
    </PageSection>
  );
}

function LockedStoreTeamNotice() {
  return (
    <PageSection>
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <div className="font-semibold">Store staff is locked</div>
        <p className="mt-1 text-sm">
          This Store plan only includes trial Try-On credits. Choose a plan with
          Store locations to manage branches and Store staff.
        </p>
        <Button
          className="mt-4"
          render={<Link href="/app/billing" />}
          variant="outline"
          size="sm"
        >
          <CreditCardIcon aria-hidden="true" />
          View plans
        </Button>
      </div>
    </PageSection>
  );
}

function storeOptionFromAdminStore(store: AdminStore): StoreOption {
  return { id: store.id, name: store.name };
}

function roleNames(roles: Array<{ name: string }>): string {
  return roles.length > 0 ? roles.map((role) => role.name).join(", ") : "-";
}

function toggleId(values: string[], value: string): string[] {
  return values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value];
}

function displayNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(
    value,
  );
}

function formatDate(value: string | null) {
  return value ? <RegionalDateTime value={value} /> : "-";
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  if (caught instanceof Error) {
    return caught.message;
  }
  return "The staff request could not be completed.";
}

function planAllowsTeamLocations(limit: number | null | undefined): boolean {
  return limit === null || (typeof limit === "number" && limit > 0);
}
