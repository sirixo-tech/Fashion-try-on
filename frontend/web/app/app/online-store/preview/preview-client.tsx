"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AdminUiScope, ErrorState } from "@selfx/ui";
import { JuiceHomepage } from "@/components/juice-homepage";
import { AtelierHomepage } from "@/components/atelier-homepage";
import { VastraHomepage } from "@/components/vastra-homepage";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { getStorefrontContent, type StorefrontContent } from "@/lib/storefront-content";
import type { StorefrontBrowse } from "@/components/storefront-shared";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import { getStore, type AdminStoreDetail } from "@/lib/stores";
import {
  getStorefrontHomepageDraft,
  type StorefrontHomepageDraft,
} from "@/lib/storefront-homepage";

export function HomepagePreviewClient() {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const [draft, setDraft] = useState<StorefrontHomepageDraft | null>(null);
  const [store, setStore] = useState<AdminStoreDetail | null>(null);
  const [content, setContent] = useState<StorefrontContent | null>(null);
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    const events = [
      "selfx:impersonation-changed",
      "selfx:store-changed",
      "selfx:permissions-changed",
    ];
    events.forEach((event) => window.addEventListener(event, refresh));
    return () =>
      events.forEach((event) => window.removeEventListener(event, refresh));
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setDraft(null);
    setStore(null);
    setContent(null);
    setError("");
    void (async () => {
      const access = await getCurrentMerchantStoreAccess(token);
      if (
        !access.store ||
        !hasStoreResourcePermission(access.permissions, "stores.view")
      ) {
        throw new Error("Store access required.");
      }
      const [next, details, shared] = await Promise.all([
        getStorefrontHomepageDraft(token, access.store.id),
        getStore(token, access.store.id).catch(() => null),
        getStorefrontContent(token, access.store.id),
      ]);
      if (active) {
        setStore(details);
        setContent(shared);
        setDraft(next);
      }
    })().catch((caught: Error) => {
      if (active) setError(caught.message);
    });
    return () => {
      active = false;
    };
  }, [token, revision]);

  const collectionSlug = params.get("collection");
  const categorySlug = params.get("category");
  const productId = params.get("product");
  const pageSlug = params.get("page");
  const pageRequested = params.has("page");
  const about = content?.aboutPage?.visible && content.aboutPage.slug === pageSlug ? content.aboutPage : undefined;
  const contact = content?.contactPage?.visible && content.contactPage.slug === pageSlug ? content.contactPage : undefined;
  const collection = content?.collections.find((item) => item.slug === collectionSlug && item.visible);
  const categoryProduct = content?.products.find((item) => item.categorySlug === categorySlug);
  const product = content?.products.find((item) => item.id === productId);
  const unavailable = Boolean(draft && content && (collectionSlug && !collection || categorySlug && !categoryProduct || productId && !product || pageRequested && !about && !contact));
  const browse: StorefrontBrowse | undefined = collection && content ? {
    title: collection.title, description: collection.description, imageUrl: collection.imageUrl,
    products: collection.productIds.flatMap((id) => content.products.filter((item) => item.id === id)),
  } : categoryProduct && content ? {
    title: categoryProduct.categoryName ?? "Category",
    description: `Explore ${categoryProduct.categoryName?.toLocaleLowerCase() ?? "this category"} from the Store collection.`,
    imageUrl: categoryProduct.imageUrl ?? undefined,
    categorySlug: categorySlug ?? undefined,
    products: content.products.filter((item) => item.categorySlug === categorySlug),
  } : params.has("products") ? {
    title: "All products",
    description: "Explore the Store’s current collection.",
    allProducts: true,
    products: content?.products ?? [],
  } : params.has("collections") ? { title: "Collections", description: "Explore the Store’s curated collections.", products: [], collectionsOnly: true } : undefined;

  if (draft && content && !error && !unavailable)
    return (
      draft.themeId === "atelier" ? (
        <AtelierHomepage draft={draft} content={content} browse={browse} product={product} about={about} contact={contact} contactStore={store} contactEmail={store?.contactEmail} contactPhone={store?.contactPhone} />
      ) : draft.themeId === "vastra" || draft.themeId === "vastra-teal" || draft.themeId === "vastraa" ? (
        <VastraHomepage
          draft={draft}
          content={content}
          browse={browse}
          product={product}
          about={about}
          contact={contact}
          contactStore={store}
          variant={draft.themeId === "vastra-teal" ? "teal" : draft.themeId === "vastraa" ? "vastraa" : "heritage"}
          contactEmail={store?.contactEmail}
          contactPhone={store?.contactPhone}
        />
      ) : (
        <JuiceHomepage
          draft={draft}
          content={content}
          browse={browse}
          product={product}
          about={about}
          contact={contact}
          contactStore={store}
          contactEmail={store?.contactEmail}
          contactPhone={store?.contactPhone}
        />
      )
    );

  if (!error && !unavailable) return <WorkspaceLoading description="Opening your Store…" />;

  return (
    <AdminUiScope>
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <div className="w-full max-w-xl">
          <ErrorState
            title={unavailable ? pageRequested ? "Page unavailable" : "Collection or product unavailable" : "Store unavailable"}
            description={unavailable ? pageRequested ? "This page is hidden or no longer available." : "This collection or product is hidden, removed, or no longer available." : error}
            action={{
              label: unavailable ? "Store home" : "Retry",
              onClick: () => unavailable ? window.location.assign("/app/online-store/view") : setRevision((value) => value + 1),
            }}
          />
        </div>
      </div>
    </AdminUiScope>
  );
}
