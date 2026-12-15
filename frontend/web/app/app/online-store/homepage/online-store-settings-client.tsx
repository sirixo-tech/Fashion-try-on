"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  ImageIcon,
  LayoutGridIcon,
  PackageIcon,
  PaletteIcon,
  StoreIcon,
} from "lucide-react";
import {
  AdminUiScope,
  Button,
  buttonVariants,
  ErrorState,
  Input,
  Label,
  LoadingState,
  SelectMenu,
  Textarea,
  useToast,
} from "@selfx/ui";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
  type CurrentStoreAccess,
} from "@/lib/current-store";
import { useSession } from "@/lib/session";
import { listStoreProducts, type StoreProduct } from "@/lib/stores";
import {
  createStorefrontAssetUploadIntent,
  getStorefrontHomepageDraft,
  saveStorefrontHomepageDraft,
  type HomepageDraftInput,
  type StorefrontHeroSlide,
  type StorefrontHomepageDraft,
} from "@/lib/storefront-homepage";
import StoreGeneralSettingsPanel from "../general-settings-panel";

type EditorSection = "page" | "theme" | "hero" | "products" | "banner";

function fields(draft: StorefrontHomepageDraft): HomepageDraftInput {
  return {
    version: draft.version,
    heroSettings: draft.heroSettings,
    heroEyebrow: draft.heroEyebrow,
    heroTitle: draft.heroTitle,
    heroDescription: draft.heroDescription,
    heroImageUrl: draft.heroImageUrl,
    bannerTitle: draft.bannerTitle,
    bannerDescription: draft.bannerDescription,
    bannerImageUrl: draft.bannerImageUrl,
    bannerImageStorageKey: draft.bannerImageStorageKey,
    featuredProductIds: draft.featuredProductIds,
  };
}

