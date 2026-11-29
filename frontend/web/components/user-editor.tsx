"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { ChevronDownIcon, LoaderCircleIcon } from "lucide-react";
import {
  AlertDialog,
  Button,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Input,
  SecretInput,
  Label,
  SelectMenu,
} from "@selfx/ui";
import { type PlatformRole } from "@/lib/access-control";
import { SafeApiError } from "@/lib/api";
import { listStoreRoles } from "@/lib/stores";
import {
  assignFirstStoreOwner,
  updateUser,
  type ManagedUser,
  type MembershipInput,
  type StoreOption,
  type UserMembership,
  type UserRole,
} from "@/lib/users";
import {
  StorePicker,
  UserError,
  messageFor,
  title,
  platformRoleName,
} from "./user-store-picker";

export function UserEditor({
  token,
  user,
  roles,
  returnFocus,
  onClose,
  onSaved,
  onOwnerAssigned,
}: {
  token: string;
  user: ManagedUser;
  roles: PlatformRole[];
  returnFocus?: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSaved: (user: ManagedUser) => void;
  onOwnerAssigned: (user: ManagedUser) => void;
}) {
  const [name, setName] = useState(user.displayName ?? ""),
    [email, setEmail] = useState(user.email);
  const [status, setStatus] = useState(user.status),
    [password, setPassword] = useState("");
  const [roleIds, setRoleIds] = useState(user.platformRoles.map((r) => r.id));
  const [links, setLinks] = useState<MembershipInput[]>([]),
    [addedStores, setAddedStores] = useState<StoreOption[]>([]);
  const [newStore, setNewStore] = useState<StoreOption | null>(null),
    [ownerStore, setOwnerStore] = useState<StoreOption | null>(null);
  const [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [open, setOpen] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const savedUser = useRef<ManagedUser | null>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const changedRoles =
    [...roleIds].sort().join() !==
    user.platformRoles
      .map((r) => r.id)
      .sort()
      .join();
  const dirty =
    name !== (user.displayName ?? "") ||
    email !== user.email ||
    status !== user.status ||
    !!password ||
    changedRoles ||
    !!links.length;
  function requestClose() {
    if (busy || !open) return;
    if (dirty || newStore || ownerStore || confirmation)
      setConfirmDiscard(true);
    else setOpen(false);
  }
  function changeLink(input: MembershipInput) {
    setLinks((current) => [
      ...current.filter((l) => l.storeId !== input.storeId),
      input,
    ]);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setFieldError("");
    if (!name.trim()) {
      setError("Enter a full name.");
      setFieldError("name");
      return;
    }
    if (password && password.length < 12) {
      setError("New password must contain at least 12 characters.");
      setFieldError("password");
      return;
    }
    setBusy(true);
    try {
      savedUser.current = await updateUser(token, user.id, {
        version: user.version,
        displayName: name.trim(),
        email: email.trim(),
        status,
        ...(password ? { newPassword: password } : {}),
        ...(changedRoles ? { platformRoleIds: roleIds } : {}),
        memberships: links,
      });
      setOpen(false);
    } catch (caught) {
      setError(messageFor(caught));
      if (
        caught instanceof SafeApiError &&
        caught.code === "USER_EMAIL_CONFLICT"
      )
        setFieldError("email");
    } finally {
      setPassword("");
      setBusy(false);
    }
  }
  async function assignOwner() {
    if (busy || !ownerStore || dirty) return;
    setBusy(true);
    setAssigning(true);
    setError("");
    try {
      onOwnerAssigned(
        await assignFirstStoreOwner(token, user.id, {
          version: user.version,
          storeId: ownerStore.id,
          confirmStoreName: confirmation,
        }),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
      setAssigning(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          if (savedUser.current) onSaved(savedUser.current);
          else onClose();
        }
      }}
    >
      <DialogContent
        finalFocus={returnFocus}
        size="standard"
        closeDisabled={busy || !open}
      >
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>
            Update account details and access across linked Stores.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => void save(event)}
          aria-label="Edit user"
          className="contents"
        >
          <DialogPanel className="space-y-4">
            {error ? <UserError message={error} /> : null}
            <fieldset disabled={busy || !open} className="min-w-0 space-y-5">
              <div className="grid gap-5">
                <div>
                  <Label htmlFor="edit-user-name">Full name</Label>
                  <Input
                    id="edit-user-name"
                    required
                    maxLength={160}
                    value={name}
                    aria-invalid={fieldError === "name"}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-user-email">Login email</Label>
                  <Input
                    id="edit-user-email"
                    type="email"
                    required
                    maxLength={320}
                    value={email}
                    aria-invalid={fieldError === "email"}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Used for sign-in and password recovery. Store contact email
                    stays separate.
                  </p>
                </div>
              </div>
              <div>
                <Label htmlFor="edit-user-password">
                  New password (optional)
                </Label>
                <SecretInput
                  id="edit-user-password"
                  saved
                  revealable
                  aria-describedby="edit-user-password-hint"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={256}
                  value={password}
                  aria-invalid={fieldError === "password"}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p
                  id="edit-user-password-hint"
                  className="mt-1 text-xs text-muted-foreground"
                >
                  Password saved. Enter a new password to replace it. Changing
                  login email or password signs the user out and invalidates
                  existing reset links.
                </p>
              </div>
              <div>
                <Label>Account status</Label>
                <SelectMenu
                  ariaLabel="Account status"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "ACTIVE", label: "Active" },
                    { value: "SUSPENDED", label: "Suspended" },
                    { value: "DISABLED", label: "Disabled" },
                  ]}
                />
              </div>
              <AccessSection
                title="Platform access"
                id="platform-access-heading"
              >
                {user.staticPlatformRoles.length ? (
                  <p className="text-sm text-muted-foreground">
                    Bootstrap access:{" "}
                    {user.staticPlatformRoles.map(platformRoleName).join(", ")}.
                    Changing bootstrap authority requires controlled account
                    maintenance.
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Platform roles grant access across SelfX. Store roles below
                  apply only to their selected Store.
                </p>
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={roleIds.includes(role.id)}
                      disabled={!role.isActive && !roleIds.includes(role.id)}
                      onCheckedChange={() =>
                        setRoleIds((current) =>
                          current.includes(role.id)
                            ? current.filter((id) => id !== role.id)
                            : [...current, role.id],
                        )
                      }
                    />
                    {role.name}
                    {role.isActive ? "" : " (inactive)"}
                  </label>
                ))}
              </AccessSection>
              <AccessSection
                title="Store memberships"
                id="store-access-heading"
              >
                {!user.memberships.length && !addedStores.length ? (
                  <p className="text-sm text-muted-foreground">
                    No Store linked.
                  </p>
                ) : null}
                {user.memberships.map((link) => (
                  <MembershipEditor
                    key={link.storeId}
                    token={token}
                    membership={link}
                    pending={links.find((l) => l.storeId === link.storeId)}
                    onChange={changeLink}
                  />
                ))}
                {addedStores.map((store) => (
                  <MembershipEditor
                    key={store.id}
                    token={token}
                    store={store}
                    pending={links.find((l) => l.storeId === store.id)}
                    onChange={changeLink}
                    onRemove={() => {
                      setAddedStores((current) =>
                        current.filter((s) => s.id !== store.id),
                      );
                      setLinks((current) =>
                        current.filter((l) => l.storeId !== store.id),
                      );
                    }}
                  />
                ))}
                <div className="flex flex-wrap items-end gap-3">
                  <StorePicker
                    token={token}
                    label="Link to Store"
                    value={newStore}
                    activeOnly
                    onChange={setNewStore}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      !newStore ||
                      [
                        ...user.memberships.map((m) => m.storeId),
                        ...addedStores.map((s) => s.id),
                      ].includes(newStore.id)
                    }
                    onClick={() => {
                      if (newStore) {
                        setAddedStores((current) => [...current, newStore]);
                        changeLink({
                          storeId: newStore.id,
                          status: "ACTIVE",
                          roleIds: [],
                        });
                        setNewStore(null);
                      }
                    }}
                  >
                    Add Store membership
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  New links grant Store-wide scope using the selected shared
                  roles. Existing scopes stay unchanged. Revoke a membership to
                  remove Store access.
                </p>
              </AccessSection>
              <AccessSection
                title="Assign first Store Admin"
                id="first-owner-heading"
                triggerLabel="Assign first Store Admin settings"
              >
                <p className="text-sm text-muted-foreground">
                  For an active Store with no active Store Admin. Grants Store
                  Admin permissions from the shared Store Admin role.
                </p>
                <StorePicker
                  token={token}
                  label="Admin Store"
                  value={ownerStore}
                  activeOnly
                  onChange={(value) => {
                    setOwnerStore(value);
                    setConfirmation("");
                  }}
                />
                {ownerStore ? (
                  <div>
                    <Label htmlFor="owner-confirmation">
                      Type “{ownerStore.name}” to confirm
                    </Label>
                    <Input
                      id="owner-confirmation"
                      autoComplete="off"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                    />
                  </div>
                ) : null}
                {dirty ? (
                  <p className="text-sm text-muted-foreground">
                    Save your other changes and reopen Edit before assigning
                    Store Admin access.
                  </p>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    busy ||
                    dirty ||
                    user.status !== "ACTIVE" ||
                    !ownerStore ||
                    confirmation !== ownerStore.name
                  }
                  aria-busy={assigning}
                  onClick={() => void assignOwner()}
                >
                  {assigning ? (
                    <LoaderCircleIcon
                      aria-hidden="true"
                      className="selfx-dialog-spinner"
                    />
                  ) : null}
                  {assigning ? "Assigning…" : "Assign first Store Admin"}
                </Button>
              </AccessSection>
            </fieldset>
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              ref={cancelRef}
              disabled={busy || !open}
              onClick={requestClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !dirty || !open}
              aria-busy={busy && !assigning}
            >
              {busy && !assigning ? (
                <LoaderCircleIcon
                  aria-hidden="true"
                  className="selfx-dialog-spinner"
                />
              ) : null}
              {busy && !assigning ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <DialogContent
          size="compact"
          showCloseButton={false}
          initialFocus={keepEditingRef}
          finalFocus={cancelRef}
        >
          <DialogHeader>
            <DialogTitle>Discard changes?</DialogTitle>
            <DialogDescription>
              Your unsaved edits will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              ref={keepEditingRef}
              variant="outline"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep editing
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmDiscard(false);
                setOpen(false);
              }}
            >
              Discard changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </AlertDialog>
    </Dialog>
  );
}

