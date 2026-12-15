"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  AdminUiScope,
  Button,
  buttonVariants,
  ErrorState,
  Input,
  Label,
  Textarea,
  useToast,
} from "@selfx/ui";
import { WorkspaceLoading } from "./workspace-loading";
import { useSession } from "@/lib/session";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
} from "@/lib/current-store";
import { getStore, type AdminStoreDetail } from "@/lib/stores";
import { sampleContact } from "@/lib/storefront-page-samples";
import {
  contactPageHref,
  defaultStorefrontContactPage,
  getStorefrontContent,
  saveStorefrontContent,
  type StorefrontContactPage,
  type StorefrontContent,
} from "@/lib/storefront-content";

export function StorefrontContactEditor() {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const { showToast } = useToast();
  const formId = useId();
  const generation = useRef(0);
  const [revision, setRevision] = useState(0);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [store, setStore] = useState<AdminStoreDetail | null>(null);
  const [content, setContent] = useState<StorefrontContent | null>(null);
  const [page, setPage] = useState<StorefrontContactPage | null>(null);
  const [savedPage, setSavedPage] = useState<StorefrontContactPage | null>(
    null,
  );
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => {
      generation.current++;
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
    setStoreId(null);
    setStore(null);
    setContent(null);
    setPage(null);
    setSavedPage(null);
    setCanEdit(false);
    setError("");
    setBusy(false);
    if (token)
      void (async () => {
        const access = await getCurrentMerchantStoreAccess(token);
        if (
          !access.store ||
          !hasStoreResourcePermission(access.permissions, "stores.view")
        )
          throw new Error("Store access required.");
        const [nextContent, nextStore] = await Promise.all([
          getStorefrontContent(token, access.store.id),
          getStore(token, access.store.id),
        ]);
        if (generation.current !== epoch) return;
        const nextPage =
          nextContent.contactPage ?? defaultStorefrontContactPage();
        setStoreId(access.store.id);
        setStore(nextStore);
        setContent(nextContent);
        setPage(nextPage);
        setSavedPage(nextPage);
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

  function change(patch: Partial<StorefrontContactPage>) {
    setPage((current) => (current ? { ...current, ...patch } : current));
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!token || !storeId || !content || !page || !canEdit) return;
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
        ...(content.aboutPage ? { aboutPage: content.aboutPage } : {}),
        contactPage: page,
      });
      if (generation.current !== epoch) return;
      const nextPage = next.contactPage ?? page;
      setContent(next);
      setPage(nextPage);
      setSavedPage(nextPage);
      showToast({ title: "Contact us saved", variant: "success" });
    } catch (caught) {
      if (generation.current === epoch)
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to save Contact Us.",
        );
    } finally {
      if (generation.current === epoch) setBusy(false);
    }
  }

  if (!page || !content || !store || !savedPage)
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
          <WorkspaceLoading description="Opening Contact Us…" />
        )}
      </AdminUiScope>
    );

  const address = [
    store.address,
    store.city,
    store.stateRegion,
    store.postalCode,
    store.country,
  ]
    .filter(Boolean)
    .join(", ");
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
              href={contactPageHref(savedPage)}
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
        <form
          id={formId}
          onSubmit={(event) => void save(event)}
          className="mx-auto grid w-full max-w-4xl gap-7 rounded-xl border bg-card p-5 md:p-8"
        >
          <fieldset disabled={!canEdit || busy} className="grid gap-5">
            <div className="grid gap-2 border-b pb-6">
              <h2 className="text-lg font-semibold">Page content</h2>
              <p className="text-sm text-muted-foreground">
                Starter copy and contact facts are samples. Replace them before
                sharing this page.
              </p>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={page.visible}
                  onChange={(event) =>
                    change({ visible: event.target.checked })
                  }
                />
                Show Contact us on the storefront
              </label>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="contact-page-title">Page title</Label>
              <Input
                id="contact-page-title"
                required
                maxLength={100}
                value={page.title}
                onChange={(event) => change({ title: event.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="contact-page-slug">URL name</Label>
              <Input
                id="contact-page-slug"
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
                Use lowercase words separated by hyphens. Menu links follow this
                value.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="contact-page-intro">Short introduction</Label>
              <Textarea
                id="contact-page-intro"
                rows={3}
                maxLength={600}
                value={page.introduction}
                onChange={(event) =>
                  change({ introduction: event.target.value })
                }
              />
            </div>
            <div className="grid gap-3 border-t pt-6">
              <h2 className="text-lg font-semibold">Store contact details</h2>
              <p className="text-sm text-muted-foreground">
                These details come from General settings and stay shared with
                the dashboard. Missing details show clearly marked samples until
                you add real ones.
              </p>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium">Email</dt>
                  <dd className="mt-1 text-muted-foreground">
                    {store.contactEmail || `${sampleContact.email} · Sample`}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium">Phone</dt>
                  <dd className="mt-1 text-muted-foreground">
                    {store.contactPhone || `${sampleContact.phone} · Sample`}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium">Address</dt>
                  <dd className="mt-1 text-muted-foreground">
                    {address || `${sampleContact.address} · Sample`}
                  </dd>
                </div>
              </dl>
              <a
                href="/app/online-store/settings"
                className="w-fit text-sm text-primary underline underline-offset-4"
              >
                Edit General settings
              </a>
            </div>
            <div className="grid gap-5 border-t pt-6">
              <h2 className="text-lg font-semibold">Visit & support</h2>
              <div className="grid gap-2">
                <Label htmlFor="contact-hours">Opening hours</Label>
                <Textarea
                  id="contact-hours"
                  rows={3}
                  maxLength={500}
                  value={page.openingHours}
                  onChange={(event) =>
                    change({ openingHours: event.target.value })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Optional. Leave blank if hours do not apply.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contact-directions">Directions URL</Label>
                <Input
                  id="contact-directions"
                  type="url"
                  maxLength={2048}
                  placeholder="https://maps.google.com/…"
                  value={page.directionsUrl}
                  onChange={(event) =>
                    change({ directionsUrl: event.target.value })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  A sample URL is shown by default and does not open on the
                  storefront. Replace it with your HTTPS map link.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contact-whatsapp">WhatsApp number</Label>
                <Input
                  id="contact-whatsapp"
                  type="tel"
                  pattern="\+?[1-9][0-9]{6,14}"
                  maxLength={16}
                  placeholder="+919876543210"
                  value={page.whatsappNumber}
                  onChange={(event) =>
                    change({ whatsappNumber: event.target.value })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  The sample number stays disabled on the storefront. Replace it
                  with your number for direct chat; API messaging can be
                  connected later.
                </p>
              </div>
            </div>
            <div className="grid gap-5 border-t pt-6">
              <h2 className="text-lg font-semibold">Search & sharing</h2>
              <div className="grid gap-2">
                <Label htmlFor="contact-seo-title">SEO title</Label>
                <Input
                  id="contact-seo-title"
                  maxLength={80}
                  value={page.seoTitle}
                  onChange={(event) => change({ seoTitle: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contact-seo-description">SEO description</Label>
                <Textarea
                  id="contact-seo-description"
                  rows={3}
                  maxLength={200}
                  value={page.seoDescription}
                  onChange={(event) =>
                    change({ seoDescription: event.target.value })
                  }
                />
              </div>
            </div>
          </fieldset>
        </form>
        {canEdit && (
          <Button
            type="submit"
            form={formId}
            disabled={busy}
            className="fixed bottom-7 right-7 z-30 shadow-lg"
          >
            {busy ? "Saving…" : "Save changes"}
          </Button>
        )}
      </div>
    </AdminUiScope>
  );
}
