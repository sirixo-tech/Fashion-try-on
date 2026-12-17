"use client";

import { useEffect, useState } from "react";
import { Button, Checkbox } from "@selfx/ui";
import { selfxApi } from "@/lib/api";

type KioskModule = "GARMENTS" | "JEWELLERY" | "FUNNY_IMAGES" | "LIVE_TRY_ON";
type ModuleSettings = {
  selectedModules: KioskModule[];
  eligibleModules: KioskModule[];
  maximumSelectable: number;
};

const modules: { key: KioskModule; label: string; description: string }[] = [
  { key: "GARMENTS", label: "Garments", description: "Clothing Try-On" },
  { key: "JEWELLERY", label: "Jewellery", description: "Jewellery Try-On" },
  { key: "FUNNY_IMAGES", label: "Funny Images", description: "Playful photo transformations" },
  { key: "LIVE_TRY_ON", label: "Live Try-On", description: "Coming soon" },
];

export default function StoreKioskModulesPanel({ storeId, accessToken, canEdit }: {
  storeId: string;
  accessToken: string;
  canEdit: boolean;
}) {
  const [settings, setSettings] = useState<ModuleSettings | null>(null);
  const [selected, setSelected] = useState<KioskModule[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const url = `/api/v1/admin/stores/${storeId}/kiosk-modules`;

  useEffect(() => {
    let active = true;
    setSettings(null);
    setError("");
    void selfxApi<ModuleSettings>(url, { accessToken })
      .then((result) => {
        if (!active) return;
        setSettings(result);
        setSelected(result.selectedModules);
      })
      .catch((caught: Error) => {
        if (active) setError(caught.message);
      });
    return () => { active = false; };
  }, [url, accessToken, retry]);

  async function save() {
    if (!canEdit || !settings || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await selfxApi<ModuleSettings>(url, {
        method: "PUT",
        accessToken,
        body: JSON.stringify({ selectedModules: selected }),
      });
      setSettings(result);
      setSelected(result.selectedModules);
      setMessage("Module selection saved. Kiosk behavior will be updated in a later phase.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save module selection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 border-t pt-5" aria-labelledby="kiosk-modules-heading">
      <div>
        <h3 id="kiosk-modules-heading" className="text-lg font-semibold">Kiosk modules</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose exactly two modules included in this Store&apos;s plan.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!settings && !error && <p role="status">Loading modules…</p>}
      {!settings && error && <Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>Retry</Button>}
      {settings && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {modules.map((module) => {
              const checked = selected.includes(module.key);
              const eligible = settings.eligibleModules.includes(module.key);
              const unavailable = !eligible || !canEdit || busy || (!checked && selected.length >= settings.maximumSelectable);
              return (
                <div key={module.key} className="flex items-start gap-3 rounded-xl border bg-muted/15 p-4">
                  <Checkbox
                    id={`kiosk-module-${module.key}`}
                    checked={checked}
                    disabled={unavailable}
                    onCheckedChange={() => {
                      setSelected(checked ? selected.filter((item) => item !== module.key) : [...selected, module.key]);
                      setMessage("");
                    }}
                  />
                  <div className="min-w-0">
                    <label htmlFor={`kiosk-module-${module.key}`} className="font-medium">{module.label}</label>
                    <p className="text-sm text-muted-foreground">{eligible ? module.description : module.key === "LIVE_TRY_ON" ? "Coming soon" : "Not included in this Store's plan"}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">{selected.length} of {settings.maximumSelectable} selected</p>
          {canEdit && (
            <Button type="button" onClick={() => void save()} disabled={busy || selected.length !== 2 || JSON.stringify(selected) === JSON.stringify(settings.selectedModules)}>
              {busy ? "Saving…" : "Save modules"}
            </Button>
          )}
          {message && <p role="status" className="text-sm">{message}</p>}
        </>
      )}
    </div>
  );
}
