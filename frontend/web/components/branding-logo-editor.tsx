"use client";
import { useEffect, useState, useRef } from "react";
import { ImageIcon } from "lucide-react";
import { Button, Input, Label } from "@selfx/ui";
import { selfxApi } from "@/lib/api";
import type { Branding } from "./runtime-branding";
export function BrandingLogoEditor({
  accessToken,
  storeId,
  canEdit = true,
}: {
  accessToken: string;
  storeId?: string;
  canEdit?: boolean;
}) {
  const [data, setData] = useState<Branding | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [selectedPreview, setSelectedPreview] = useState<string | null>(null),
    [selectedName, setSelectedName] = useState("");
  const input = useRef<HTMLInputElement>(null),
    scope = useRef(0);
  const url = `/api/v1/admin/branding${storeId ? "?storeId=" + encodeURIComponent(storeId) : ""}`;
  useEffect(() => {
    if (!selectedPreview) return;
    return () => URL.revokeObjectURL(selectedPreview);
  }, [selectedPreview]);
  useEffect(() => {
    const token = ++scope.current;
    setData(null);
    setError("");
    setNotice("");
    setBusy(false);
    setSelectedPreview(null);
    setSelectedName("");
    void selfxApi<Branding>(url, { accessToken, cache: "no-store" })
      .then((result) => {
        if (scope.current === token) setData(result);
      })
      .catch((e) => {
        if (scope.current === token)
          setError(
            e instanceof Error ? e.message : "Logo could not be loaded.",
          );
      });
    return () => {
      ++scope.current;
    };
  }, [url, accessToken]);
  async function save(file?: File) {
    if (busy || !canEdit) return;
    if (
      file &&
      (!["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 2 * 1024 * 1024)
    ) {
      setError("Choose a PNG, JPEG or WebP logo up to 2 MB.");
      return;
    }
    if (file) {
      setSelectedPreview(URL.createObjectURL(file));
      setSelectedName(file.name);
    }
    const token = scope.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = file ? new FormData() : undefined;
      body?.append("logo", file!);
      const result = await selfxApi<Branding>(url, {
        accessToken,
        method: file ? "POST" : "DELETE",
        body,
      });
      if (scope.current !== token) return;
      setData(result);
      setSelectedPreview(null);
      setSelectedName("");
      setNotice(file ? "Logo saved." : "Using the default logo.");
      window.dispatchEvent(new Event("selfx:branding-changed"));
    } catch (e) {
      if (scope.current === token)
        setError(e instanceof Error ? e.message : "Logo could not be saved.");
    } finally {
      if (scope.current === token) {
        setBusy(false);
        if (input.current) input.current.value = "";
      }
    }
  }
  return (
    <section
      className="grid gap-3 rounded-xl border bg-card p-4"
      aria-label={storeId ? "Store logo" : "Default platform logo"}
    >
      <h3 className="font-semibold">
        {storeId ? "Store logo" : "Default platform logo"}
      </h3>
      <p className="text-sm text-muted-foreground">
        {storeId
          ? "Used across this Store’s dashboard, mobile Store page and online store. Without a custom logo, the platform default is used."
          : "Used across SelfX unless a Store has its own logo."}
      </p>
      <div className="flex flex-col gap-4 rounded-xl border border-dashed bg-muted/10 p-4 sm:flex-row sm:items-center">
        <div className="flex h-24 w-44 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background p-3">
          {selectedPreview || data?.logoUrl ? (
            <img
              src={selectedPreview ?? data?.logoUrl ?? ""}
              alt={selectedName ? `Preview of ${selectedName}` : "Current logo preview"}
              className="h-full w-full object-contain"
            />
          ) : (
            <ImageIcon
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
          )}
        </div>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor={`branding-logo-${storeId ?? "platform"}`}>
            Upload logo
          </Label>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={!canEdit || busy || !data}
              onClick={() => input.current?.click()}
            >
              Choose file
            </Button>
            <span className="max-w-full truncate text-sm text-muted-foreground">
              {selectedName ||
                (data?.customLogo
                  ? "Current logo"
                  : storeId
                    ? "Using platform default"
                    : "Default SelfX logo")}
            </span>
          </div>
          <Input
            ref={input}
            id={`branding-logo-${storeId ?? "platform"}`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={!canEdit || busy || !data}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void save(file);
            }}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        PNG, JPEG or WebP, up to 2 MB.
      </p>
      {data?.customLogo && (
        <Button
          type="button"
          variant="outline"
          disabled={!canEdit || busy}
          onClick={() => void save()}
        >
          Remove logo
        </Button>
      )}
      {busy && <p role="status">Saving logo…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
