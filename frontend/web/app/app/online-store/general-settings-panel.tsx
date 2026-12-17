"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, Field, FieldLabel, Input, SelectMenu } from "@selfx/ui";
import { platformCurrencyOptions } from "@/components/product-form-controls";
import {BrandingLogoEditor} from "@/components/branding-logo-editor";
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
import StoreKioskModulesPanel from "./store-kiosk-modules-panel";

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
  viewStoreLink,
}: {
  storeId: string;
  accessToken: string;
  canEdit: boolean;
  hidden: boolean;
  onStoreNameSaved: (name: string) => void;
  viewStoreLink: ReactNode;
}) {
  const { settings: personal } = useRegionalSettings();
  const [savedProfile, setSavedProfile] = useState<StoreProfile | null>(null);
  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [savedRegional, setSavedRegional] = useState<StorePreferences | null>(
    null,
  );
  const [regional, setRegional] = useState<StorePreferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [sample] = useState(() => new Date());
  const regionalUrl = `/api/v1/admin/stores/${storeId}/regional-settings`;

  useEffect(() => {
    let active = true;
    setProfile(null);
    setSavedProfile(null);
    setRegional(null);
    setSavedRegional(null);
    setError("");
    void (async () => {
      const [store, preferences] = await Promise.all([
        getStore(accessToken, storeId),
        canEdit
          ? selfxApi<StorePreferences>(regionalUrl, { accessToken })
          : Promise.resolve(null),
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
    })().catch((caught: Error) => {
      if (active) setError(caught.message);
    });
    return () => {
      active = false;
    };
  }, [storeId, accessToken, canEdit, retry, regionalUrl]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || !profile || !savedProfile || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    let profileSaved = false;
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
        profileSaved = true;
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
        clearApiReadCache();
        window.dispatchEvent(new Event("selfx:store-regional-saved"));
      }
      setMessage("General settings saved.");
    } catch (caught) {
      const reason =
        caught instanceof Error ? caught.message : "Could not save settings.";
      setError(
        profileSaved
          ? `Store details saved, but regional settings could not be saved. ${reason}`
          : reason,
      );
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
    JSON.stringify(regional) !== JSON.stringify(savedRegional);

  return (
    <section
      hidden={hidden}
      className="min-w-0 space-y-5 rounded-xl border bg-card p-5 shadow-sm sm:p-7"
      aria-labelledby="general-settings-heading"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="general-settings-heading" className="text-xl font-semibold">
            General settings
          </h2>
          {viewStoreLink}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Shared Store details used by the dashboard and online store.
        </p>
      </div>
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
      <BrandingLogoEditor accessToken={accessToken} storeId={storeId} canEdit={canEdit} />
      {profile && (
        <form onSubmit={(event) => void save(event)} className="space-y-6">
          <fieldset disabled={!canEdit || busy} className="space-y-5">
            <h3 className="border-t pt-5 text-lg font-semibold">
              Store details
            </h3>
            <div className="grid gap-5 rounded-xl border bg-muted/15 p-4 sm:grid-cols-2 sm:p-5">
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
            {regional && (
              <>
                <h3 className="border-t pt-5 text-lg font-semibold">
                  Regional
                </h3>
                <div className="grid gap-5 rounded-xl border bg-muted/15 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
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
              </>
            )}
          </fieldset>
          {canEdit && (
            <Button
              type="submit"
              disabled={busy || !changed || Boolean(regional && !preview)}
              className="fixed bottom-4 right-4 z-40 min-h-11 shadow-lg sm:bottom-6 sm:right-6"
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
          )}
          {message && <p role="status">{message}</p>}
        </form>
      )}
      <StoreKioskModulesPanel storeId={storeId} accessToken={accessToken} canEdit={canEdit} />
    </section>
  );
}
