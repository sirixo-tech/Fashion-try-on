"use client";
import { useEffect, useRef, useState } from "react";
import {
  AdminUiScope,
  Button,
  Input,
  Label,
  PageContainer,
  PageHeader,
  SelectMenu,
} from "@selfx/ui";
import { platformCurrencyOptions } from "@/components/product-form-controls";
import { selfxApi } from "@/lib/api";
import { clearApiReadCache } from "@/lib/api-read-cache";
import { getCurrentMerchantStoreAccess, hasStoreResourcePermission } from "@/lib/current-store";
import { BrandingLogoEditor } from "@/components/branding-logo-editor";
import {
  formatRegionalDate,
  storeDisplaySettings,
  useRegionalSettings,
  type RegionalSettings,
} from "@/lib/regional-settings";
import { useSession } from "@/lib/session";

type StorePreferences = RegionalSettings & {
  catalogCurrency: string | null;
  platformCurrency: string;
};
const zones =
  (
    Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
  ).supportedValuesOf?.("timeZone") ?? [];

export default function StoreSettingsPage() {
  const session = useSession();
  const { settings: personal } = useRegionalSettings();
  const token = useRef(session.accessToken);
  token.current = session.accessToken;
  const [brandingStore, setBrandingStore] = useState<{id:string;canEdit:boolean}|null>(null);
  const [url, setUrl] = useState("");
  const [saved, setSaved] = useState<StorePreferences | null>(null);
  const [draft, setDraft] = useState<StorePreferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [sample] = useState(() => new Date());
  const actor = session.user?.id;
  useEffect(() => {
    let active = true;
    setBrandingStore(null);
    const accessToken = token.current;
    if (!accessToken) return;
    setError("");
    void (async () => {
      const access = await getCurrentMerchantStoreAccess(accessToken);
      const store = access.store;
      if (!store) throw new Error("Store access required.");
      const endpoint = `/api/v1/admin/stores/${store.id}/regional-settings`;
      const prefs = await selfxApi<StorePreferences>(endpoint, { accessToken });
      if (active) {
        setBrandingStore({id:store.id,canEdit:hasStoreResourcePermission(access.permissions,"stores.update")});
        setUrl(endpoint);
        setSaved(prefs);
        setDraft(prefs);
      }
    })().catch((e: Error) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [actor, retry]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || !session.accessToken || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { timezone, catalogCurrency, dateFormat, timeFormat } = draft;
      const result = await selfxApi<StorePreferences>(url, {
        accessToken: session.accessToken,
        method: "PUT",
        body: JSON.stringify({
          timezone,
          catalogCurrency,
          dateFormat,
          timeFormat,
        }),
      });
      setSaved(result);
      setDraft(result);
      setMessage("Store settings saved.");
      clearApiReadCache();
      window.dispatchEvent(new Event("selfx:store-regional-saved"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }
  let preview = "";
  if (draft?.timezone) {
    try {
      preview = formatRegionalDate(
        sample,
        storeDisplaySettings(draft, personal),
      );
    } catch {
      /* Incomplete time zone while typing. */
    }
  }
  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader eyebrow="Store Settings" title="General Settings" />
        {brandingStore && session.accessToken && <BrandingLogoEditor accessToken={session.accessToken} storeId={brandingStore.id} canEdit={brandingStore.canEdit} />}
        {error && (
          <p role="alert">
            {error}{" "}
            {!draft && (
              <Button variant="outline" onClick={() => setRetry((i) => i + 1)}>
                Retry
              </Button>
            )}
          </p>
        )}
        {!draft && !error && <p role="status">Loading Store settings…</p>}
        {draft && (
          <form
            onSubmit={save}
            onChange={() => setMessage("")}
            className="space-y-5 border-t pt-5"
          >
            <h2 className="text-lg font-semibold">Regional</h2>
            <fieldset
              disabled={busy}
              className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
            >
              <div>
                <Label htmlFor="store-currency">Catalog currency</Label>
                <SelectMenu
                  id="store-currency"
                  ariaLabel="Catalog currency"
                  value={draft.catalogCurrency ?? "inherit"}
                  disabled={busy}
                  options={[
                    {
                      value: "inherit",
                      label: `Use platform default (${draft.platformCurrency})`,
                    },
                    ...platformCurrencyOptions,
                  ]}
                  onChange={(value) => {
                    setDraft({
                      ...draft,
                      catalogCurrency: value === "inherit" ? null : value,
                    });
                    setMessage("");
                  }}
                />
              </div>
              <div>
                <Label htmlFor="store-zone">Time zone</Label>
                <Input
                  id="store-zone"
                  required
                  maxLength={64}
                  list="store-timezones"
                  value={draft.timezone ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, timezone: e.target.value })
                  }
                />
                <datalist id="store-timezones">
                  {[...new Set(["UTC", "Asia/Kolkata", ...zones])].map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label htmlFor="store-date">Date format</Label>
                <SelectMenu
                  id="store-date"
                  ariaLabel="Date format"
                  disabled={busy}
                  value={draft.dateFormat}
                  options={[
                    { value: "AUTO", label: "Account preference" },
                    { value: "DMY", label: "DD/MM/YYYY" },
                    { value: "MDY", label: "MM/DD/YYYY" },
                    { value: "YMD", label: "YYYY-MM-DD" },
                  ]}
                  onChange={(value) => {
                    setDraft({
                      ...draft,
                      dateFormat: value as RegionalSettings["dateFormat"],
                    });
                    setMessage("");
                  }}
                />
              </div>
              <div>
                <Label htmlFor="store-time">Time format</Label>
                <SelectMenu
                  id="store-time"
                  ariaLabel="Time format"
                  disabled={busy}
                  value={draft.timeFormat}
                  options={[
                    { value: "AUTO", label: "Account preference" },
                    { value: "H12", label: "12-hour" },
                    { value: "H24", label: "24-hour" },
                  ]}
                  onChange={(value) => {
                    setDraft({
                      ...draft,
                      timeFormat: value as RegionalSettings["timeFormat"],
                    });
                    setMessage("");
                  }}
                />
              </div>
            </fieldset>
            <p className="text-sm text-muted-foreground">
              Date and time preview · {preview || "Choose a valid time zone."}
            </p>
            <p className="text-sm text-muted-foreground">
              Catalog currency applies when a product is first priced.
            </p>
            <Button
              type="submit"
              disabled={
                busy ||
                !preview ||
                JSON.stringify(draft) === JSON.stringify(saved)
              }
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
            {message && <p role="status">{message}</p>}
          </form>
        )}
      </PageContainer>
    </AdminUiScope>
  );
}
