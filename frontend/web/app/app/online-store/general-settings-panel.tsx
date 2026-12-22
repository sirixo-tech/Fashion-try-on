"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Globe2Icon, Layers3Icon, StoreIcon } from "lucide-react";
import { Button, Checkbox, Field, FieldLabel, Input, SelectMenu } from "@selfx/ui";
import { platformCurrencyOptions } from "@/components/product-form-controls";
import { BrandingLogoEditor, type BrandingLogoEditorHandle } from "@/components/branding-logo-editor";
import { selfxApi } from "@/lib/api";
import { clearApiReadCache } from "@/lib/api-read-cache";
import { timezoneOptions } from "@/lib/timezone-options";
import {
  formatRegionalDate,
  storeDisplaySettings,
  useRegionalSettings,
  type RegionalSettings,
} from "@/lib/regional-settings";
import { getStore, updateStore } from "@/lib/stores";

type KioskModule = "GARMENTS" | "JEWELLERY" | "FUNNY_IMAGES" | "LIVE_TRY_ON";
type ModuleSettings = { selectedModules: KioskModule[]; eligibleModules: KioskModule[]; maximumSelectable: number };
const modules: { key: KioskModule; label: string; description: string }[] = [
  { key: "GARMENTS", label: "Garments", description: "Clothing Try-On" },
  { key: "JEWELLERY", label: "Jewellery", description: "Jewellery Try-On" },
  { key: "FUNNY_IMAGES", label: "Funny Images", description: "Playful photo transformations" },
  { key: "LIVE_TRY_ON", label: "Live Try-On", description: "Live garment preview on Android kiosks" },
];

type StorePreferences = RegionalSettings & {
  catalogCurrency: string | null;
  platformCurrency: string;
};
type StoreProfile = {
  name: string;
  contactEmail: string;
  contactPhone: string;
};

