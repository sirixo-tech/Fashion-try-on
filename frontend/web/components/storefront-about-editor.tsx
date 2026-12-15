"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  AdminUiScope,
  Button,
  buttonVariants,
  ErrorState,
  Input,
  Label,
  SelectMenu,
  Textarea,
  useToast,
} from "@selfx/ui";
import { WorkspaceLoading } from "./workspace-loading";
import { useSession } from "@/lib/session";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
} from "@/lib/current-store";
import { createStorefrontAssetUploadIntent } from "@/lib/storefront-homepage";
import {
  aboutPageHref,
  defaultStorefrontAboutPage,
  getStorefrontContent,
  saveStorefrontContent,
  type StorefrontAboutPage,
  type StorefrontAboutSection,
  type StorefrontContent,
} from "@/lib/storefront-content";

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function ImageField({
  value,
  onChange,
  onUpload,
}: {
  value: { imageUrl: string; imageStorageKey: string };
  onChange: (patch: { imageUrl: string; imageStorageKey: string }) => void;
  onUpload: (file: File) => void;
}) {
  const inputId = useId();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <Field id={inputId} label="Image URL">
            <Input
              id={inputId}
              type="url"
              value={value.imageStorageKey ? "" : value.imageUrl}
              placeholder={
                value.imageStorageKey ? "Uploaded Store image" : "https://…"
              }
              onChange={(event) =>
                onChange({ imageUrl: event.target.value, imageStorageKey: "" })
              }
            />
          </Field>
        </div>
        <Label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm">
          <Upload size={16} />
          Upload
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Upload section image"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onUpload(file);
            }}
          />
        </Label>
        {value.imageUrl && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange({ imageUrl: "", imageStorageKey: "" })}
          >
            Remove image
          </Button>
        )}
      </div>
      {value.imageUrl && (
        <Image
          src={value.imageUrl}
          alt="Selected Store page image"
          width={180}
          height={120}
          unoptimized
          className="h-28 w-44 rounded-lg border object-cover"
        />
      )}
      <p className="text-xs text-muted-foreground">
        JPEG, PNG or WebP, up to 12 MB. The current theme supplies a sample
        image until you add one.
      </p>
    </div>
  );
}

