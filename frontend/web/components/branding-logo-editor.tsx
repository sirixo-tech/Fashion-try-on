"use client";
import { forwardRef, useEffect, useImperativeHandle, useState, useRef } from "react";
import { ImageIcon } from "lucide-react";
import { Button, Input, Label } from "@selfx/ui";
import { selfxApi } from "@/lib/api";
import type { Branding } from "./runtime-branding";
export type BrandingLogoEditorHandle = { savePending: () => Promise<void> };

export const BrandingLogoEditor = forwardRef<BrandingLogoEditorHandle, {
  accessToken: string;
  storeId?: string;
  canEdit?: boolean;
  deferred?: boolean;
  kind?: "logo" | "favicon";
  onPendingChange?: (pending: boolean) => void;
}>(function BrandingLogoEditor({
  accessToken,
  storeId,
  canEdit = true,
  deferred = false,
  kind = "logo",
  onPendingChange,
}, ref) {
  const [data, setData] = useState<Branding | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [selectedPreview, setSelectedPreview] = useState<string | null>(null),
    [selectedName, setSelectedName] = useState(""),
    [pendingFile, setPendingFile] = useState<File | null>(null),
    [pendingRemoval, setPendingRemoval] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    scope = useRef(0);
  const readUrl = `/api/v1/admin/branding${storeId ? "?storeId=" + encodeURIComponent(storeId) : ""}`;
  const url = `/api/v1/admin/branding${kind === "favicon" ? "/favicon" : ""}${storeId ? "?storeId=" + encodeURIComponent(storeId) : ""}`;
  const isFavicon = kind === "favicon";
  const allowedTypes = isFavicon ? ["image/png", "image/x-icon", "image/vnd.microsoft.icon"] : ["image/png", "image/jpeg", "image/webp"];
  const maxBytes = isFavicon ? 1024 * 1024 : 2 * 1024 * 1024;
  const invalidMessage = isFavicon ? "Choose a PNG or ICO favicon up to 1 MB." : "Choose a PNG, JPEG or WebP logo up to 2 MB.";
  const validFile = (file: File) => (allowedTypes.includes(file.type) || (isFavicon && file.name.toLowerCase().endsWith(".ico") && !file.type)) && file.size <= maxBytes;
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
    setPendingFile(null);
    setPendingRemoval(false);
    onPendingChange?.(false);
    void selfxApi<Branding>(readUrl, { accessToken, cache: "no-store" })
      .then((result) => {
        if (scope.current === token) setData(result);
      })
      .catch((e) => {
        if (scope.current === token)
          setError(
            e instanceof Error ? e.message : `${isFavicon ? "Favicon" : "Logo"} could not be loaded.`,
          );
      });
    return () => {
      ++scope.current;
    };
  }, [readUrl, accessToken]);
  async function save(file?: File) {
    if (busy || !canEdit) return;
    if (
      file &&
      !validFile(file)
    ) {
      setError(invalidMessage);
      if (deferred) throw new Error(invalidMessage);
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
      body?.append(kind, file!);
      const result = await selfxApi<Branding>(url, {
        accessToken,
        method: file ? "POST" : "DELETE",
        body,
      });
      if (scope.current !== token) return;
      setData(result);
      setSelectedPreview(null);
      setSelectedName("");
      setPendingFile(null);
      setPendingRemoval(false);
      onPendingChange?.(false);
      setNotice(file ? `${isFavicon ? "Favicon" : "Logo"} saved.` : `Using the default ${kind}.`);
      window.dispatchEvent(new Event("selfx:branding-changed"));
    } catch (e) {
      if (scope.current === token)
        setError(e instanceof Error ? e.message : `${isFavicon ? "Favicon" : "Logo"} could not be saved.`);
      if (scope.current === token && !deferred) {
        setSelectedPreview(null);
        setSelectedName("");
      }
      if (deferred) throw e;
    } finally {
      if (scope.current === token) {
        setBusy(false);
        if (input.current) input.current.value = "";
      }
    }
  }
  useImperativeHandle(ref, () => ({
    savePending: async () => {
      if (pendingFile || pendingRemoval) await save(pendingFile ?? undefined);
    },
  }));
  return (
    <section
      className={`grid gap-3 rounded-xl border bg-card shadow-sm ${deferred ? "p-5 sm:p-6" : "p-4"}`}
      aria-label={storeId ? `Store ${kind}` : `Default platform ${kind}`}
    >
      <h3 className={`font-semibold ${deferred ? "flex items-center gap-3 text-lg" : ""}`}>
        {deferred && <ImageIcon aria-hidden="true" className="size-5" />}
        {storeId ? `Store ${kind}` : `Default platform ${kind}`}
      </h3>
      <p className="text-sm text-muted-foreground">
        {isFavicon ? storeId ? "Shown in browser tabs for this Store, with the platform favicon as fallback." : "Shown in SelfX browser tabs unless a Store has its own favicon." : storeId
          ? deferred
            ? "Used across dashboard, mobile and online store."
            : "Used across this Store’s dashboard, mobile Store page and online store. Without a custom logo, the platform default is used."
          : "Used across SelfX unless a Store has its own logo."}
      </p>
      <div className="flex flex-col gap-4 rounded-xl border border-dashed bg-muted/10 p-4 sm:flex-row sm:items-center">
        <div className={`flex h-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background p-3 ${isFavicon ? "w-24" : "w-44"}`}>
          {selectedPreview || (!pendingRemoval && (isFavicon ? data?.faviconUrl : data?.logoUrl)) ? (
            <img
            src={selectedPreview ?? (isFavicon ? data?.faviconUrl : data?.logoUrl) ?? ""}
              alt={selectedName ? `Preview of ${selectedName}` : `Current ${kind} preview`}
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
          <Label htmlFor={`branding-${kind}-${storeId ?? "platform"}`}>
            Upload {kind}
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
                ((isFavicon ? data?.customFavicon : data?.customLogo)
                  ? `Current ${kind}`
                  : storeId
                    ? "Using platform default"
                    : `Default SelfX ${kind}`)}
            </span>
          </div>
          <Input
            ref={input}
            id={`branding-${kind}-${storeId ?? "platform"}`}
            type="file"
            accept={isFavicon ? "image/png,image/x-icon,image/vnd.microsoft.icon,.ico" : "image/png,image/jpeg,image/webp"}
            disabled={!canEdit || busy || !data}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (deferred) {
                if (!validFile(file)) {
                  setError(invalidMessage);
                  event.target.value = "";
                  return;
                }
                setError("");
                setSelectedPreview(URL.createObjectURL(file));
                setSelectedName(file.name);
                setPendingFile(file);
                setPendingRemoval(false);
                onPendingChange?.(true);
              } else {
                void save(file);
              }
            }}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {isFavicon ? "PNG or ICO, up to 1 MB. Recommended 32 × 32 px." : "PNG, JPEG or WebP, up to 2 MB."}
      </p>
      {(isFavicon ? data?.customFavicon : data?.customLogo) && !pendingRemoval && (
        <Button
          type="button"
          variant="outline"
          disabled={!canEdit || busy}
          onClick={() => {
            if (deferred) {
              setSelectedPreview(null);
              setSelectedName("");
              setPendingFile(null);
              setPendingRemoval(true);
              onPendingChange?.(true);
            } else {
              void save();
            }
          }}
        >
          Remove {kind}
        </Button>
      )}
      {busy && <p role="status">Saving {kind}…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
});
