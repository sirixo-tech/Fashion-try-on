"use client";
import { RegionalDateTime } from "@/lib/regional-settings";

import { Fragment, useEffect, useRef, useState } from "react";
import {
  PencilIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  FilterBar,
  Input,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  useToast,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@selfx/ui";
import {
  getCurrentPlatformAccess,
  listPlatformRoles,
  type PlatformRole,
} from "@/lib/access-control";
import { useSession } from "@/lib/session";
import {
  getUser,
  deleteUser,
  listUsers,
  type ManagedUser,
  type Paged,
  type StoreOption,
} from "@/lib/users";
import { UserEditor } from "./user-editor";
import { UserDeleteDialog } from "./user-delete-dialog";
import { UserDeletionHistory } from "./user-deletion-history";
import { UserStoreFilter } from "./user-store-filter";
import {
  UserError,
  messageFor,
  title,
  platformRoleName,
} from "./user-store-picker";

export function UsersPage() {
  const { showToast } = useToast();
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const [result, setResult] = useState<Paged<ManagedUser> | null>(null);
  const [roles, setRoles] = useState<PlatformRole[]>([]),
    [canEdit, setCanEdit] = useState(false);
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [role, setRole] = useState("");
  const [store, setStore] = useState<StoreOption | null>(null);
  const [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState("25"),
    [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true),
    [opening, setOpening] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [accessError, setAccessError] = useState("");
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [deleting, setDeleting] = useState<ManagedUser | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const editTriggerRef = useRef<HTMLButtonElement | null>(null);
  const restoreEditFocus = useRef<string | null>(null);
  const filterCount =
    Number(Boolean(status)) + Number(Boolean(role)) + Number(Boolean(store));
  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([getCurrentPlatformAccess(token), listPlatformRoles(token)])
      .then(([permissions, nextRoles]) => {
        if (active) {
          setCanEdit(permissions.isSuperadmin);
          setRoles(nextRoles.data);
        }
      })
      .catch((caught) => {
        if (active) setAccessError(messageFor(caught));
      });
    return () => {
      active = false;
    };
  }, [token]);
  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      listUsers(token, {
        page,
        pageSize: Number(pageSize),
        search,
        status,
        role,
        storeId: store?.id,
        deleted: "active",
      })
        .then((next) => {
          if (active) {
            setResult(next);
            setError("");
          }
        })
        .catch((caught) => {
          if (active) {
            setResult(null);
            setError(messageFor(caught));
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, page, pageSize, search, status, role, store?.id, revision]);
  useEffect(() => {
    if (loading || !restoreEditFocus.current) return;
    const target = document.getElementById(
      `user-edit-${restoreEditFocus.current}`,
    );
    (target ?? document.getElementById("user-search"))?.focus();
    restoreEditFocus.current = null;
  }, [result, loading]);
  async function edit(id: string) {
    if (!token) return;
    setOpening(true);
    setError("");
    setNotice("");
    try {
      setEditing(await getUser(token, id));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setOpening(false);
    }
  }
  return (
    <PageContainer width="wide">
      <PageHeader
        eyebrow="User Management"
        title="Users"
        description="Manage login accounts, Platform access and Store memberships."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setHistoryOpen(true)}>
              Deletion history
            </Button>
            <Button variant="outline" onClick={() => setRevision((v) => v + 1)}>
              <RefreshCwIcon aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />
      {error ? <UserError message={error} /> : null}
      {accessError ? <UserError message={accessError} /> : null}
      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
      <Collapsible
        role="region"
        aria-label="User filters"
        className="selfx-users-filters"
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
      >
        <FilterBar
          search={
            <div className="selfx-users-search">
              <Label htmlFor="user-search">Search users</Label>
              <Input
                id="user-search"
                placeholder="Search name or login email"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          }
          actions={
            <CollapsibleTrigger
              render={<Button variant="outline" />}
              className="w-auto gap-2 px-3"
              aria-controls="user-additional-filters"
            >
              <SlidersHorizontalIcon aria-hidden="true" />
              {filterCount ? `Filters (${filterCount})` : "Filters"}
            </CollapsibleTrigger>
          }
        />
        <CollapsibleContent id="user-additional-filters">
          <div className="selfx-users-additional-filters">
            <div>
              <Label htmlFor="user-status">Status</Label>
              <SelectMenu
                id="user-status"
                ariaLabel="Filter account status"
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All statuses" },
                  ...["ACTIVE", "SUSPENDED", "DISABLED"].map((value) => ({
                    value,
                    label: title(value),
                  })),
                ]}
              />
            </div>
            <div>
              <Label htmlFor="user-role">Role</Label>
              <SelectMenu
                id="user-role"
                ariaLabel="Filter role"
                value={role}
                onChange={(v) => {
                  setRole(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All roles" },
                  { value: "store-admin", label: "Store Admin" },
                  { value: "staff", label: "Store Staff" },
                  ...roles.map((r) => ({ value: r.id, label: r.name })),
                ]}
              />
            </div>
            {token ? (
              <UserStoreFilter
                token={token}
                value={store}
                onChange={(next) => {
                  setStore(next);
                  setPage(1);
                }}
              />
            ) : null}
            {filterCount ? (
              <Button
                variant="ghost"
                aria-label="Clear filters"
                onClick={() => {
                  setStatus("");
                  setRole("");
                  setStore(null);
                  setPage(1);
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </CollapsibleContent>
      </Collapsible>
      <PageSection>
        <div className="selfx-users-directory">
          <TableContainer
            footer={
              <div className="selfx-users-pagination flex w-full flex-wrap items-center justify-between gap-3 text-sm">
                <span>
                  {result?.pagination.total ?? 0} users · Page {page} of{" "}
                  {result?.pagination.totalPages ?? 1}
                </span>
                <div className="flex items-center gap-2">
                  <SelectMenu
                    ariaLabel="Rows per page"
                    value={pageSize}
                    onChange={(value) => {
                      setPageSize(value);
                      setPage(1);
                    }}
                    options={["25", "50", "100"].map((value) => ({
                      value,
                      label: `${value} rows`,
                    }))}
                  />
                  <Button
                    variant="outline"
                    disabled={loading || page <= 1}
                    onClick={() => setPage((v) => v - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={
                      loading || !result || page >= result.pagination.totalPages
                    }
                    onClick={() => setPage((v) => v + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            }
          >
            <Table aria-label="User accounts" aria-busy={loading}>
              <TableHeader>
                <TableRow>
                  <TableHead>User details</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5}>Loading users…</TableCell>
                  </TableRow>
                ) : !result?.data.length ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      No users match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  result.data.map((user) => {
                    const platformRoles = user.isProtectedSuperadmin
                      ? ["Super Admin"]
                      : [
                          ...user.staticPlatformRoles.map(
                            (role) => `${platformRoleName(role)} (bootstrap)`,
                          ),
                          ...user.platformRoles.map(
                            (role) =>
                              `${role.name}${role.isActive ? "" : " (inactive)"}`,
                          ),
                        ];
                    const access = [
                      ...(platformRoles.length
                        ? [
                            {
                              id: "platform",
                              store: "Platform",
                              roles: platformRoles.join(", "),
                            },
                          ]
                        : []),
                      ...user.memberships.map((link) => ({
                        id: link.membershipId,
                        store: `${link.storeName}${link.storeStatus === "ACTIVE" ? "" : ` (${title(link.storeStatus)})`}`,
                        roles:
                          link.roles
                            .map(
                              (role) =>
                                `${role.name}${role.isActive ? "" : " (inactive)"}`,
                            )
                            .join(", ") || "No operational roles",
                      })),
                    ];
                    if (!access.length)
                      access.push({
                        id: "unlinked",
                        store: "No Store linked",
                        roles: "No role assigned",
                      });
                    return (
                      <Fragment key={user.id}>
                        {access.map((entry, index) => (
                          <TableRow key={entry.id}>
                            {index === 0 ? (
                              <TableCell rowSpan={access.length}>
                                <div className="font-medium">
                                  {user.displayName || "Unnamed user"}
                                  {user.deletedAt ? " (Deleted user)" : ""}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {user.email}
                                </div>
                              </TableCell>
                            ) : null}
                            <TableCell>{entry.store}</TableCell>
                            <TableCell>{entry.roles}</TableCell>
                            {index === 0 ? (
                              <TableCell
                                rowSpan={access.length}
                                className="whitespace-nowrap"
                              >
                                {
                                  <RegionalDateTime
                                    value={user.createdAt}
                                    kind="date"
                                  />
                                }
                              </TableCell>
                            ) : null}
                            {index === 0 ? (
                              <TableCell
                                rowSpan={access.length}
                                className="text-right"
                              >
                                {canEdit ? (
                                  <Button
                                    id={`user-edit-${user.id}`}
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      opening ||
                                      user.isProtectedSuperadmin ||
                                      Boolean(user.deletedAt)
                                    }
                                    onClick={(event) => {
                                      editTriggerRef.current =
                                        event.currentTarget;
                                      void edit(user.id);
                                    }}
                                  >
                                    <PencilIcon aria-hidden="true" />
                                    Edit
                                    <span className="sr-only">
                                      {" "}
                                      {user.email}
                                    </span>
                                  </Button>
                                ) : (
                                  "View only"
                                )}
                                {canEdit && !user.deletedAt ? (
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="ml-2"
                                    disabled={
                                      user.isProtectedSuperadmin ||
                                      user.id === session.user?.id
                                    }
                                    onClick={() => setDeleting(user)}
                                  >
                                    <Trash2Icon aria-hidden="true" />
                                    Delete
                                    <span className="sr-only">
                                      {" "}
                                      {user.email}
                                    </span>
                                  </Button>
                                ) : null}
                              </TableCell>
                            ) : null}
                          </TableRow>
                        ))}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </div>
      </PageSection>
      {editing && token ? (
        <UserEditor
          key={`${editing.id}:${editing.version}`}
          token={token}
          user={editing}
          roles={roles}
          returnFocus={editTriggerRef}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            restoreEditFocus.current = next.id;
            setEditing(null);
            showToast({
              title: "Changes saved",
              description: `Account updated for ${next.email}.`,
              variant: "success",
            });
            setRevision((v) => v + 1);
          }}
          onOwnerAssigned={(next) => {
            setEditing(next);
            showToast({
              title: "Store Admin assigned",
              description: "First Store Admin assigned successfully.",
              variant: "success",
            });
            setRevision((v) => v + 1);
          }}
        />
      ) : null}
      {deleting && token ? (
        <UserDeleteDialog
          name={deleting.displayName || deleting.email}
          email={deleting.email}
          description={
            deleting.memberships.length
              ? "This user is associated with a Store. Their account will be disabled and marked as deleted; their name and email remain for history. There is no restore action."
              : "This user has no Store association. Their login account will be permanently removed. Historical actions retain their name and email marked as deleted."
          }
          onClose={() => setDeleting(null)}
          onDelete={async (confirmEmail) => {
            await deleteUser(token, deleting, confirmEmail);
            setRevision((value) => value + 1);
            setNotice("User deleted successfully.");
          }}
        />
      ) : null}
      {historyOpen && token ? (
        <UserDeletionHistory
          token={token}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}
    </PageContainer>
  );
}
