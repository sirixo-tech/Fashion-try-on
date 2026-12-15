"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { StoreLaunchButton } from "./store-launch-button";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import {
  AdminUiScope,
  Button,
  ErrorState,
  Input,
  Label,
  SelectMenu,
  Textarea,
  useToast,
} from "@selfx/ui";
import { WorkspaceLoading } from "./workspace-loading";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import { listStoreProducts, type StoreProduct } from "@/lib/stores";
import { createStorefrontAssetUploadIntent } from "@/lib/storefront-homepage";
import {
  collectionHref,
  getStorefrontContent,
  saveStorefrontContent,
  type StorefrontCollection,
  type StorefrontContent,
  type StorefrontMenu,
  type StorefrontMenuItem,
} from "@/lib/storefront-content";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function move<T>(items: T[], index: number, delta: number): T[] {
  const next = [...items];
  const other = index + delta;
  if (other < 0 || other >= next.length) return items;
  [next[index], next[other]] = [next[other]!, next[index]!];
  return next;
}
function Ordering({
  label,
  index,
  count,
  onMove,
  disabled = false,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (delta: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} up`}
        disabled={disabled || !index}
        onClick={() => onMove(-1)}
      >
        <ArrowUp size={16} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} down`}
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown size={16} />
      </Button>
    </div>
  );
}