export function StorefrontAboutEditor({
  indexOnly = false,
}: {
  indexOnly?: boolean;
}) {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const { showToast } = useToast();
  const formId = useId();
  const [content, setContent] = useState<StorefrontContent | null>(null);
  const [page, setPage] = useState<StorefrontAboutPage | null>(null);
  const [savedPage, setSavedPage] = useState<StorefrontAboutPage | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const [selected, setSelected] = useState<
    "introduction" | "seo" | StorefrontAboutSection["id"]
  >("introduction");
  useEffect(() => {
    const refresh = () => {
      generation.current++;
      setPage(null);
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
    const epoch = ++generation.current;
    setContent(null);
    setPage(null);
    setSavedPage(null);
    setError("");
    setStoreId(null);
    setBusy(false);
    setUploading(false);
    setSelected("introduction");
    if (token)
      void (async () => {
        const access = await getCurrentMerchantStoreAccess(token);
        if (
          !access.store ||
          !hasStoreResourcePermission(access.permissions, "stores.view")
        )
          throw new Error("Store access required.");
        const next = await getStorefrontContent(token, access.store.id);
        if (generation.current !== epoch) return;
        const nextPage = next.aboutPage ?? defaultStorefrontAboutPage();
        setContent(next);
        setPage(nextPage);
        setSavedPage(nextPage);
        setStoreId(access.store.id);
        setCanEdit(
          hasStoreResourcePermission(access.permissions, "stores.update"),
        );
      })().catch((caught: Error) => {
        if (generation.current === epoch) setError(caught.message);
      });
    return () => {
      generation.current++;
    };
  }, [token, revision]);
  function change(patch: Partial<StorefrontAboutPage>) {
    setPage((current) => (current ? { ...current, ...patch } : current));
    setError("");
  }
  const section = page?.sections.find((item) => item.id === selected);
  function changeSection(patch: Partial<StorefrontAboutSection>) {
    if (page && section)
      change({
        sections: page.sections.map((item) =>
          item.id === section.id ? { ...item, ...patch } : item,
        ),
      });
  }
  function reorder(index: number, delta: number) {
    if (!page) return;
    const next = [...page.sections];
    const other = index + delta;
    if (other < 0 || other >= next.length) return;
    [next[index], next[other]] = [next[other]!, next[index]!];
    change({ sections: next });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!token || !storeId || !page || !content || !canEdit) return;
    const epoch = generation.current;
    setBusy(true);
    setError("");
    try {
      const next = await saveStorefrontContent(token, storeId, {
        version: content.version,
        collections: content.collections,
        menus: content.menus,
        headerMenuId: content.headerMenuId,
        footerMenuId: content.footerMenuId,
        footer: content.footer,
        aboutPage: page,
        ...(content.contactPage ? { contactPage: content.contactPage } : {}),
      });
      if (generation.current !== epoch) return;
      const nextPage = next.aboutPage ?? page;
      setContent(next);
      setPage(nextPage);
      setSavedPage(nextPage);
      showToast({ title: "About us saved", variant: "success" });
    } catch (caught) {
      if (generation.current === epoch)
        setError(
          caught instanceof Error ? caught.message : "Unable to save About Us.",
        );
    } finally {
      if (generation.current === epoch) setBusy(false);
    }
  }
  async function upload(file: File, sectionId?: StorefrontAboutSection["id"]) {
    if (!token || !storeId || !canEdit) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size < 1 ||
      file.size > 12 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG or WebP image up to 12 MB.");
      return;
    }
    const epoch = generation.current;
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
      if (!response.ok)
        throw new Error("Image upload failed. Please try again.");
      if (generation.current !== epoch) return;
      const patch = {
        imageUrl: intent.readUrl,
        imageStorageKey: intent.storageKey,
      };
      setPage((current) =>
        current
          ? sectionId
            ? {
                ...current,
                sections: current.sections.map((item) =>
                  item.id === sectionId ? { ...item, ...patch } : item,
                ),
              }
            : { ...current, ...patch }
          : current,
      );
    } catch (caught) {
      if (generation.current === epoch)
        setError(
          caught instanceof Error ? caught.message : "Image upload failed.",
        );
    } finally {
      if (generation.current === epoch) setUploading(false);
    }
  }
  if (!page || !content || !savedPage)
    return (
      <AdminUiScope>
        {error ? (
          <ErrorState
            title="Page unavailable"
            description={error}
            action={{
              label: "Retry",
              onClick: () => setRevision((value) => value + 1),
            }}
          />
        ) : (
          <WorkspaceLoading description="Opening About Us…" />
        )}
      </AdminUiScope>
    );
  if (indexOnly)
    return (
      <AdminUiScope>
        <div className="grid gap-5 p-4 md:p-6">
          <p className="text-sm text-muted-foreground">
            Manage the pages shown by every Store theme. New pages include
            sample content and theme imagery to replace with your own.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-xl border bg-card p-6">
            <div className="flex items-start gap-4">
              <FileText size={22} className="mt-1 text-muted-foreground" />
              <div>
                <h2 className="font-semibold">About us</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your story, values, craftsmanship and team.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {page.visible
                    ? "Visible on the storefront"
                    : "Hidden on the storefront"}
                </p>
              </div>
            </div>
            <a
              className={buttonVariants({ variant: "outline" })}
              href="/app/online-store/pages/about"
            >
              {canEdit ? "Edit About us" : "View About us settings"}
            </a>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-xl border bg-card p-6">
            <div className="flex items-start gap-4">
              <FileText size={22} className="mt-1 text-muted-foreground" />
              <div>
                <h2 className="font-semibold">Contact us</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Store contact details, hours and directions.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {content.contactPage?.visible
                    ? "Visible on the storefront"
                    : "Hidden on the storefront"}
                </p>
              </div>
            </div>
            <a
              className={buttonVariants({ variant: "outline" })}
              href="/app/online-store/pages/contact"
            >
              {canEdit ? "Edit Contact us" : "View Contact us settings"}
            </a>
          </div>
        </div>
      </AdminUiScope>
    );
  const dirty = JSON.stringify(page) !== JSON.stringify(savedPage);
  return (
    <AdminUiScope>
      <div className="grid gap-6 p-4 pb-24 md:p-6 md:pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="/app/online-store/pages"
            className="text-sm text-muted-foreground underline underline-offset-4"
          >
            ← Pages
          </a>
          {savedPage.visible && (
            <a
              href={aboutPageHref(savedPage)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              View saved page
            </a>
          )}
        </div>
        {!canEdit && (
          <p className="text-sm text-muted-foreground">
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
              Reload saved page
            </Button>
          </div>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="lg:hidden">
            <SelectMenu
              ariaLabel="About Us section"
              value={selected}
              options={[
                {
                  value: "introduction" as const,
                  label: "Introduction & visibility",
                },
                ...page.sections.map((item) => ({
                  value: item.id,
                  label: {
                    story: "Our story",
                    craftsmanship: "Image & text",
                    values: "Values",
                    founder: "Founder / team",
                    cta: "Call to action",
                  }[item.id],
                })),
                { value: "seo" as const, label: "Search & sharing" },
              ]}
              onChange={setSelected}
            />
          </div>
          <nav
            aria-label="About Us settings"
            className="hidden gap-2 rounded-xl border bg-card p-3 lg:grid"
          >
            <Button
              type="button"
              variant={selected === "introduction" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => setSelected("introduction")}
            >
              Introduction & visibility
            </Button>
            {page.sections.map((item, index) => (
              <div
                key={item.id}
                className={`rounded-lg border p-2 ${selected === item.id ? "border-primary bg-accent" : "border-transparent"}`}
              >
                <button
                  type="button"
                  className="min-h-11 w-full text-left text-sm font-medium"
                  aria-current={selected === item.id ? "true" : undefined}
                  onClick={() => setSelected(item.id)}
                >
                  {
                    {
                      story: "Our story",
                      craftsmanship: "Image & text",
                      values: "Values",
                      founder: "Founder / team",
                      cta: "Call to action",
                    }[item.id]
                  }
                  <span className="block text-xs font-normal text-muted-foreground">
                    {item.visible ? "Enabled" : "Hidden"}
                  </span>
                </button>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${item.heading || item.id} up`}
                    disabled={!canEdit || busy || uploading || index === 0}
                    onClick={() => reorder(index, -1)}
                  >
                    <ArrowUp size={16} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${item.heading || item.id} down`}
                    disabled={
                      !canEdit ||
                      busy ||
                      uploading ||
                      index === page.sections.length - 1
                    }
                    onClick={() => reorder(index, 1)}
                  >
                    <ArrowDown size={16} />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant={selected === "seo" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => setSelected("seo")}
            >
              Search & sharing
            </Button>
          </nav>
          <form
            id={formId}
            onSubmit={(event) => void save(event)}
            className="min-w-0 rounded-xl border bg-card p-6"
          >
            <fieldset
              disabled={!canEdit || busy || uploading}
              className="grid min-w-0 gap-5"
            >
              {section && (
                <div className="flex items-center gap-2 lg:hidden">
                  <span className="mr-auto text-xs text-muted-foreground">
                    Section order
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Move current section up"
                    disabled={
                      page.sections.findIndex(
                        (item) => item.id === section.id,
                      ) === 0
                    }
                    onClick={() =>
                      reorder(
                        page.sections.findIndex(
                          (item) => item.id === section.id,
                        ),
                        -1,
                      )
                    }
                  >
                    <ArrowUp size={16} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Move current section down"
                    disabled={
                      page.sections.findIndex(
                        (item) => item.id === section.id,
                      ) ===
                      page.sections.length - 1
                    }
                    onClick={() =>
                      reorder(
                        page.sections.findIndex(
                          (item) => item.id === section.id,
                        ),
                        1,
                      )
                    }
                  >
                    <ArrowDown size={16} />
                  </Button>
                </div>
              )}
              {selected === "introduction" ? (
                <>
                  <h2 className="text-lg font-semibold">
                    Introduction & visibility
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    The starter story, team and values are samples. Replace them
                    with your Store's details before sharing.
                  </p>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={page.visible}
                      onChange={(event) =>
                        change({ visible: event.target.checked })
                      }
                    />
                    Show About us on the storefront
                  </label>
                  <Field id="about-title" label="Page title">
                    <Input
                      id="about-title"
                      required
                      maxLength={100}
                      value={page.title}
                      onChange={(event) =>
                        change({ title: event.target.value })
                      }
                    />
                  </Field>
                  <Field id="about-slug" label="URL name">
                    <Input
                      id="about-slug"
                      required
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      maxLength={80}
                      value={page.slug}
                      onChange={(event) =>
                        change({
                          slug: event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, ""),
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Use lowercase words separated by hyphens. Menu links
                      follow this value.
                    </p>
                  </Field>
                  <Field id="about-intro" label="Short introduction">
                    <Textarea
                      id="about-intro"
                      maxLength={600}
                      rows={4}
                      value={page.introduction}
                      onChange={(event) =>
                        change({ introduction: event.target.value })
                      }
                    />
                  </Field>
                  <ImageField
                    value={page}
                    onChange={change}
                    onUpload={(file) => void upload(file)}
                  />
                  <p className="text-sm text-muted-foreground">
                    Add this page to a header or footer menu in Online Store →
                    Navigation.
                  </p>
                </>
              ) : selected === "seo" ? (
                <>
                  <h2 className="text-lg font-semibold">Search & sharing</h2>
                  <Field id="about-seo-title" label="SEO title">
                    <Input
                      id="about-seo-title"
                      maxLength={80}
                      value={page.seoTitle}
                      placeholder={page.title}
                      onChange={(event) =>
                        change({ seoTitle: event.target.value })
                      }
                    />
                  </Field>
                  <Field id="about-seo-description" label="SEO description">
                    <Textarea
                      id="about-seo-description"
                      maxLength={200}
                      rows={4}
                      value={page.seoDescription}
                      placeholder="Describe this Store’s story"
                      onChange={(event) =>
                        change({ seoDescription: event.target.value })
                      }
                    />
                  </Field>
                  <p className="text-sm text-muted-foreground">
                    The introduction and banner provide fallback description and
                    sharing imagery.
                  </p>
                </>
              ) : section ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">
                      {
                        {
                          story: "Our story",
                          craftsmanship: "Image & text",
                          values: "Values",
                          founder: "Founder / team",
                          cta: "Call to action",
                        }[section.id]
                      }
                    </h2>
                    <label className="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={section.visible}
                        onChange={(event) =>
                          changeSection({ visible: event.target.checked })
                        }
                      />
                      Show section
                    </label>
                  </div>
                  <Field id="about-section-heading" label="Section heading">
                    <Input
                      id="about-section-heading"
                      maxLength={100}
                      value={section.heading}
                      onChange={(event) =>
                        changeSection({ heading: event.target.value })
                      }
                    />
                  </Field>
                  {section.id === "founder" && (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field id="about-person-name" label="Name">
                        <Input
                          id="about-person-name"
                          maxLength={80}
                          value={section.personName}
                          onChange={(event) =>
                            changeSection({ personName: event.target.value })
                          }
                        />
                      </Field>
                      <Field id="about-person-role" label="Role or title">
                        <Input
                          id="about-person-role"
                          maxLength={100}
                          value={section.personRole}
                          onChange={(event) =>
                            changeSection({ personRole: event.target.value })
                          }
                        />
                      </Field>
                    </div>
                  )}
                  <Field id="about-section-body" label="Content">
                    <Textarea
                      id="about-section-body"
                      maxLength={4000}
                      rows={7}
                      value={section.body}
                      onChange={(event) =>
                        changeSection({ body: event.target.value })
                      }
                    />
                  </Field>
                  {!["values", "cta"].includes(section.id) && (
                    <ImageField
                      value={section}
                      onChange={changeSection}
                      onUpload={(file) => void upload(file, section.id)}
                    />
                  )}
                  {section.id === "values" && (
                    <div className="grid gap-4 border-t pt-5">
                      {section.cards.map((card, index) => (
                        <div
                          key={index}
                          className="grid gap-3 rounded-xl border p-4"
                        >
                          <Field
                            id={`about-value-${index}-title`}
                            label={`Value ${index + 1} title`}
                          >
                            <Input
                              id={`about-value-${index}-title`}
                              maxLength={80}
                              value={card.title}
                              onChange={(event) =>
                                changeSection({
                                  cards: section.cards.map((item, position) =>
                                    position === index
                                      ? { ...item, title: event.target.value }
                                      : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <Field
                            id={`about-value-${index}-body`}
                            label={`Value ${index + 1} description`}
                          >
                            <Textarea
                              id={`about-value-${index}-body`}
                              maxLength={400}
                              value={card.body}
                              onChange={(event) =>
                                changeSection({
                                  cards: section.cards.map((item, position) =>
                                    position === index
                                      ? { ...item, body: event.target.value }
                                      : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <Button
                            type="button"
                            variant="ghost"
                            className="justify-self-start"
                            onClick={() =>
                              changeSection({
                                cards: section.cards.filter(
                                  (_, position) => position !== index,
                                ),
                              })
                            }
                          >
                            <Trash2 size={16} />
                            Remove value
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        className="justify-self-start"
                        disabled={section.cards.length >= 6}
                        onClick={() =>
                          changeSection({
                            cards: [...section.cards, { title: "", body: "" }],
                          })
                        }
                      >
                        <Plus size={16} />
                        Add value
                      </Button>
                    </div>
                  )}
                  {section.id === "cta" && (
                    <div className="grid gap-4 border-t pt-5">
                      {section.buttons.map((button, index) => (
                        <div
                          key={index}
                          className="grid gap-4 rounded-xl border p-4"
                        >
                          <Field
                            id={`about-button-${index}`}
                            label={`Button ${index + 1} label`}
                          >
                            <Input
                              id={`about-button-${index}`}
                              required
                              maxLength={40}
                              value={button.label}
                              onChange={(event) =>
                                changeSection({
                                  buttons: section.buttons.map(
                                    (item, position) =>
                                      position === index
                                        ? { ...item, label: event.target.value }
                                        : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <SelectMenu
                            ariaLabel={`Button ${index + 1} destination`}
                            value={button.type}
                            options={[
                              {
                                value: "collections",
                                label: "All collections",
                              },
                              { value: "collection", label: "Collection" },
                              { value: "contact", label: "Contact Store" },
                            ]}
                            onChange={(type) =>
                              changeSection({
                                buttons: section.buttons.map(
                                  (item, position) =>
                                    position === index
                                      ? { ...item, type, target: "" }
                                      : item,
                                ),
                              })
                            }
                          />
                          {button.type === "collection" && (
                            <SelectMenu
                              ariaLabel={`Button ${index + 1} collection`}
                              value={button.target}
                              options={[
                                {
                                  value: "",
                                  label: "Choose a visible collection",
                                },
                                ...content.collections
                                  .filter((item) => item.visible)
                                  .map((item) => ({
                                    value: item.id,
                                    label: item.title,
                                  })),
                              ]}
                              onChange={(target) =>
                                changeSection({
                                  buttons: section.buttons.map(
                                    (item, position) =>
                                      position === index
                                        ? { ...item, target }
                                        : item,
                                  ),
                                })
                              }
                            />
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            className="justify-self-start"
                            onClick={() =>
                              changeSection({
                                buttons: section.buttons.filter(
                                  (_, position) => position !== index,
                                ),
                              })
                            }
                          >
                            <Trash2 size={16} />
                            Remove button
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        className="justify-self-start"
                        disabled={section.buttons.length >= 2}
                        onClick={() =>
                          changeSection({
                            buttons: [
                              ...section.buttons,
                              {
                                label: "Explore collections",
                                type: "collections",
                                target: "",
                              },
                            ],
                          })
                        }
                      >
                        <Plus size={16} />
                        Add button
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Contact buttons use the Store email, or phone if no
                        email is set. They stay hidden until contact details are
                        available.
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Empty optional sections stay hidden on the storefront.
                  </p>
                </>
              ) : null}
            </fieldset>
          </form>
        </div>
        {uploading && (
          <p role="status" className="text-sm text-muted-foreground">
            Uploading image…
          </p>
        )}
        {canEdit && (
          <div className="fixed bottom-6 right-6 z-30 flex items-center gap-3 rounded-xl border bg-background p-2 shadow-lg">
            {dirty && (
              <span className="px-2 text-xs text-muted-foreground">
                Unsaved changes
              </span>
            )}
            <Button
              type="submit"
              form={formId}
              disabled={busy || uploading || !dirty}
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        )}
      </div>
    </AdminUiScope>
  );
}