export default function StoreGeneralSettingsPanel({
  storeId,
  accessToken,
  canEdit,
  hidden,
  onStoreNameSaved,
}: {
  storeId: string;
  accessToken: string;
  canEdit: boolean;
  hidden: boolean;
  onStoreNameSaved: (name: string) => void;
}) {
  const { settings: personal } = useRegionalSettings();
  const [savedProfile, setSavedProfile] = useState<StoreProfile | null>(null);
  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [savedRegional, setSavedRegional] = useState<StorePreferences | null>(
    null,
  );
  const [regional, setRegional] = useState<StorePreferences | null>(null);
  const [savedModules, setSavedModules] = useState<ModuleSettings | null>(null);
  const [selectedModules, setSelectedModules] = useState<KioskModule[]>([]);
  const [logoPending, setLogoPending] = useState(false);
  const [faviconPending, setFaviconPending] = useState(false);
  const logoRef = useRef<BrandingLogoEditorHandle>(null);
  const faviconRef = useRef<BrandingLogoEditorHandle>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [sample] = useState(() => new Date());
  const regionalUrl = `/api/v1/admin/stores/${storeId}/regional-settings`;
  const modulesUrl = `/api/v1/admin/stores/${storeId}/kiosk-modules`;

  useEffect(() => {
    let active = true;
    setProfile(null);
    setSavedProfile(null);
    setRegional(null);
    setSavedRegional(null);
    setSavedModules(null);
    setSelectedModules([]);
    setLogoPending(false);
    setFaviconPending(false);
    setError("");
    void (async () => {
      const [store, preferences, moduleSettings] = await Promise.all([
        getStore(accessToken, storeId),
        canEdit
          ? selfxApi<StorePreferences>(regionalUrl, { accessToken })
          : Promise.resolve(null),
        selfxApi<ModuleSettings>(modulesUrl, { accessToken }),
      ]);
      if (!active) return;
      const details = {
        name: store.name,
        contactEmail: store.contactEmail ?? "",
        contactPhone: store.contactPhone ?? "",
      };
      setProfile(details);
      setSavedProfile(details);
      setRegional(preferences);
      setSavedRegional(preferences);
      setSavedModules(moduleSettings);
      setSelectedModules(moduleSettings.selectedModules);
    })().catch((caught: Error) => {
      if (active) setError(caught.message);
    });
    return () => {
      active = false;
    };
  }, [storeId, accessToken, canEdit, retry, regionalUrl, modulesUrl]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || !profile || !savedProfile || !savedModules || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const completed: string[] = [];
    try {
      if (JSON.stringify(profile) !== JSON.stringify(savedProfile)) {
        const updated = await updateStore(accessToken, storeId, {
          name: profile.name,
          contactEmail: profile.contactEmail.trim() || null,
          contactPhone: profile.contactPhone.trim() || null,
        });
        const details = {
          name: updated.name,
          contactEmail: updated.contactEmail ?? "",
          contactPhone: updated.contactPhone ?? "",
        };
        setSavedProfile(details);
        setProfile(details);
        onStoreNameSaved(details.name);
        completed.push("Store details");
        clearApiReadCache();
        window.dispatchEvent(new Event("selfx:store-regional-saved"));
      }
      if (
        regional &&
        JSON.stringify(regional) !== JSON.stringify(savedRegional)
      ) {
        const { timezone, catalogCurrency, dateFormat, timeFormat } = regional;
        const updated = await selfxApi<StorePreferences>(regionalUrl, {
          accessToken,
          method: "PUT",
          body: JSON.stringify({
            timezone,
            catalogCurrency,
            dateFormat,
            timeFormat,
          }),
        });
        setSavedRegional(updated);
        setRegional(updated);
        completed.push("regional settings");
        clearApiReadCache();
        window.dispatchEvent(new Event("selfx:store-regional-saved"));
      }
      if (JSON.stringify(selectedModules) !== JSON.stringify(savedModules.selectedModules)) {
        const updated = await selfxApi<ModuleSettings>(modulesUrl, {
          accessToken,
          method: "PUT",
          body: JSON.stringify({ selectedModules }),
        });
        setSavedModules(updated);
        setSelectedModules(updated.selectedModules);
        completed.push("kiosk modules");
      }
      if (logoPending) {
        await logoRef.current?.savePending();
        completed.push("Store logo");
      }
      if (faviconPending) {
        await faviconRef.current?.savePending();
        completed.push("Store favicon");
      }
      setMessage("General settings saved.");
    } catch (caught) {
      const reason =
        caught instanceof Error ? caught.message : "Could not save settings.";
      setError(completed.length ? `${completed.join(", ")} saved, but other changes could not be saved. ${reason}` : reason);
    } finally {
      setBusy(false);
    }
  }

  let preview = "";
  if (regional?.timezone) {
    try {
      preview = formatRegionalDate(
        sample,
        storeDisplaySettings(regional, personal),
      );
    } catch {
      // The user may still be typing a time zone.
    }
  }
  const changed =
    JSON.stringify(profile) !== JSON.stringify(savedProfile) ||
    JSON.stringify(regional) !== JSON.stringify(savedRegional) ||
    JSON.stringify(selectedModules) !== JSON.stringify(savedModules?.selectedModules) ||
    logoPending || faviconPending;

  return (
    <section
      hidden={hidden}
      className="min-w-0 space-y-5"
      aria-labelledby="general-settings-heading"
    >
      <h2 id="general-settings-heading" className="sr-only">General settings</h2>
      {error && (
        <p role="alert">
          {error}{" "}
          {!profile && (
            <Button
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry
            </Button>
          )}
        </p>
      )}
      {!profile && !error && <p role="status">Loading Store settings…</p>}
      {profile && (
        <form onSubmit={(event) => void save(event)} className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm lg:col-span-2" aria-label="Store branding">
              <div><h3 className="text-lg font-semibold">Store branding</h3><p className="text-sm text-muted-foreground">Used across this Store, with platform branding as fallback.</p></div>
              <div className="grid gap-4 lg:grid-cols-2">
                <BrandingLogoEditor ref={logoRef} accessToken={accessToken} storeId={storeId} canEdit={canEdit} deferred onPendingChange={setLogoPending} />
                <BrandingLogoEditor ref={faviconRef} accessToken={accessToken} storeId={storeId} canEdit={canEdit} deferred kind="favicon" onPendingChange={setFaviconPending} />
              </div>
            </section>
            <fieldset disabled={!canEdit || busy} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
              <legend className="sr-only">Store details</legend>
              <h3 className="flex items-center gap-3 text-lg font-semibold"><StoreIcon aria-hidden="true" className="size-5" />Store details</h3>
              <div className="grid gap-4">
              <Field>
                <FieldLabel htmlFor="general-store-name">Store name</FieldLabel>
                <Input
                  id="general-store-name"
                  required
                  maxLength={200}
                  value={profile.name}
                  onChange={(event) => {
                    setProfile({ ...profile, name: event.target.value });
                    setMessage("");
                  }}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="general-contact-email">Contact email</FieldLabel>
                <Input
                  id="general-contact-email"
                  type="email"
                  maxLength={254}
                  value={profile.contactEmail}
                  onChange={(event) => {
                    setProfile({
                      ...profile,
                      contactEmail: event.target.value,
                    });
                    setMessage("");
                  }}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="general-contact-phone">Contact phone</FieldLabel>
                <Input
                  id="general-contact-phone"
                  type="tel"
                  maxLength={40}
                  value={profile.contactPhone}
                  onChange={(event) => {
                    setProfile({
                      ...profile,
                      contactPhone: event.target.value,
                    });
                    setMessage("");
                  }}
                />
              </Field>
              </div>
            </fieldset>
            {regional && (
              <fieldset disabled={!canEdit || busy} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
                <legend className="sr-only">Regional</legend>
                <h3 className="flex items-center gap-3 text-lg font-semibold"><Globe2Icon aria-hidden="true" className="size-5" />Regional</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="store-currency">Catalog currency</FieldLabel>
                    <SelectMenu
                      id="store-currency"
                      ariaLabel="Catalog currency"
                      value={regional.catalogCurrency ?? "inherit"}
                      options={[
                        {
                          value: "inherit",
                          label: `Use platform default (${regional.platformCurrency})`,
                        },
                        ...platformCurrencyOptions,
                      ]}
                      onChange={(value) => {
                        setRegional({
                          ...regional,
                          catalogCurrency: value === "inherit" ? null : value,
                        });
                        setMessage("");
                      }}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="store-zone">Time zone</FieldLabel>
                    <Input
                      id="store-zone"
                      required
                      maxLength={64}
                      list="store-timezones"
                      value={regional.timezone ?? ""}
                      onChange={(event) =>
                        setRegional({
                          ...regional,
                          timezone: event.target.value,
                        })
                      }
                    />
                    <datalist id="store-timezones">
                      {timezoneOptions.map(({ value, label }) => (
                        <option key={value} value={value} label={label} />
                      ))}
                    </datalist>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="store-date">Date format</FieldLabel>
                    <SelectMenu
                      id="store-date"
                      ariaLabel="Date format"
                      value={regional.dateFormat}
                      options={[
                        { value: "AUTO", label: "Account preference" },
                        { value: "DMY", label: "DD/MM/YYYY" },
                        { value: "MDY", label: "MM/DD/YYYY" },
                        { value: "YMD", label: "YYYY-MM-DD" },
                      ]}
                      onChange={(value) => {
                        setRegional({
                          ...regional,
                          dateFormat: value as RegionalSettings["dateFormat"],
                        });
                        setMessage("");
                      }}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="store-time">Time format</FieldLabel>
                    <SelectMenu
                      id="store-time"
                      ariaLabel="Time format"
                      value={regional.timeFormat}
                      options={[
                        { value: "AUTO", label: "Account preference" },
                        { value: "H12", label: "12-hour" },
                        { value: "H24", label: "24-hour" },
                      ]}
                      onChange={(value) => {
                        setRegional({
                          ...regional,
                          timeFormat: value as RegionalSettings["timeFormat"],
                        });
                        setMessage("");
                      }}
                    />
                  </Field>
                </div>
                <p className="text-sm text-muted-foreground">
                  Date and time preview ·{" "}
                  {preview || "Choose a valid time zone."}
                </p>
                <p className="text-sm text-muted-foreground">
                  Catalog currency applies when a product is first priced.
                </p>
              </fieldset>
            )}
            {savedModules && (
              <fieldset disabled={!canEdit || busy} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
                <legend className="sr-only">Kiosk modules</legend>
                <div>
                  <h3 className="flex items-center gap-3 text-lg font-semibold"><Layers3Icon aria-hidden="true" className="size-5" />Kiosk modules</h3>
                  <p className="mt-2 text-sm text-muted-foreground">Choose one or two modules included in this Store&apos;s plan.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {modules.map((module) => {
                    const checked = selectedModules.includes(module.key);
                    const eligible = savedModules.eligibleModules.includes(module.key);
                    return (
                      <div key={module.key} className={`flex min-h-20 items-start gap-3 rounded-xl border p-4 ${checked ? "border-primary bg-primary/5" : "bg-muted/10"}`}>
                        <Checkbox
                          id={`kiosk-module-${module.key}`}
                          checked={checked}
                          disabled={!eligible || (!checked && selectedModules.length >= savedModules.maximumSelectable)}
                          onCheckedChange={() => {
                            setSelectedModules(checked ? selectedModules.filter((item) => item !== module.key) : [...selectedModules, module.key]);
                            setMessage("");
                          }}
                        />
                        <div className="min-w-0">
                          <label htmlFor={`kiosk-module-${module.key}`} className="font-medium">{module.label}</label>
                          <p className="text-sm text-muted-foreground">{eligible ? module.description : "Not included in this Store's plan"}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="border-t pt-4 text-sm text-muted-foreground" aria-live="polite">{selectedModules.length} of {savedModules.maximumSelectable} selected</p>
              </fieldset>
            )}
          </div>
          {canEdit && (
            <Button
              type="submit"
              disabled={busy || !changed || Boolean(regional && !preview) || selectedModules.length < 1 || selectedModules.length > (savedModules?.maximumSelectable ?? 0)}
              className="ml-auto flex min-h-11"
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
          )}
          {message && <p role="status">{message}</p>}
        </form>
      )}
    </section>
  );
}