export default function HomepageEditorPage() {
  const session = useSession();
  const { showToast } = useToast();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const [access, setAccess] = useState<CurrentStoreAccess | null>(null);
  const [saved, setSaved] = useState<StorefrontHomepageDraft | null>(null);
  const [draft, setDraft] = useState<StorefrontHomepageDraft | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [candidates, setCandidates] = useState<StoreProduct[]>([]);
  const [knownProducts, setKnownProducts] = useState<
    Record<string, StoreProduct>
  >({});
  const [productsError, setProductsError] = useState(false);
  const [productsRevision, setProductsRevision] = useState(0);
  const [selectedSection, setSelectedSection] = useState<EditorSection>("page");
  const settingsRef = useRef<HTMLFormElement>(null);
  const currentStoreIdRef = useRef<string | null>(null);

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
    setAccess(null);
    setCandidates([]);
    setKnownProducts({});
    setSaved(null);
    setDraft(null);
    setError("");
    setMessage("");
    setSelectedSection("page");
    void (async () => {
      const current = await getCurrentMerchantStoreAccess(token);
      if (!active) return;
      setAccess(current);
      if (
        !current.store ||
        !hasStoreResourcePermission(current.permissions, "stores.view")
      )
        return;
      const homepage = await getStorefrontHomepageDraft(
        token,
        current.store.id,
      );
      if (active) {
        setSaved(homepage);
        setDraft(homepage);
      }
    })().catch((caught: Error) => {
      if (active) setError(caught.message);
    });
    return () => {
      active = false;
    };
  }, [token, revision]);

  const storeId = access?.store?.id;
  currentStoreIdRef.current = storeId ?? null;
  useEffect(() => {
    if (!token || !storeId || !saved) return;
    let active = true;
    setProductsError(false);
    listStoreProducts(token, storeId, {
      pageSize: 50,
      search: appliedSearch,
      status: "ACTIVE",
    })
      .then((response) => {
        if (active) {
          const nativeProducts = response.data.filter(
            (product) => product.catalogSource === "SELFX",
          );
          setCandidates(nativeProducts);
          setKnownProducts((previous) => ({
            ...previous,
            ...Object.fromEntries(
              nativeProducts.map((product) => [product.id, product]),
            ),
          }));
        }
      })
      .catch(() => {
        if (active) setProductsError(true);
      });
    return () => {
      active = false;
    };
  }, [token, storeId, saved?.version, appliedSearch, productsRevision]);

  const canEdit = hasStoreResourcePermission(
    access?.permissions ?? null,
    "stores.update",
  );
  const changed =
    !!draft &&
    !!saved &&
    JSON.stringify(fields(draft)) !== JSON.stringify(fields(saved));

  function change<K extends keyof HomepageDraftInput>(
    key: K,
    value: HomepageDraftInput[K],
  ) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setMessage("");
  }

  function changeHero<K extends keyof StorefrontHomepageDraft["heroSettings"]>(
    key: K,
    value: StorefrontHomepageDraft["heroSettings"][K],
  ) {
    setDraft((current) =>
      current
        ? {
            ...current,
            heroSettings: { ...current.heroSettings, [key]: value },
          }
        : current,
    );
    setMessage("");
  }

  function changeThemeImage(index: number, url: string) {
    setDraft((current) => {
      if (!current) return current;
      if (current.themeId === "vastra") {
        const vastraImageUrls = [...(current.heroSettings.vastraImageUrls ?? Array(8).fill(""))];
        const vastraImageStorageKeys = [...(current.heroSettings.vastraImageStorageKeys ?? Array(8).fill(""))];
        vastraImageUrls[index] = url;
        vastraImageStorageKeys[index] = "";
        return { ...current, heroSettings: { ...current.heroSettings, vastraImageUrls, vastraImageStorageKeys } };
      }
      if (current.themeId === "vastraa") {
        const vastraaImageUrls = [...(current.heroSettings.vastraaImageUrls ?? Array(3).fill(""))];
        const vastraaImageStorageKeys = [...(current.heroSettings.vastraaImageStorageKeys ?? Array(3).fill(""))];
        vastraaImageUrls[index] = url;
        vastraaImageStorageKeys[index] = "";
        return { ...current, heroSettings: { ...current.heroSettings, vastraaImageUrls, vastraaImageStorageKeys } };
      }
      if (current.themeId === "atelier") {
        const atelierImageUrls = [...(current.heroSettings.atelierImageUrls ?? Array(4).fill(""))];
        const atelierImageStorageKeys = [...(current.heroSettings.atelierImageStorageKeys ?? Array(4).fill(""))];
        atelierImageUrls[index] = url;
        atelierImageStorageKeys[index] = "";
        return { ...current, heroSettings: { ...current.heroSettings, atelierImageUrls, atelierImageStorageKeys } };
      }
      const carouselImageUrls = [...current.heroSettings.carouselImageUrls];
      const carouselImageStorageKeys = [...current.heroSettings.carouselImageStorageKeys];
      carouselImageUrls[index] = url;
      carouselImageStorageKeys[index] = "";
      return { ...current, heroSettings: { ...current.heroSettings, carouselImageUrls, carouselImageStorageKeys } };
    });
    setMessage("");
  }

  function changeTealSlide(index: number, patch: Partial<StorefrontHeroSlide>) {
    setDraft((current) => {
      if (!current) return current;
      const tealSlides = [...(current.heroSettings.tealSlides ?? [])];
      if (!tealSlides[index]) return current;
      tealSlides[index] = { ...tealSlides[index], ...patch };
      return { ...current, heroSettings: { ...current.heroSettings, tealSlides } };
    });
    setMessage("");
  }

  function selectSection(section: EditorSection) {
    setSelectedSection(section);
    if (window.innerWidth < 1280) {
      settingsRef.current?.scrollIntoView?.({ block: "start" });
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || !draft || !storeId || !token || busy || uploadingSlot)
      return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await saveStorefrontHomepageDraft(
        token,
        storeId,
        fields(draft),
      );
      if (currentStoreIdRef.current !== storeId) return;
      const updatedDraft = {
        ...result,
        storeBrandingLogoUrl: draft.storeBrandingLogoUrl,
      };
      setSaved(updatedDraft);
      setDraft(updatedDraft);
      showToast({
        title: selectedSection === "theme" || draft.themeId !== saved?.themeId
          ? "Theme saved"
          : "Online Store settings saved",
        variant: "success",
      });
    } catch (caught) {
      if (currentStoreIdRef.current === storeId) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not save homepage draft.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(
    slot: "banner" | number | `vastra-${number}` | `vastraa-${number}` | `teal-${number}` | `teal-mobile-${number}` | `atelier-${number}`,
    file: File | undefined,
  ) {
    if (!file || !canEdit || !token || !storeId || uploadingSlot) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size < 1 || file.size > 12 * 1024 * 1024) {
      setError("Images must be 12 MB or smaller.");
      return;
    }
    setUploadingSlot(String(slot));
    setError("");
    setMessage("");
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
      if (currentStoreIdRef.current !== storeId) return;
      setDraft((current) => {
        if (!current || current.storeId !== storeId) return current;
        if (slot === "banner") {
          return {
            ...current,
            bannerImageUrl: intent.readUrl,
            bannerImageStorageKey: intent.storageKey,
          };
        }
        if (typeof slot === "string") {
          if (slot.startsWith("atelier-")) {
            const index = Number(slot.slice("atelier-".length));
            const atelierImageUrls = [...(current.heroSettings.atelierImageUrls ?? Array(4).fill(""))];
            const atelierImageStorageKeys = [...(current.heroSettings.atelierImageStorageKeys ?? Array(4).fill(""))];
            atelierImageUrls[index] = intent.readUrl;
            atelierImageStorageKeys[index] = intent.storageKey;
            return { ...current, heroSettings: { ...current.heroSettings, atelierImageUrls, atelierImageStorageKeys } };
          }
          if (slot.startsWith("vastraa-")) {
            const index = Number(slot.slice("vastraa-".length));
            const vastraaImageUrls = [...(current.heroSettings.vastraaImageUrls ?? Array(3).fill(""))];
            const vastraaImageStorageKeys = [...(current.heroSettings.vastraaImageStorageKeys ?? Array(3).fill(""))];
            vastraaImageUrls[index] = intent.readUrl;
            vastraaImageStorageKeys[index] = intent.storageKey;
            return { ...current, heroSettings: { ...current.heroSettings, vastraaImageUrls, vastraaImageStorageKeys } };
          }
          if (slot.startsWith("teal-mobile-")) {
            const index = Number(slot.slice("teal-mobile-".length));
            const tealSlides = [...(current.heroSettings.tealSlides ?? [])];
            if (!tealSlides[index]) return current;
            tealSlides[index] = { ...tealSlides[index], mobileImageUrl: intent.readUrl, mobileImageStorageKey: intent.storageKey };
            return { ...current, heroSettings: { ...current.heroSettings, tealSlides } };
          }
          if (slot.startsWith("teal-")) {
            const index = Number(slot.slice("teal-".length));
            const tealSlides = [...(current.heroSettings.tealSlides ?? [])];
            if (!tealSlides[index]) return current;
            tealSlides[index] = { ...tealSlides[index], imageUrl: intent.readUrl, imageStorageKey: intent.storageKey };
            return { ...current, heroSettings: { ...current.heroSettings, tealSlides } };
          }
          const index = Number(slot.slice("vastra-".length));
          const vastraImageUrls = [...(current.heroSettings.vastraImageUrls ?? Array(8).fill(""))];
          const vastraImageStorageKeys = [...(current.heroSettings.vastraImageStorageKeys ?? Array(8).fill(""))];
          vastraImageUrls[index] = intent.readUrl;
          vastraImageStorageKeys[index] = intent.storageKey;
          return {
            ...current,
            heroSettings: { ...current.heroSettings, vastraImageUrls, vastraImageStorageKeys },
          };
        }
        const carouselImageUrls = [...current.heroSettings.carouselImageUrls];
        const carouselImageStorageKeys = [
          ...current.heroSettings.carouselImageStorageKeys,
        ];
        carouselImageUrls[slot] = intent.readUrl;
        carouselImageStorageKeys[slot] = intent.storageKey;
        return {
          ...current,
          heroSettings: {
            ...current.heroSettings,
            carouselImageUrls,
            carouselImageStorageKeys,
          },
        };
      });
      setMessage("Image uploaded. Save draft to keep it.");
    } catch (caught) {
      if (currentStoreIdRef.current === storeId) {
        setError(
          caught instanceof Error ? caught.message : "Image upload failed.",
        );
      }
    } finally {
      setUploadingSlot(null);
    }
  }

  const selectedNames = new Map<string, string>([
    ...(saved?.featuredProducts ?? []).map(
      (product) => [product.id, product.name] as const,
    ),
    ...Object.values(knownProducts).map(
      (product) => [product.id, product.name] as const,
    ),
  ]);
  const viewStoreLink = (
    <a
      className={buttonVariants({ variant: "outline" })}
      href="/app/online-store/view"
      target="_blank"
      rel="noopener noreferrer"
    >
      View store
    </a>
  );
  const activePalette = draft?.themeId === "vastraa"
    ? {
        backgroundColor: draft.heroSettings.vastraaBackgroundColor ?? "#FAF7F0",
        accentColor: draft.heroSettings.vastraaAccentColor ?? "#641C2C",
        softColor: draft.heroSettings.vastraaSoftColor ?? "#E8DFD2",
      }
    : draft?.themeId === "vastra"
    ? {
        backgroundColor: draft.heroSettings.vastraBackgroundColor ?? "#FAF8F3",
        accentColor: draft.heroSettings.vastraAccentColor ?? "#641C2C",
        softColor: draft.heroSettings.vastraSoftColor ?? "#E8DFD2",
      }
    : draft?.themeId === "vastra-teal"
      ? {
          backgroundColor: draft.heroSettings.tealBackgroundColor ?? "#FAF7F0",
          accentColor: draft.heroSettings.tealAccentColor ?? "#0B4D4B",
          softColor: draft.heroSettings.tealSoftColor ?? "#E8DFD2",
        }
    : draft?.themeId === "atelier"
      ? {
          backgroundColor: draft.heroSettings.atelierBackgroundColor ?? "#FFFAF0",
          accentColor: draft.heroSettings.atelierAccentColor ?? "#252525",
          softColor: draft.heroSettings.atelierSoftColor ?? "#EFEADF",
        }
    : draft
      ? {
          backgroundColor: draft.heroSettings.juiceBackgroundColor ?? "#230D29",
          accentColor: draft.heroSettings.juiceAccentColor ?? "#F8F5E9",
          softColor: draft.heroSettings.juiceSoftColor ?? "#D2C9CE",
        }
      : null;
  const bannerImageIndex = draft?.themeId === "vastra" ? 7 : draft?.themeId === "atelier" ? 3 : null;
  const bannerUploadSlot = draft?.themeId === "vastra" ? "vastra-7" as const : draft?.themeId === "atelier" ? "atelier-3" as const : "banner" as const;
  const editableBannerUrl = draft?.themeId === "vastra" ? draft.heroSettings.vastraImageUrls?.[7] : draft?.themeId === "atelier" ? draft.heroSettings.atelierImageUrls?.[3] : draft?.bannerImageUrl;
  const editableBannerStorageKey = draft?.themeId === "vastra" ? draft.heroSettings.vastraImageStorageKeys?.[7] : draft?.themeId === "atelier" ? draft.heroSettings.atelierImageStorageKeys?.[3] : draft?.bannerImageStorageKey;

  return (
    <AdminUiScope>
      <div className="min-h-full bg-muted/40 text-foreground">
        {error && !draft ? (
          <ErrorState
            title="Homepage unavailable"
            description={error}
            action={{
              label: "Retry",
              onClick: () => setRevision((value) => value + 1),
            }}
          />
        ) : !access ? (
          <LoadingState label="Loading homepage draft" />
        ) : !access.store ||
          !hasStoreResourcePermission(access.permissions, "stores.view") ? (
          <ErrorState
            title="Store access required"
            description="Select a Store account with Online Store access."
          />
        ) : !draft ? (
          <LoadingState label="Loading homepage draft" />
        ) : draft ? (
          <main
            className="mx-auto grid w-full max-w-[1600px] items-start gap-5 p-4 pb-28 lg:p-8 lg:pb-28 xl:grid-cols-[17rem_minmax(0,1fr)]"
          >
            <nav
                aria-label="Online Store settings"
                className="rounded-xl border bg-card p-2 shadow-sm xl:sticky xl:top-6"
              >
                <div className="flex flex-col gap-1">
                  {(
                    [
                      ["page", "General settings", StoreIcon],
                      ["hero", "Hero header", ImageIcon],
                      ["theme", "Store theme", PaletteIcon],
                      ["products", "Homepage products", PackageIcon],
                      ["banner", "Editorial banner", LayoutGridIcon],
                    ] as const
                  ).map(([section, label, Icon]) => (
                    <Button
                      key={section}
                      type="button"
                      variant="ghost"
                      className={`relative min-h-11 w-full justify-start gap-3 rounded-lg px-3 text-sm ${selectedSection === section ? "bg-primary/10 font-semibold text-primary hover:bg-primary/15" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                      aria-pressed={selectedSection === section}
                      onClick={() => selectSection(section)}
                    >
                      {selectedSection === section && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary"
                        />
                      )}
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      {label}
                    </Button>
                  ))}
                </div>
            </nav>
            {token && storeId && (
              <StoreGeneralSettingsPanel
                key={storeId}
                storeId={storeId}
                accessToken={token}
                canEdit={canEdit}
                hidden={selectedSection !== "page"}
                viewStoreLink={viewStoreLink}
                onStoreNameSaved={(name) => {
                  setSaved((current) =>
                    current ? { ...current, storeName: name } : current,
                  );
                  setDraft((current) =>
                    current ? { ...current, storeName: name } : current,
                  );
                }}
              />
            )}
            <form
              id="storefront-editor-form"
              ref={settingsRef}
              onSubmit={(event) => void save(event)}
              hidden={selectedSection === "page"}
              className="min-w-0 space-y-6 rounded-xl border bg-card p-5 shadow-sm sm:p-7"
              aria-label="Storefront settings form"
            >
              <fieldset
                disabled={!canEdit || busy || Boolean(uploadingSlot)}
                className="space-y-6"
              >
                {selectedSection === "theme" && (
                  <section
                    className="space-y-5 rounded-xl border bg-muted/15 p-4 sm:p-5"
                    aria-labelledby="theme-heading"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 id="theme-heading" className="text-xl font-semibold">
                        Theme settings
                      </h2>
                      {viewStoreLink}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Choose the Store&apos;s homepage design. Content and products stay with the Store when you switch themes.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Store theme">
                      {([
                        { id: "frontkit", name: "Theme 1", description: "Monochrome editorial", image: "/storefront/juice/campaign-0.webp" },
                        { id: "vastra", name: "Theme 2", description: "Maroon heritage", image: "/storefront/vastra/hero-heritage.png" },
                        { id: "vastra-teal", name: "Theme 3", description: "Teal & gold heritage", image: "/storefront/vastra-teal/hero-teal.png" },
                        { id: "atelier", name: "Theme 4", description: "Minimal atelier", image: "/storefront/atelier/hero-studio.webp" },
                        { id: "vastraa", name: "Theme 5", description: "Ivory, burgundy & antique gold", image: "/storefront/vastraa/00.jpg" },
                      ] as const).map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          aria-pressed={draft.themeId === theme.id}
                          onClick={() => setDraft((current) => {
                            if (!current) return current;
                            const firstUse = theme.id === "vastra" && current.heroSettings.themeId !== "vastra";
                            const vastraaFirstUse = theme.id === "vastraa" && current.heroSettings.themeId !== "vastraa";
                            return {
                              ...current,
                              themeId: theme.id,
                              heroDescription: (firstUse || vastraaFirstUse) && current.heroDescription.startsWith("Discover what's new at ")
                                ? vastraaFirstUse ? "Discover timeless craftsmanship, exquisite fabrics and elegant styles for every occasion." : "Discover timeless textiles and considered styles for every occasion."
                                : current.heroDescription,
                              bannerTitle: (firstUse || vastraaFirstUse) && current.bannerTitle === "A fresh point of view" ? vastraaFirstUse ? "Every Thread Tells a Story." : "Tradition, reimagined." : current.bannerTitle,
                              bannerDescription: (firstUse || vastraaFirstUse) && current.bannerDescription === "Explore pieces for the moments that matter."
                                ? vastraaFirstUse ? "From handwoven fabrics to contemporary ethnic wear, discover pieces that bring Indian craftsmanship into today." : "Discover the textures, details and silhouettes that define this collection."
                                : current.bannerDescription,
                              heroSettings: {
                                ...current.heroSettings,
                                themeId: theme.id,
                                badgeText: (firstUse || vastraaFirstUse) && current.heroSettings.badgeText === "Curated for every day" ? vastraaFirstUse ? "The heritage collection" : "The textile edit" : current.heroSettings.badgeText,
                                headlineFirst: (firstUse || vastraaFirstUse) && current.heroSettings.headlineFirst === "The new edit" ? "Woven with heritage." : current.heroSettings.headlineFirst,
                                headlineSecond: (firstUse || vastraaFirstUse) && current.heroSettings.headlineSecond === "Made for your moments" ? "Designed for today." : current.heroSettings.headlineSecond,
                                ctaText: (firstUse || vastraaFirstUse) && current.heroSettings.ctaText === "Shop the collection" ? vastraaFirstUse ? "Explore collections" : "Explore the collection" : current.heroSettings.ctaText,
                              },
                            };
                          })}
                          className="overflow-hidden rounded-lg border bg-background text-left outline-offset-2 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30"
                        >
                          <span className="block aspect-[16/9] overflow-hidden bg-muted" aria-hidden="true">
                            <Image src={theme.image} alt="" width={480} height={270} className="h-full w-full object-contain" />
                          </span>
                          <span className="block p-3">
                            <span className="block text-sm font-semibold">{theme.name}</span>
                            <span className="block text-xs text-muted-foreground">{theme.description}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                    {draft.themeId === "frontkit" && <div className="space-y-2">
                      <Label htmlFor="storefront-font-pair">Typography</Label>
                      <SelectMenu
                        id="storefront-font-pair"
                        ariaLabel="Storefront typography"
                        value={draft.heroSettings.juiceFontPair ?? "INSTRUMENT_ROBOTO"}
                        options={[
                          { value: "INSTRUMENT_ROBOTO", label: "Editorial · Instrument Serif + Roboto Mono" },
                          { value: "INTER_MANROPE", label: "Editorial · Inter + Manrope" },
                          { value: "FIGTREE_MANROPE", label: "Contemporary · Figtree + Manrope" },
                          { value: "MANROPE_INTER", label: "Studio · Manrope + Inter" },
                        ]}
                        onChange={(value) =>
                          changeHero(
                            "juiceFontPair",
                            value as StorefrontHomepageDraft["heroSettings"]["juiceFontPair"],
                          )
                        }
                      />
                    </div>}
                    {draft.themeId === "atelier" && <div className="space-y-2">
                      <Label htmlFor="atelier-font-pair">Typography</Label>
                      <SelectMenu id="atelier-font-pair" ariaLabel="Atelier typography" value={draft.heroSettings.atelierFontPair ?? "LATO_COURIER"}
                        options={[{ value: "LATO_COURIER", label: "Studio · Lato + Courier Prime" }, { value: "MANROPE_INTER", label: "Modern · Manrope + Inter" }]}
                        onChange={(value) => changeHero("atelierFontPair", value as StorefrontHomepageDraft["heroSettings"]["atelierFontPair"])} />
                    </div>}
                    {draft.themeId === "vastra" && <p className="text-sm text-muted-foreground">Theme 2 uses an editorial serif for headings and Manrope for body text.</p>}
                    {draft.themeId === "vastra-teal" && <p className="text-sm text-muted-foreground">Theme 3 uses an editorial serif with Manrope body text. Hero slides are edited separately below.</p>}
                    {draft.themeId === "vastraa" && <p className="text-sm text-muted-foreground">Theme 5 uses Cormorant Garamond headings, Arimo body text and an ivory, burgundy and antique-gold palette.</p>}
                    <div className="space-y-2">
                      <Label>Color palette</Label>
                      <div className="flex flex-wrap gap-2">
                        {(draft.themeId === "vastraa" ? [
                          { name: "Ivory & burgundy", backgroundColor: "#FAF7F0", accentColor: "#641C2C", softColor: "#E8DFD2" },
                          { name: "Warm ivory & wine", backgroundColor: "#FBF6EC", accentColor: "#6F2333", softColor: "#E9DCC8" },
                          { name: "Cream & antique gold", backgroundColor: "#F7F1E6", accentColor: "#80552E", softColor: "#E8D9BE" },
                        ] : draft.themeId === "vastra" ? [
                          { name: "Heritage maroon", backgroundColor: "#FAF8F3", accentColor: "#641C2C", softColor: "#E8DFD2" },
                          { name: "Antique olive", backgroundColor: "#F8F7F1", accentColor: "#4B593E", softColor: "#E4E5D8" },
                          { name: "Saffron atelier", backgroundColor: "#FBF7F0", accentColor: "#874523", softColor: "#EDE0CF" },
                        ] : draft.themeId === "vastra-teal" ? [
                          { name: "Deep teal", backgroundColor: "#FAF7F0", accentColor: "#0B4D4B", softColor: "#E8DFD2" },
                          { name: "Forest gold", backgroundColor: "#F9F6EC", accentColor: "#31513F", softColor: "#E8DDC5" },
                          { name: "Midnight teal", backgroundColor: "#F9F6F0", accentColor: "#123E48", softColor: "#E4DDCF" },
                        ] : draft.themeId === "atelier" ? [
                          { name: "Natural studio", backgroundColor: "#FFFAF0", accentColor: "#252525", softColor: "#EFEADF" },
                          { name: "Olive atelier", backgroundColor: "#FAFAF2", accentColor: "#303E30", softColor: "#E5E8D9" },
                          { name: "Warm graphite", backgroundColor: "#FBF7F2", accentColor: "#37302B", softColor: "#ECE2D7" },
                        ] : [
                          { name: "Plum atelier", backgroundColor: "#230D29", accentColor: "#F8F5E9", softColor: "#D2C9CE" },
                          { name: "Forest studio", backgroundColor: "#14241F", accentColor: "#F7F5EB", softColor: "#CDD5C8" },
                          { name: "Charcoal ink", backgroundColor: "#1E2024", accentColor: "#F8F5E9", softColor: "#C8CDD2" },
                        ]).map((palette) => (
                          <Button
                            key={palette.name}
                            type="button"
                            variant="outline"
                            className="aria-pressed:border-primary aria-pressed:bg-primary/5"
                            aria-pressed={
                              activePalette?.backgroundColor.toUpperCase() === palette.backgroundColor &&
                              activePalette?.accentColor.toUpperCase() === palette.accentColor &&
                              activePalette?.softColor.toUpperCase() === palette.softColor
                            }
                            onClick={() =>
                              setDraft((current) =>
                                current
                                  ? { ...current, heroSettings: { ...current.heroSettings, ...(current.themeId === "vastraa" ? { vastraaBackgroundColor: palette.backgroundColor, vastraaAccentColor: palette.accentColor, vastraaSoftColor: palette.softColor } : current.themeId === "vastra" ? { vastraBackgroundColor: palette.backgroundColor, vastraAccentColor: palette.accentColor, vastraSoftColor: palette.softColor } : current.themeId === "vastra-teal" ? { tealBackgroundColor: palette.backgroundColor, tealAccentColor: palette.accentColor, tealSoftColor: palette.softColor } : current.themeId === "atelier" ? { atelierBackgroundColor: palette.backgroundColor, atelierAccentColor: palette.accentColor, atelierSoftColor: palette.softColor } : { juiceBackgroundColor: palette.backgroundColor, juiceAccentColor: palette.accentColor, juiceSoftColor: palette.softColor }) } }
                                  : current,
                              )
                            }
                          >
                            <span className="size-4 rounded-full border" style={{ backgroundColor: palette.accentColor }} aria-hidden="true" />
                            {palette.name}
                          </Button>
                        ))}
                      </div>
                    </div>
                    {(draft.themeId === "vastraa" ? [
                      ["vastraaBackgroundColor", "Background color"],
                      ["vastraaAccentColor", "Accent color"],
                      ["vastraaSoftColor", "Soft accent color"],
                    ] as const : draft.themeId === "vastra" ? [
                      ["vastraBackgroundColor", "Background color"],
                      ["vastraAccentColor", "Accent color"],
                      ["vastraSoftColor", "Soft accent color"],
                    ] as const : draft.themeId === "vastra-teal" ? [
                      ["tealBackgroundColor", "Background color"],
                      ["tealAccentColor", "Accent color"],
                      ["tealSoftColor", "Soft accent color"],
                    ] as const : draft.themeId === "atelier" ? [
                      ["atelierBackgroundColor", "Background color"],
                      ["atelierAccentColor", "Accent color"],
                      ["atelierSoftColor", "Soft accent color"],
                    ] as const : [
                      ["juiceBackgroundColor", "Background color"],
                      ["juiceAccentColor", "Accent color"],
                      ["juiceSoftColor", "Soft accent color"],
                    ] as const).map(([key, label], index) => (
                      <div key={key} className="space-y-2">
                        <Label htmlFor={`hero-${key}`}>{label}</Label>
                        <div className="flex items-center gap-3">
                          <Input
                            id={`hero-${key}`}
                            type="color"
                            className="h-11 w-16 cursor-pointer p-1"
                            value={draft.heroSettings[key] ?? [activePalette?.backgroundColor, activePalette?.accentColor, activePalette?.softColor][index]}
                            onChange={(event) =>
                              changeHero(key, event.target.value)
                            }
                          />
                          <span className="font-mono text-sm">
                            {draft.heroSettings[key] ?? [activePalette?.backgroundColor, activePalette?.accentColor, activePalette?.softColor][index]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </section>
                )}
                {selectedSection === "hero" && (
                  <section className="space-y-5 rounded-xl border bg-muted/15 p-4 sm:p-5" aria-labelledby="hero-heading">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 id="hero-heading" className="text-xl font-semibold">
                        Hero
                      </h2>
                      {viewStoreLink}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Edit the headline, button, and {draft.themeId === "vastra-teal" ? "hero slides" : "campaign images"}. Save the
                      draft to see changes in View store.
                    </p>
                    {draft.themeId === "vastra-teal" ? (
                      <div className="space-y-4">
                        {(draft.heroSettings.tealSlides ?? []).map((slide, index) => (
                          <div key={index} className="space-y-4 rounded-lg border p-4">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-semibold">Slide {index + 1}</h3>
                              {(draft.heroSettings.tealSlides?.length ?? 0) > 1 && <Button type="button" variant="ghost" onClick={() => changeHero("tealSlides", draft.heroSettings.tealSlides?.filter((_, itemIndex) => itemIndex !== index))}>Remove slide</Button>}
                            </div>
                            <div className="space-y-2"><Label htmlFor={`teal-eyebrow-${index}`}>Eyebrow</Label><Input id={`teal-eyebrow-${index}`} maxLength={60} value={slide.eyebrow} onChange={(event) => changeTealSlide(index, { eyebrow: event.target.value })} /></div>
                            <div className="space-y-2"><Label htmlFor={`teal-headline-${index}`}>Headline</Label><Input id={`teal-headline-${index}`} required maxLength={100} value={slide.headline} onChange={(event) => changeTealSlide(index, { headline: event.target.value })} /></div>
                            <div className="space-y-2"><Label htmlFor={`teal-description-${index}`}>Description</Label><Textarea id={`teal-description-${index}`} maxLength={240} value={slide.description} onChange={(event) => changeTealSlide(index, { description: event.target.value })} /></div>
                            <div className="space-y-2">
                              <Label htmlFor={`teal-image-${index}`}>Banner image</Label>
                              <Input id={`teal-image-${index}`} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadImage(`teal-${index}`, event.target.files?.[0])} />
                              {uploadingSlot === `teal-${index}` && <p role="status" className="text-sm">Uploading slide image…</p>}
                              <Input aria-label={`Slide ${index + 1} image URL`} type="url" pattern={slide.imageStorageKey ? undefined : "https://.*"} maxLength={2048} placeholder="Or use an HTTPS image URL" value={slide.imageUrl} onChange={(event) => changeTealSlide(index, { imageUrl: event.target.value, imageStorageKey: "" })} />
                              {slide.imageUrl && <Button type="button" variant="ghost" onClick={() => changeTealSlide(index, { imageUrl: "", imageStorageKey: "" })}>Use theme image</Button>}
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor={`teal-mobile-image-${index}`}>Mobile banner image (optional)</Label>
                              <Input id={`teal-mobile-image-${index}`} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadImage(`teal-mobile-${index}`, event.target.files?.[0])} />
                              {uploadingSlot === `teal-mobile-${index}` && <p role="status" className="text-sm">Uploading mobile image…</p>}
                              <Input aria-label={`Slide ${index + 1} mobile image URL`} type="url" pattern={slide.mobileImageStorageKey ? undefined : "https://.*"} maxLength={2048} placeholder="Or use an HTTPS mobile image URL" value={slide.mobileImageUrl} onChange={(event) => changeTealSlide(index, { mobileImageUrl: event.target.value, mobileImageStorageKey: "" })} />
                              {slide.mobileImageUrl && <Button type="button" variant="ghost" onClick={() => changeTealSlide(index, { mobileImageUrl: "", mobileImageStorageKey: "" })}>Use desktop image on mobile</Button>}
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                              <div className="space-y-2"><Label htmlFor={`teal-primary-${index}`}>Primary button</Label><Input id={`teal-primary-${index}`} required maxLength={40} value={slide.primaryLabel} onChange={(event) => changeTealSlide(index, { primaryLabel: event.target.value })} /></div>
                              <div className="space-y-2"><Label htmlFor={`teal-primary-target-${index}`}>Primary destination</Label><SelectMenu id={`teal-primary-target-${index}`} ariaLabel={`Slide ${index + 1} primary destination`} value={slide.primaryTarget} options={[{ value: "products", label: "Products" }, { value: "categories", label: "Categories" }, { value: "fabrics", label: "Fabrics" }, { value: "story", label: "Story" }]} onChange={(value) => changeTealSlide(index, { primaryTarget: value as StorefrontHeroSlide["primaryTarget"] })} /></div>
                              <div className="space-y-2"><Label htmlFor={`teal-secondary-${index}`}>Secondary button (optional)</Label><Input id={`teal-secondary-${index}`} maxLength={40} value={slide.secondaryLabel} onChange={(event) => changeTealSlide(index, { secondaryLabel: event.target.value })} /></div>
                              <div className="space-y-2"><Label htmlFor={`teal-secondary-target-${index}`}>Secondary destination</Label><SelectMenu id={`teal-secondary-target-${index}`} ariaLabel={`Slide ${index + 1} secondary destination`} value={slide.secondaryTarget} options={[{ value: "products", label: "Products" }, { value: "categories", label: "Categories" }, { value: "fabrics", label: "Fabrics" }, { value: "story", label: "Story" }]} onChange={(value) => changeTealSlide(index, { secondaryTarget: value as StorefrontHeroSlide["secondaryTarget"] })} /></div>
                            </div>
                          </div>
                        ))}
                        <p className="text-xs text-muted-foreground">Category and fabric buttons appear when matching Store products exist. Slides rotate automatically, with arrows, dots, and a pause control on the storefront.</p>
                        {(draft.heroSettings.tealSlides?.length ?? 0) < 5 && <Button type="button" variant="outline" onClick={() => changeHero("tealSlides", [...(draft.heroSettings.tealSlides ?? []), { eyebrow: "New collection", headline: "Discover the collection.", description: "Explore the latest pieces from this Store.", imageUrl: "", imageStorageKey: "", mobileImageUrl: "", mobileImageStorageKey: "", primaryLabel: "Explore products", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" }])}>Add slide</Button>}
                      </div>
                    ) : <>
                    {(
                      [
                        ["badgeText", "Badge text", 60],
                        ["headlineFirst", "Headline first line", 80],
                        ["headlineSecond", "Headline second line", 100],
                        ["ctaText", "Button text", 40],
                      ] as const
                    ).map(([key, label, maxLength]) => (
                      <div key={key} className="space-y-2">
                        <Label htmlFor={`hero-${key}`}>{label}</Label>
                        <Input
                          id={`hero-${key}`}
                          maxLength={maxLength}
                          required={key !== "badgeText"}
                          value={draft.heroSettings[key]}
                          onChange={(event) =>
                            changeHero(key, event.target.value)
                          }
                        />
                      </div>
                    ))}
                    {(draft.themeId === "vastra" || draft.themeId === "vastraa" || draft.themeId === "atelier") && (
                      <div className="space-y-2">
                        <Label htmlFor="vastra-hero-description">Hero description</Label>
                        <Textarea
                          id="vastra-hero-description"
                          maxLength={240}
                          value={draft.heroDescription}
                          onChange={(event) => change("heroDescription", event.target.value)}
                        />
                      </div>
                    )}
                    {(draft.themeId === "frontkit" || draft.themeId === "atelier") && (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="juice-craft-title">{draft.themeId === "atelier" ? "Studio collection heading" : "Craft story heading"}</Label>
                          <Input id="juice-craft-title" required maxLength={100} value={draft.heroTitle} onChange={(event) => change("heroTitle", event.target.value)} />
                        </div>
                        {draft.themeId === "frontkit" && <div className="space-y-2">
                          <Label htmlFor="juice-craft-description">Craft story description</Label>
                          <Textarea id="juice-craft-description" maxLength={240} value={draft.heroDescription} onChange={(event) => change("heroDescription", event.target.value)} />
                        </div>}
                      </div>
                    )}
                    <details className="rounded-lg border p-3">
                      <summary className="cursor-pointer text-sm font-medium">
                        {draft.themeId === "frontkit" ? "Theme images" : "Campaign images"}
                      </summary>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Upload a JPG, PNG or WebP image, or use an HTTPS URL.
                      </p>
                      <div className="mt-4 space-y-4">
                        {(draft.themeId === "vastraa" ? (draft.heroSettings.vastraaImageUrls ?? Array(3).fill("")) : draft.themeId === "vastra" ? (draft.heroSettings.vastraImageUrls ?? Array(8).fill("")).slice(0, 7) : draft.themeId === "atelier" ? (draft.heroSettings.atelierImageUrls ?? Array(4).fill("")).slice(0, 3) : draft.heroSettings.carouselImageUrls)
                          .map((url, index) => ({ url, index }))
                          .filter(({ index }) => draft.themeId !== "frontkit" || [0, 1, 2, 3, 5, 6, 7].includes(index))
                          .map(({ url, index }) => (
                            <div key={index} className="space-y-2">
                              <Label htmlFor={`carousel-image-${index}`}>
                                {draft.themeId === "vastraa" ? `Hero slide ${index + 1}` : draft.themeId === "vastra" ? ["Hero", "Saree category", "Ready to wear category", "Fabric category", "Lookbook", "Textile story", "Lookbook menswear"][index] : draft.themeId === "atelier" ? ["Hero studio", "Fabric study", "Studio portrait"][index] : ({ 0: "Hero portrait", 1: "Category image 1", 2: "Category image 2", 3: "Category image 3", 5: "Category image 4", 6: "Category image 5", 7: "Fabric image" } as Record<number, string>)[index]}
                              </Label>
                              <Input
                                aria-label={`Upload image ${index + 1}`}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) =>
                                  void uploadImage(
                                    draft.themeId === "vastraa" ? `vastraa-${index}` : draft.themeId === "vastra" ? `vastra-${index}` : draft.themeId === "atelier" ? `atelier-${index}` : index,
                                    event.target.files?.[0],
                                  )
                                }
                              />
                              {uploadingSlot === (draft.themeId === "vastraa" ? `vastraa-${index}` : draft.themeId === "vastra" ? `vastra-${index}` : draft.themeId === "atelier" ? `atelier-${index}` : String(index)) && (
                                <p role="status" className="text-sm">
                                  Uploading image {index + 1}…
                                </p>
                              )}
                              <Input
                                id={`carousel-image-${index}`}
                                type="url"
                                pattern={
                                  (draft.themeId === "vastraa" ? draft.heroSettings.vastraaImageStorageKeys?.[index] : draft.themeId === "vastra" ? draft.heroSettings.vastraImageStorageKeys?.[index] : draft.themeId === "atelier" ? draft.heroSettings.atelierImageStorageKeys?.[index] : draft.heroSettings.carouselImageStorageKeys[index])
                                    ? undefined
                                    : "https://.*"
                                }
                                maxLength={2048}
                                placeholder="Theme image"
                                value={url}
                                onChange={(event) => changeThemeImage(index, event.target.value)}
                              />
                              {url && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => changeThemeImage(index, "")}
                                >
                                  Use theme image
                                </Button>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    </details>
                    </>}
                  </section>
                )}
                {selectedSection === "banner" && (
                  <section
                    className="space-y-4 rounded-xl border bg-muted/15 p-4 sm:p-5"
                    aria-labelledby="banner-heading"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 id="banner-heading" className="text-xl font-semibold">
                          Editorial banner
                        </h2>
                        {viewStoreLink}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        An optional image and message below the featured
                        products.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="banner-title">Banner title</Label>
                      <Input
                        id="banner-title"
                        maxLength={100}
                        value={draft.bannerTitle}
                        onChange={(event) =>
                          change("bannerTitle", event.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="banner-description">Description</Label>
                      <Textarea
                        id="banner-description"
                        maxLength={240}
                        value={draft.bannerDescription}
                        onChange={(event) =>
                          change("bannerDescription", event.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="banner-image-upload">Banner image</Label>
                      <Input
                        id="banner-image-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) =>
                          void uploadImage(bannerUploadSlot, event.target.files?.[0])
                        }
                      />
                      {uploadingSlot === bannerUploadSlot && (
                        <p role="status" className="text-sm">
                          Uploading banner…
                        </p>
                      )}
                      <Label htmlFor="banner-image">Or use an image URL</Label>
                      <Input
                        id="banner-image"
                        type="url"
                        pattern={
                          editableBannerStorageKey ? undefined : "https://.*"
                        }
                        maxLength={2048}
                        placeholder="https://…"
                        value={editableBannerUrl ?? ""}
                        onChange={(event) =>
                          bannerImageIndex !== null
                            ? changeThemeImage(bannerImageIndex, event.target.value)
                            : setDraft((current) =>
                                current
                                  ? {
                                      ...current,
                                      bannerImageUrl: event.target.value || null,
                                      bannerImageStorageKey: null,
                                    }
                                  : current,
                              )
                        }
                      />
                      {editableBannerUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            bannerImageIndex !== null
                              ? changeThemeImage(bannerImageIndex, "")
                              : setDraft((current) =>
                                  current
                                    ? {
                                        ...current,
                                        bannerImageUrl: null,
                                        bannerImageStorageKey: null,
                                      }
                                    : current,
                                )
                          }
                        >
                          {bannerImageIndex !== null ? "Use theme image" : "Remove image"}
                        </Button>
                      )}
                    </div>
                  </section>
                )}
                {selectedSection === "products" && (
                  <section
                    className="space-y-4 border-t pt-6"
                    aria-labelledby="featured-heading"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2
                          id="featured-heading"
                          className="text-xl font-semibold"
                        >
                          Featured products
                        </h2>
                        {viewStoreLink}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Choose up to six active native products from this Store.
                        Product details update from the catalog.
                      </p>
                      <a
                        href="/app/online-store/products/garments"
                        className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline"
                      >
                        Manage Store catalog
                      </a>
                    </div>
                    {draft.featuredProductIds.length > 0 && (
                      <ul className="space-y-2">
                        {draft.featuredProductIds.map((id) => (
                          <li
                            key={id}
                            className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                          >
                            <span>
                              {selectedNames.get(id) ?? "Product unavailable"}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                change(
                                  "featuredProductIds",
                                  draft.featuredProductIds.filter(
                                    (value) => value !== id,
                                  ),
                                )
                              }
                            >
                              Remove
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-2">
                      <Input
                        aria-label="Search Store products"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search Store products"
                        maxLength={120}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setAppliedSearch(search.trim());
                          setProductsRevision((value) => value + 1);
                        }}
                      >
                        Search
                      </Button>
                    </div>
                    {productsError && (
                      <p role="alert" className="text-sm">
                        Could not load products. Select Search to retry.
                      </p>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {candidates
                        .filter(
                          (product) =>
                            !draft.featuredProductIds.includes(product.id),
                        )
                        .map((product) => (
                          <button
                            key={product.id}
                            type="button"
                            disabled={draft.featuredProductIds.length >= 6}
                            className="min-h-11 rounded-md border px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
                            onClick={() =>
                              change("featuredProductIds", [
                                ...draft.featuredProductIds,
                                product.id,
                              ])
                            }
                          >
                            Add {product.name}
                          </button>
                        ))}
                    </div>
                    {!productsError && candidates.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No active native products found.
                      </p>
                    )}
                  </section>
                )}
              </fieldset>
              {!canEdit && (
                <p className="text-sm text-muted-foreground">
                  You can view these settings and the Store, but Store settings
                  permission is required to edit them.
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="text-sm">
                  {message}
                </p>
              )}
            </form>
            {canEdit && selectedSection !== "page" && (
              <Button
                type="submit"
                form="storefront-editor-form"
                disabled={!changed || busy || Boolean(uploadingSlot)}
                className="fixed bottom-4 right-4 z-40 min-h-11 shadow-lg sm:bottom-6 sm:right-6"
              >
                {busy ? "Saving…" : "Save draft"}
              </Button>
            )}
          </main>
        ) : null}
      </div>
    </AdminUiScope>
  );
}