function AccessSection({
  title,
  id,
  triggerLabel = title,
  children,
}: {
  title: string;
  id: string;
  triggerLabel?: string;
  children: ReactNode;
}) {
  return (
    <Collapsible className="selfx-dialog-disclosure border-t pt-2">
      <h3 id={id}>
        <CollapsibleTrigger
          type="button"
          aria-label={triggerLabel}
          className="font-semibold"
        >
          {title}
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent keepMounted className="selfx-dialog-disclosure-panel">
        <div className="space-y-3 pt-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function MembershipEditor({
  token,
  membership,
  store,
  pending,
  onChange,
  onRemove,
}: {
  token: string;
  membership?: UserMembership;
  store?: StoreOption;
  pending?: MembershipInput;
  onChange: (input: MembershipInput) => void;
  onRemove?: () => void;
}) {
  const storeId = membership?.storeId ?? store!.id;
  const initial: MembershipInput = {
    storeId,
    ...(membership
      ? {
          membershipId: membership.membershipId,
          updatedAt: membership.updatedAt,
        }
      : {}),
    status:
      membership?.status === "ACTIVE"
        ? "ACTIVE"
        : membership?.status === "REVOKED"
          ? "REVOKED"
          : "SUSPENDED",
    roleIds: membership?.roles.map((r) => r.id) ?? [],
  };
  const value = pending ?? initial;
  const locked =
    (membership?.storeStatus !== undefined &&
      membership.storeStatus !== "ACTIVE") ||
    membership?.isStoreAdmin === true ||
    membership?.membershipRole === "ORGANIZATION_OWNER" ||
    Boolean(membership?.deletedAt);
  const [roles, setRoles] = useState<UserRole[]>([]),
    [error, setError] = useState(""),
    [page, setPage] = useState(1),
    [totalPages, setTotalPages] = useState(1),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    if (locked) return;
    let active = true;
    setLoading(true);
    listStoreRoles(token, storeId, { page, pageSize: 25 })
      .then((result) => {
        if (active) {
          setRoles(result.data);
          setTotalPages(result.pagination.totalPages);
          setError("");
        }
      })
      .catch((caught) => {
        if (active) setError(messageFor(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, storeId, locked, page]);
  return (
    <div className="space-y-2 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-medium">{membership?.storeName ?? store?.name}</h4>
        {onRemove ? (
          <Button type="button" size="sm" variant="ghost" onClick={onRemove}>
            Remove new link
          </Button>
        ) : null}
      </div>
      {locked ? (
        <p className="text-sm text-muted-foreground">
          {membership?.roles.map((r) => r.name).join(", ") ||
            "No operational roles"}{" "}
          · {title(membership!.status)} · {title(membership!.storeStatus)}.{" "}
          {membership?.isStoreAdmin ||
          membership?.membershipRole === "ORGANIZATION_OWNER"
            ? "Store Admin links are protected in this account editor."
            : membership?.deletedAt
              ? "Deleted links cannot be restored."
              : "Inactive Store links are read-only."}
        </p>
      ) : (
        <>
          <SelectMenu
            ariaLabel={`Membership status for ${membership?.storeName ?? store?.name}`}
            value={value.status}
            onChange={(status) => onChange({ ...value, status })}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "SUSPENDED", label: "Suspended" },
              { value: "REVOKED", label: "Revoked" },
            ]}
          />
          {error ? <UserError message={error} /> : null}
          {loading ? (
            <p className="text-sm">Loading Store roles…</p>
          ) : (
            roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={value.roleIds.includes(role.id)}
                  disabled={!role.isActive && !value.roleIds.includes(role.id)}
                  onCheckedChange={() =>
                    onChange({
                      ...value,
                      roleIds: value.roleIds.includes(role.id)
                        ? value.roleIds.filter((id) => id !== role.id)
                        : [...value.roleIds, role.id],
                    })
                  }
                />
                {role.name}
                {role.isActive ? "" : " (inactive)"}
              </label>
            ))
          )}
          {totalPages > 1 ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page === 1 || loading}
                onClick={() => setPage((v) => v - 1)}
              >
                Previous roles
              </Button>
              <span className="text-xs">
                {page} / {totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page === totalPages || loading}
                onClick={() => setPage((v) => v + 1)}
              >
                Next roles
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