function ProductPicker({
  token,
  storeId,
  selected,
  names,
  onChange,
  single = false,
}: {
  token: string;
  storeId: string;
  selected: string[];
  names: Record<string, string>;
  onChange: (ids: string[]) => void;
  single?: boolean;
}) {
  const groupId = useId();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StoreProduct[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [knownNames, setKnownNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      void listStoreProducts(token, storeId, {
        page,
        pageSize: 20,
        search: query,
        status: "ACTIVE",
      })
        .then((result) => {
          if (!active) return;
          setItems(result.data);
          setMore(result.pagination.hasMore);
          setKnownNames((current) => ({
            ...current,
            ...Object.fromEntries(
              result.data.map((item) => [item.id, item.name]),
            ),
          }));
        })
        .catch((caught: Error) => {
          if (active) setError(caught.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, storeId, query, page, retry]);
  return (
    <div className="grid gap-3">
      {!single && selected.length > 0 && (
        <ol
          className="grid gap-1"
          aria-label="Selected products in display order"
        >
          {selected.map((id, index) => (
            <li
              key={id}
              className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1"
            >
              <span className="text-sm">
                {knownNames[id] || names[id] || "Unavailable product"}
              </span>
              <div className="flex">
                <Ordering
                  label={knownNames[id] || names[id] || "product"}
                  index={index}
                  count={selected.length}
                  onMove={(delta) => onChange(move(selected, index, delta))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${knownNames[id] || names[id] || "product"}`}
                  onClick={() =>
                    onChange(selected.filter((value) => value !== id))
                  }
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <Input
        aria-label="Search products"
        placeholder="Search active Store products"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
      />
      {error ? (
        <div role="alert">
          {error}
          <Button
            type="button"
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry product search
          </Button>
        </div>
      ) : loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading products…
        </p>
      ) : (
        <div className="max-h-64 overflow-auto rounded-lg border">
          {items.map((item) => (
            <label
              key={item.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 border-b px-3 last:border-0"
            >
              <input
                type={single ? "radio" : "checkbox"}
                name={single ? groupId : undefined}
                checked={selected.includes(item.id)}
                disabled={
                  !single &&
                  selected.length >= 200 &&
                  !selected.includes(item.id)
                }
                onChange={(event) =>
                  onChange(
                    single
                      ? [item.id]
                      : event.target.checked
                        ? [...selected, item.id]
                        : selected.filter((id) => id !== item.id),
                  )
                }
              />
              <span className="text-sm">{item.name}</span>
            </label>
          ))}
          {items.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              No active products found.
            </p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={page === 1 || loading}
          onClick={() => setPage((value) => value - 1)}
        >
          Previous
        </Button>
        <span className="text-sm">Page {page}</span>
        <Button
          type="button"
          variant="outline"
          disabled={!more || loading}
          onClick={() => setPage((value) => value + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function StorefrontContentEditor({
  section,
}: {
  section: "collections" | "navigation";
}) {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const { showToast } = useToast();
  const [draft, setDraft] = useState<StorefrontContent | null>(null);
  const [saved, setSaved] = useState("");
  const [storeId, setStoreId] = useState<string | null>(null);
  const currentStore = useRef<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<"menus" | "footer">("menus");
  useEffect(() => {
    const refresh = () => {
      currentStore.current = null;
      setDraft(null);
      setRevision((value) => value + 1);
    };
    const events = [
      "selfx:store-changed",
      "selfx:permissions-changed",
      "selfx:impersonation-changed",
    ];
    events.forEach((event) => window.addEventListener(event, refresh));
    return () =>
      events.forEach((event) => window.removeEventListener(event, refresh));
  }, []);
  useEffect(() => {
    let active = true;
    currentStore.current = null;
    setDraft(null);
    setStoreId(null);
    setError("");
    setSelectedId("");
    setBusy(false);
    setUploading(false);
    if (token)
      void getCurrentMerchantStoreAccess(token)
        .then(async (access) => {
          if (
            !access.store ||
            !hasStoreResourcePermission(access.permissions, "stores.view")
          )
            throw new Error("Store access required.");
          const content = await getStorefrontContent(token, access.store.id);
          if (!active) return;
          currentStore.current = access.store.id;
          setStoreId(access.store.id);
          setCanEdit(
            hasStoreResourcePermission(access.permissions, "stores.update"),
          );
          setDraft(content);
          setSaved(JSON.stringify(content));
        })
        .catch((caught: Error) => {
          if (active) setError(caught.message);
        });
    return () => {
      active = false;
      currentStore.current = null;
    };
  }, [token, revision]);
  function update(next: StorefrontContent) {
    if (!canEdit) return;
    setDraft(next);
    setError("");
  }
  async function save() {
    if (!token || !storeId || !draft || !canEdit) return;
    const savingStore = storeId;
    setBusy(true);
    setError("");
    try {
      const input = {
        version: draft.version,
        collections: draft.collections,
        menus: draft.menus,
        headerMenuId: draft.headerMenuId,
        footerMenuId: draft.footerMenuId,
        footer: draft.footer,
        ...(draft.aboutPage ? { aboutPage: draft.aboutPage } : {}),
        ...(draft.contactPage ? { contactPage: draft.contactPage } : {}),
      };
      const next = await saveStorefrontContent(token, storeId, input);
      if (currentStore.current !== savingStore) return;
      setDraft(next);
      setSaved(JSON.stringify(next));
      showToast({
        title:
          section === "collections"
            ? "Collections saved"
            : "Navigation and footer saved",
        variant: "success",
      });
    } catch (caught) {
      if (currentStore.current === savingStore)
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to save Store content.",
        );
    } finally {
      if (currentStore.current === savingStore) setBusy(false);
    }
  }
  async function upload(file: File, collection: StorefrontCollection) {
    if (!token || !storeId || !draft || !canEdit) return;
    const uploadingStore = storeId;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size < 1 ||
      file.size > 12 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG or WebP image up to 12 MB.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const intent = await createStorefrontAssetUploadIntent(token, storeId, {
        contentType: file.type,
        sizeBytes: file.size,
      });
      const response = await fetch(intent.uploadUrl, {
        method: intent.method,
        headers: intent.headers,
        body: file,
      });
      if (!response.ok) throw new Error("Image upload failed. Try again.");
      if (currentStore.current === uploadingStore)
        setDraft((current) =>
          current
            ? {
                ...current,
                collections: current.collections.map((item) =>
                  item.id === collection.id
                    ? {
                        ...item,
                        imageUrl: intent.readUrl,
                        imageStorageKey: intent.storageKey,
                      }
                    : item,
                ),
              }
            : current,
        );
    } catch (caught) {
      if (currentStore.current === uploadingStore)
        setError(
          caught instanceof Error ? caught.message : "Image upload failed.",
        );
    } finally {
      if (currentStore.current === uploadingStore) setUploading(false);
    }
  }
  if (!draft || !storeId || !token)
    return error ? (
      <ErrorState
        title="Store content unavailable"
        description={error}
        action={{
          label: "Retry",
          onClick: () => setRevision((value) => value + 1),
        }}
      />
    ) : (
      <WorkspaceLoading description="Opening Store content…" />
    );
  const names = Object.fromEntries(
    draft.products.map((product) => [product.id, product.name]),
  );
  const collection = draft.collections.find((item) => item.id === selectedId);
  const menu = draft.menus.find((item) => item.id === selectedId);
  const patchCollection = (patch: Partial<StorefrontCollection>) =>
    collection &&
    update({
      ...draft,
      collections: draft.collections.map((item) =>
        item.id === collection.id ? { ...item, ...patch } : item,
      ),
    });
  const patchMenu = (patch: Partial<StorefrontMenu>) =>
    menu &&
    update({
      ...draft,
      menus: draft.menus.map((item) =>
        item.id === menu.id ? { ...item, ...patch } : item,
      ),
    });
  const patchFooter = (patch: Partial<StorefrontContent["footer"]>) =>
    update({ ...draft, footer: { ...draft.footer, ...patch } });
  const assignmentOptions = [
    { value: "", label: "Store default" },
    ...draft.menus.map((item) => ({ value: item.id, label: item.title })),
  ];
  return (
    <AdminUiScope>
      <div className="grid gap-6 p-4 pb-24 md:p-6 md:pb-24">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mt-1 text-sm text-muted-foreground">
              {section === "collections"
                ? "Curate ordered product collections for every Store theme."
                : "Manage menus, header assignments and footer content across all themes."}
            </p>
          </div>
          <a
            href="/app/online-store/view"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm underline underline-offset-4"
          >
            View store ↗
          </a>
        </div>
        {!canEdit && (
          <p role="status" className="text-sm text-muted-foreground">
            You have view access. Store update permission is required to save
            changes.
          </p>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive p-4 text-sm text-destructive"
          >
            {error}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRevision((value) => value + 1)}
            >
              Reload saved content
            </Button>
          </div>
        )}
        <fieldset disabled={busy || uploading} className="min-w-0 space-y-5">
          {section === "collections" ? (
            <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
              <div className="grid gap-3 rounded-xl border bg-card p-4">
                <Button
                  type="button"
                  disabled={!canEdit || draft.collections.length >= 50}
                  onClick={() => {
                    const id = crypto.randomUUID();
                    update({
                      ...draft,
                      collections: [
                        ...draft.collections,
                        {
                          id,
                          title: "New collection",
                          slug: `collection-${id.slice(0, 8)}`,
                          description: "",
                          imageUrl: "",
                          imageStorageKey: "",
                          visible: false,
                          productIds: [],
                        },
                      ],
                    });
                    setSelectedId(id);
                  }}
                >
                  <Plus size={16} />
                  Add collection
                </Button>
                {draft.collections.map((item, index) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-2 ${selectedId === item.id ? "border-primary bg-accent" : ""}`}
                  >
                    <button
                      type="button"
                      className="min-h-11 w-full text-left text-sm font-medium"
                      onClick={() => setSelectedId(item.id)}
                      aria-current={selectedId === item.id ? "true" : undefined}
                    >
                      {item.title}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {item.visible ? "Visible" : "Hidden"} ·{" "}
                        {item.productIds.length} products
                      </span>
                    </button>
                    <Ordering
                      label={item.title}
                      disabled={!canEdit}
                      index={index}
                      count={draft.collections.length}
                      onMove={(delta) =>
                        update({
                          ...draft,
                          collections: move(draft.collections, index, delta),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              <fieldset
                disabled={!canEdit}
                className="grid min-w-0 gap-5 rounded-xl border bg-card p-6"
              >
                {collection ? (
                  <>
                    <h2 className="text-lg font-semibold">
                      Collection details
                    </h2>
                    <Field label="Title">
                      <Input
                        aria-label="Collection title"
                        maxLength={80}
                        value={collection.title}
                        onChange={(event) =>
                          patchCollection({ title: event.target.value })
                        }
                      />
                    </Field>
                    <Field label="URL name">
                      <Input
                        aria-label="Collection URL name"
                        maxLength={80}
                        value={collection.slug}
                        onChange={(event) =>
                          patchCollection({
                            slug: event.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, ""),
                          })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Use lowercase words separated by hyphens. Changing this
                        also updates menu links.
                      </p>
                    </Field>
                    <Field label="Description">
                      <Textarea
                        aria-label="Collection description"
                        maxLength={1200}
                        value={collection.description}
                        onChange={(event) =>
                          patchCollection({ description: event.target.value })
                        }
                      />
                    </Field>
                    <div className="flex flex-wrap items-center gap-4">
                      {collection.imageUrl && (
                        <Image
                          src={collection.imageUrl}
                          width={96}
                          height={96}
                          alt={collection.title}
                          unoptimized
                          className="h-24 w-24 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <Field label="Collection image URL">
                          <Input
                            aria-label="Collection image URL"
                            type="url"
                            placeholder="https://…"
                            value={collection.imageUrl}
                            onChange={(event) =>
                              patchCollection({
                                imageUrl: event.target.value,
                                imageStorageKey: "",
                              })
                            }
                          />
                        </Field>
                      </div>
                      <Label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm">
                        <Upload size={16} />
                        Upload
                        <input
                          type="file"
                          aria-label="Upload collection image"
                          className="sr-only"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) void upload(file, collection);
                          }}
                        />
                      </Label>
                      {collection.imageUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            patchCollection({
                              imageUrl: "",
                              imageStorageKey: "",
                            })
                          }
                        >
                          Remove image
                        </Button>
                      )}
                    </div>
                    <label className="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={collection.visible}
                        onChange={(event) =>
                          patchCollection({ visible: event.target.checked })
                        }
                      />
                      Show this collection on the storefront
                    </label>
                    <div className="grid gap-3 border-t pt-5">
                      <h3 className="font-medium">Products</h3>
                      <p className="text-sm text-muted-foreground">
                        Choose up to 200 active products and set their display
                        order.
                      </p>
                      <ProductPicker
                        key={collection.id}
                        token={token}
                        storeId={storeId}
                        names={names}
                        selected={collection.productIds}
                        onChange={(productIds) =>
                          patchCollection({ productIds })
                        }
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-3 border-t pt-4">
                      {canEdit && <StoreLaunchButton accessToken={token} storeId={storeId} kind="COLLECTION" resourceId={collection.id} name={collection.title} disabled={busy || uploading || JSON.stringify(draft) !== saved || !collection.visible || collection.productIds.length === 0} />}
                      {collection.visible && (
                        <a
                          href={collectionHref(collection)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm underline"
                        >
                          View saved collection ↗
                        </a>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          update({
                            ...draft,
                            collections: draft.collections.filter(
                              (item) => item.id !== collection.id,
                            ),
                          });
                          setSelectedId("");
                        }}
                      >
                        Remove collection
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="py-16 text-center">
                    <h2 className="font-semibold">Your Store collections</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Add a collection or select one to edit its products and
                      presentation.
                    </p>
                  </div>
                )}
              </fieldset>
            </div>
          ) : (
            <>
              <div
                className="flex gap-2"
                role="group"
                aria-label="Navigation sections"
              >
                <Button
                  type="button"
                  variant={tab === "menus" ? "default" : "outline"}
                  aria-pressed={tab === "menus"}
                  onClick={() => setTab("menus")}
                >
                  Menus
                </Button>
                <Button
                  type="button"
                  variant={tab === "footer" ? "default" : "outline"}
                  aria-pressed={tab === "footer"}
                  onClick={() => setTab("footer")}
                >
                  Header & footer
                </Button>
              </div>
              {tab === "menus" ? (
                <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                  <div className="grid gap-3 rounded-xl border bg-card p-4">
                    <Button
                      type="button"
                      disabled={!canEdit || draft.menus.length >= 8}
                      onClick={() => {
                        const id = crypto.randomUUID();
                        update({
                          ...draft,
                          menus: [
                            ...draft.menus,
                            { id, title: "New menu", items: [] },
                          ],
                        });
                        setSelectedId(id);
                      }}
                    >
                      <Plus size={16} />
                      Add menu
                    </Button>
                    {draft.menus.map((item) => (
                      <Button
                        type="button"
                        key={item.id}
                        variant={selectedId === item.id ? "secondary" : "ghost"}
                        className="justify-start"
                        onClick={() => setSelectedId(item.id)}
                      >
                        {item.title}
                      </Button>
                    ))}
                  </div>
                  <fieldset
                    disabled={!canEdit}
                    className="grid min-w-0 gap-5 rounded-xl border bg-card p-6"
                  >
                    {menu ? (
                      <>
                        <Field label="Menu name">
                          <Input
                            aria-label="Menu name"
                            maxLength={60}
                            value={menu.title}
                            onChange={(event) =>
                              patchMenu({ title: event.target.value })
                            }
                          />
                        </Field>
                        <p className="text-sm text-muted-foreground">
                          Set link order and optional parent links. Menus
                          support two levels.
                        </p>
                        {menu.items.map((item, index) => (
                          <MenuItemEditor
                            key={item.id}
                            item={item}
                            menu={menu}
                            content={draft}
                            index={index}
                            token={token}
                            storeId={storeId}
                            names={names}
                            onChange={(patch) =>
                              patchMenu({
                                items: menu.items.map((entry) =>
                                  entry.id === item.id
                                    ? { ...entry, ...patch }
                                    : entry,
                                ),
                              })
                            }
                            onMove={(delta) =>
                              patchMenu({
                                items: move(menu.items, index, delta),
                              })
                            }
                            onRemove={() =>
                              patchMenu({
                                items: menu.items.filter(
                                  (entry) =>
                                    entry.id !== item.id &&
                                    entry.parentId !== item.id,
                                ),
                              })
                            }
                          />
                        ))}
                        <Button
                          type="button"
                          variant="outline"
                          disabled={menu.items.length >= 40}
                          onClick={() =>
                            patchMenu({
                              items: [
                                ...menu.items,
                                {
                                  id: crypto.randomUUID(),
                                  parentId: "",
                                  label: "New link",
                                  type: "home",
                                  target: "",
                                },
                              ],
                            })
                          }
                        >
                          <Plus size={16} />
                          Add link
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={draft.headerMenuId === menu.id || draft.footerMenuId === menu.id}
                          title={draft.headerMenuId === menu.id || draft.footerMenuId === menu.id ? "Assign another header or footer menu before removing this one." : undefined}
                          onClick={() => {
                            update({
                              ...draft,
                              menus: draft.menus.filter(
                                (entry) => entry.id !== menu.id,
                              ),
                              headerMenuId:
                                draft.headerMenuId === menu.id
                                  ? ""
                                  : draft.headerMenuId,
                              footerMenuId:
                                draft.footerMenuId === menu.id
                                  ? ""
                                  : draft.footerMenuId,
                            });
                            setSelectedId("");
                          }}
                        >
                          Remove menu
                        </Button>
                      </>
                    ) : (
                      <p className="py-16 text-center text-sm text-muted-foreground">
                        Add a menu or select one to manage its links.
                      </p>
                    )}
                  </fieldset>
                </div>
              ) : (
                <fieldset
                  disabled={!canEdit}
                  className="grid gap-6 rounded-xl border bg-card p-6"
                >
                  <h2 className="text-lg font-semibold">Header & footer</h2>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Header menu">
                      <SelectMenu
                        ariaLabel="Header menu"
                        value={draft.headerMenuId}
                        options={assignmentOptions}
                        onChange={(headerMenuId) =>
                          update({ ...draft, headerMenuId })
                        }
                      />
                    </Field>
                    <Field label="Footer menu">
                      <SelectMenu
                        ariaLabel="Footer menu"
                        value={draft.footerMenuId}
                        options={assignmentOptions}
                        onChange={(footerMenuId) =>
                          update({ ...draft, footerMenuId })
                        }
                      />
                    </Field>
                  </div>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.footer.enabled}
                      onChange={(event) =>
                        patchFooter({ enabled: event.target.checked })
                      }
                    />
                    Show storefront footer
                  </label>
                  <Field label="About the Store">
                    <Textarea
                      aria-label="Footer about"
                      maxLength={600}
                      value={draft.footer.about}
                      onChange={(event) =>
                        patchFooter({ about: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Copyright line">
                    <Input
                      aria-label="Copyright line"
                      maxLength={160}
                      placeholder="Leave empty to use the year and Store name"
                      value={draft.footer.copyright}
                      onChange={(event) =>
                        patchFooter({ copyright: event.target.value })
                      }
                    />
                  </Field>
                  <div className="flex flex-wrap gap-6">
                    <label className="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={draft.footer.showEmail}
                        onChange={(event) =>
                          patchFooter({ showEmail: event.target.checked })
                        }
                      />
                      Show contact email
                    </label>
                    <label className="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={draft.footer.showPhone}
                        onChange={(event) =>
                          patchFooter({ showPhone: event.target.checked })
                        }
                      />
                      Show contact phone
                    </label>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Contact details use Online Store → Settings → General
                    settings.
                  </p>
                  <div className="grid gap-4 border-t pt-5">
                    <h3 className="font-medium">Social links</h3>
                    {draft.footer.socialLinks.map((link, index) => (
                      <div
                        key={index}
                        className="flex flex-wrap items-end gap-3"
                      >
                        <div className="min-w-40 flex-1">
                          <Field label="Platform name">
                            <Input
                              aria-label={`Social link ${index + 1} name`}
                              maxLength={40}
                              value={link.label}
                              onChange={(event) =>
                                patchFooter({
                                  socialLinks: draft.footer.socialLinks.map(
                                    (entry, position) =>
                                      position === index
                                        ? {
                                            ...entry,
                                            label: event.target.value,
                                          }
                                        : entry,
                                  ),
                                })
                              }
                            />
                          </Field>
                        </div>
                        <div className="min-w-52 flex-[2]">
                          <Field label="HTTPS URL">
                            <Input
                              aria-label={`Social link ${index + 1} URL`}
                              type="url"
                              value={link.url}
                              onChange={(event) =>
                                patchFooter({
                                  socialLinks: draft.footer.socialLinks.map(
                                    (entry, position) =>
                                      position === index
                                        ? { ...entry, url: event.target.value }
                                        : entry,
                                  ),
                                })
                              }
                            />
                          </Field>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove social link ${index + 1}`}
                          onClick={() =>
                            patchFooter({
                              socialLinks: draft.footer.socialLinks.filter(
                                (_, position) => position !== index,
                              ),
                            })
                          }
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      className="justify-self-start"
                      disabled={draft.footer.socialLinks.length >= 8}
                      onClick={() =>
                        patchFooter({
                          socialLinks: [
                            ...draft.footer.socialLinks,
                            { label: "", url: "" },
                          ],
                        })
                      }
                    >
                      <Plus size={16} />
                      Add social link
                    </Button>
                  </div>
                </fieldset>
              )}
            </>
          )}
        </fieldset>
        {uploading && (
          <p role="status" className="text-sm text-muted-foreground">
            Uploading image…
          </p>
        )}
        {canEdit && (
          <div className="fixed bottom-6 right-6 z-30 flex items-center gap-3 rounded-xl border bg-background p-2 shadow-lg">
            {JSON.stringify(draft) !== saved && (
              <span className="px-2 text-xs text-muted-foreground">
                Unsaved changes
              </span>
            )}
            <Button
              type="button"
              disabled={busy || uploading || JSON.stringify(draft) === saved}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        )}
      </div>
    </AdminUiScope>
  );
}

function MenuItemEditor({
  item,
  menu,
  content,
  index,
  token,
  storeId,
  names,
  onChange,
  onMove,
  onRemove,
}: {
  item: StorefrontMenuItem;
  menu: StorefrontMenu;
  content: StorefrontContent;
  index: number;
  token: string;
  storeId: string;
  names: Record<string, string>;
  onChange: (patch: Partial<StorefrontMenuItem>) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const siblings = menu.items.filter(
    (entry) => entry.parentId === item.parentId,
  );
  const siblingIndex = siblings.findIndex((entry) => entry.id === item.id);
  return (
    <div
      className={`grid gap-4 rounded-xl border p-4 ${item.parentId ? "sm:ml-6" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {item.parentId ? "Nested link" : "Menu link"} {index + 1}
        </span>
        <div className="flex">
          <Ordering
            label={item.label}
            index={siblingIndex}
            count={siblings.length}
            onMove={(delta) => {
              const next = siblings[siblingIndex + delta];
              if (next)
                onMove(
                  menu.items.findIndex((entry) => entry.id === next.id) - index,
                );
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${item.label} and its child links`}
            onClick={onRemove}
          >
            <Trash2 size={16} />
          </Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Link label">
          <Input
            aria-label={`Link ${index + 1} label`}
            maxLength={60}
            value={item.label}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        </Field>
        <Field label="Destination">
          <SelectMenu
            ariaLabel={`Link ${index + 1} destination`}
            value={item.type}
            options={[
              { value: "home", label: "Store home" },
              { value: "collections", label: "All collections" },
              { value: "collection", label: "Collection" },
              { value: "product", label: "Product" },
              { value: "external", label: "External website" },
              { value: "page", label: "Page" },
            ]}
            onChange={(type) => onChange({ type, target: "" })}
          />
        </Field>
      </div>
      {item.type === "external" && (
        <Field label="HTTPS URL">
          <Input
            aria-label={`Link ${index + 1} URL`}
            type="url"
            placeholder="https://…"
            value={item.target}
            onChange={(event) => onChange({ target: event.target.value })}
          />
        </Field>
      )}
      {item.type === "page" && <Field label="Page"><SelectMenu ariaLabel={`Link ${index + 1} page`} value={item.target} options={[{ value: "", label: "Choose a page" }, { value: "about", label: content.aboutPage?.visible ? "About us" : "About us (hidden on storefront)" }, { value: "contact", label: content.contactPage?.visible ? "Contact us" : "Contact us (hidden on storefront)" }]} onChange={(target) => onChange({ target })} /></Field>}
      {item.type === "collection" && (
        <Field label="Collection">
          <SelectMenu
            ariaLabel={`Link ${index + 1} collection`}
            value={item.target}
            options={[
              { value: "", label: "Choose a visible collection" },
              ...content.collections
                .filter((entry) => entry.visible)
                .map((entry) => ({ value: entry.id, label: entry.title })),
            ]}
            onChange={(target) => onChange({ target })}
          />
        </Field>
      )}
      {item.type === "product" && (
        <ProductPicker
          token={token}
          storeId={storeId}
          selected={item.target ? [item.target] : []}
          names={names}
          single
          onChange={(ids) => onChange({ target: ids[0] || "" })}
        />
      )}
      <Field label="Parent link">
        <SelectMenu
          ariaLabel={`Link ${index + 1} parent`}
          value={item.parentId}
          options={[
            { value: "", label: "Top level" },
            ...menu.items
              .filter(
                (entry) =>
                  entry.id !== item.id &&
                  !entry.parentId &&
                  !menu.items.some((child) => child.parentId === item.id),
              )
              .map((entry) => ({ value: entry.id, label: entry.label })),
          ]}
          onChange={(parentId) => onChange({ parentId })}
        />
      </Field>
    </div>
  );
}
