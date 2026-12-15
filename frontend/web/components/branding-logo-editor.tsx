"use client";
import { useEffect, useState, useRef } from "react";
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
    [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null),
    scope = useRef(0);
  const url = `/api/v1/admin/branding${storeId ? "?storeId=" + encodeURIComponent(storeId) : ""}`;
  useEffect(() => {
    const token = ++scope.current;
    setData(null);
    setError("");
    setNotice("");
    setBusy(false);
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
          ? "Used on this Store’s dashboard and mobile Store page. Without a custom logo, the platform default is used."
          : "Used across SelfX unless a Store has its own logo."}
      </p>
      {data?.logoUrl && (
        <img
          src={data.logoUrl}
          alt="Current logo"
          className="h-16 max-w-64 object-contain"
        />
      )}
      <Label htmlFor={`branding-logo-${storeId ?? "platform"}`}>
        Upload logo
      </Label>
      <Input
        ref={input}
        id={`branding-logo-${storeId ?? "platform"}`}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={!canEdit || busy || !data}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void save(file);
        }}
      />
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
