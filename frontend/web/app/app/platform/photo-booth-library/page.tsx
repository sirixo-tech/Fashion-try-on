"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Expand, Pencil, Search, Trash2, Upload } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  DataPagination,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  PageContainer,
  PageHeader,
  PageSection,
  PermissionDeniedState,
  SelectMenu,
  Switch,
  Textarea,
  useToast,
} from "@selfx/ui";
import { getCurrentPlatformAccess } from "@/lib/access-control";
import { useSession } from "@/lib/session";
import {
  listPhotoBoothPresets,
  deletePhotoBoothPreset,
  savePhotoBoothPreset,
  setPhotoBoothPresetStatus,
  type PhotoBoothCategory,
  type PhotoBoothFrameConfig,
  type PhotoBoothPreset,
  type PhotoBoothPresetStatus,
} from "@/lib/photo-booth-presets";

const categoryOptions = [
  { value: "FUNNY", label: "Funny Images" },
  { value: "BACKGROUND", label: "Background Change" },
  { value: "FRAME", label: "Photo Frames" },
] as const;
const statusOptions = [
  { value: "ALL", label: "All statuses" },
  { value: "PUBLISHED", label: "Active" },
  { value: "DRAFT", label: "Inactive" },
] as const;
const categories = new Set<PhotoBoothCategory>(["FUNNY", "BACKGROUND", "FRAME"]);
const pageSize = 12;
const asMessage = (error: unknown) => error instanceof Error ? error.message : "The request could not be completed.";
const emptyFrame = (): PhotoBoothFrameConfig => ({
  innerWidth: 24,
  innerColor: "#ffffff",
  outerWidth: 8,
  outerColor: "#111827",
  bottomExtra: 0,
});

type Draft = {
  category: PhotoBoothCategory;
  code: string;
  name: string;
  description: string;
  instructions: string;
  frameConfig: PhotoBoothFrameConfig;
  sortOrder: number;
  thumbnail?: File;
};

function initialDraft(): Draft {
  return {
    category: "FUNNY",
    code: "",
    name: "",
    description: "",
    instructions: "",
    frameConfig: emptyFrame(),
    sortOrder: 0,
  };
}

export default function PhotoBoothLibraryPage() {
  const session = useSession();
  const token = session.status === "authenticated" ? session.accessToken : null;
  const { showToast } = useToast();
  const [presets, setPresets] = useState<PhotoBoothPreset[]>([]);
  const [canView, setCanView] = useState<boolean | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [filter, setFilter] = useState<(typeof statusOptions)[number]["value"]>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PhotoBoothPreset | null>(null);
  const [preview, setPreview] = useState<{ name: string; thumbnailUrl: string } | null>(null);
  const [draft, setDraft] = useState<Draft>(initialDraft());
  const [attempt, setAttempt] = useState(0);
  const thumbnailInput = useRef<HTMLInputElement>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const thumbnailPreviewUrl = useMemo(
    () => draft.thumbnail ? URL.createObjectURL(draft.thumbnail) : null,
    [draft.thumbnail],
  );

  useEffect(() => () => {
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl);
  }, [thumbnailPreviewUrl]);
  const currentThumbnailUrl = thumbnailPreviewUrl ?? editing?.thumbnailUrl ?? null;

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const access = await getCurrentPlatformAccess(token);
      const manage = access.isSuperadmin || access.permissions.includes("PHOTO_BOOTH_PRESETS_MANAGE");
      const view = manage || access.permissions.includes("PHOTO_BOOTH_PRESETS_VIEW");
      setCanView(view);
      setCanManage(manage);
      if (view) setPresets((await listPhotoBoothPresets(token)).data);
    } catch (caught) {
      setError(asMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load, attempt]);

  const openNew = () => {
    setError(null);
    setEditing(null);
    setDraft(initialDraft());
    setDialogOpen(true);
  };

  const openEdit = (preset: PhotoBoothPreset) => {
    setError(null);
    setEditing(preset);
    setDraft({
      category: preset.category,
      code: preset.code,
      name: preset.name,
      description: preset.description ?? "",
      instructions: preset.instructions ?? "",
      frameConfig: preset.frameConfig ?? emptyFrame(),
      sortOrder: preset.sortOrder,
    });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!token || busy) return;
    if (!editing && !draft.thumbnail) return setError("Choose a thumbnail image.");
    if (!draft.name.trim()) return setError("Enter a preset name.");
    if (draft.category !== "FRAME" && !draft.instructions.trim() && draft.code !== "SURPRISE")
      return setError("Enter generation instructions for this preset.");
    setBusy(true);
    setError(null);
    try {
      await savePhotoBoothPreset(token, {
        ...draft,
        frameConfig: draft.category === "FRAME" ? draft.frameConfig : null,
        code: draft.code || presetCode(draft.name),
        id: editing?.id,
      });
      setDialogOpen(false);
      setAttempt((value) => value + 1);
      showToast({ title: "Preset saved", variant: "success" });
    } catch (caught) {
      setError(asMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (preset: PhotoBoothPreset, status: PhotoBoothPresetStatus) => {
    if (!token || busy) return;
    setBusy(true);
    try {
      const updated = await setPhotoBoothPresetStatus(token, preset, status);
      setPresets((current) => current.map((item) => item.id === updated.id ? updated : item));
      showToast({ title: status === "PUBLISHED" ? "Preset active" : "Preset inactive", description: "Kiosks will use this change on their next sync.", variant: "success" });
    } catch (caught) {
      setError(asMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (preset: PhotoBoothPreset) => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deletePhotoBoothPreset(token, preset);
      setPresets((current) => current.filter((item) => item.id !== preset.id));
      showToast({ title: "Preset deleted", variant: "success" });
    } catch (caught) {
      setError(asMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (!token || loading) return <LoadingState label="Loading Photo Booth Library" />;
  if (error && !presets.length) return <ErrorState title="Photo Booth Library unavailable" description={error} action={{ label: "Retry", onClick: () => setAttempt((value) => value + 1) }} />;
  if (!canView) return <PermissionDeniedState />;

  const query = search.trim().toLowerCase();
  const visible = presets.filter((preset) =>
    (filter === "ALL" || preset.status === filter) &&
    (!query || [preset.name, preset.code, categoryOptions.find((item) => item.value === preset.category)?.label]
      .some((value) => value?.toLowerCase().includes(query))),
  )
    .sort((a, b) => Number(b.status === "PUBLISHED") - Number(a.status === "PUBLISHED"));
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagePresets = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <PageContainer width="wide">
      <PageHeader
        title="Photo Booth Library"
      />
      {error ? <div className="mb-4 rounded-md border border-destructive/40 p-3 text-sm text-destructive" role="alert">{error}</div> : null}
      <PageSection>
        <div className="mb-4 flex scroll-mt-24 flex-wrap items-center justify-between gap-3" ref={listTop}>
          <p className="text-sm text-muted-foreground">{presets.length} presets · online kiosks receive published presets</p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1 sm:w-64 sm:flex-none">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search presets" placeholder="Search presets" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="pl-9" />
            </div>
            <div className="min-w-48 flex-1 sm:w-64 sm:flex-none"><SelectMenu ariaLabel="Filter presets by status" value={filter} options={[...statusOptions]} onChange={(value) => { setFilter(value as (typeof statusOptions)[number]["value"]); setPage(1); }} /></div>
            {canManage ? <Button onClick={openNew}>+ Add preset</Button> : null}
          </div>
        </div>
        {visible.length === 0 ? (
          <EmptyState title={presets.length ? "No matching presets" : "No presets yet"} description={presets.length ? "Try a different search or status filter." : "Add a preset with a thumbnail and generation instructions, then publish it to kiosks."} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {pagePresets.map((preset) => (
              <article key={preset.id} className="overflow-hidden rounded-xl border bg-card">
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preset.thumbnailUrl} alt={`${preset.name} kiosk thumbnail`} className="h-full w-full object-cover" />
                  <Button size="icon" variant="outline" className="absolute right-2 top-2" aria-label={`View ${preset.name} full image`} onClick={() => setPreview(preset)}><Expand aria-hidden="true" /></Button>
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold" title={preset.name}>{preset.name}</h2>
                      <p className="truncate text-sm text-muted-foreground">{categoryOptions.find((item) => item.value === preset.category)?.label}</p>
                    </div>
                    {canManage ? <div className="flex gap-1">
                      <Button size="icon" variant="outline" aria-label={`Edit ${preset.name}`} onClick={() => openEdit(preset)}><Pencil aria-hidden="true" /></Button>
                      <ConfirmDialog title={`Delete ${preset.name}?`} description="This preset will be removed from the library and hidden from kiosks after their next sync." confirmLabel="Delete" destructive onConfirm={() => void remove(preset)} trigger={<Button size="icon" variant="destructive" aria-label={`Delete ${preset.name}`}><Trash2 aria-hidden="true" /></Button>} />
                    </div> : null}
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t pt-3">
                    <Switch aria-label={`${preset.name} active`} checked={preset.status === "PUBLISHED"} disabled={!canManage || busy} onCheckedChange={(checked) => void updateStatus(preset, checked ? "PUBLISHED" : "DRAFT")} />
                    <span className="text-sm font-medium">{preset.status === "PUBLISHED" ? "Active" : "Inactive"}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        {visible.length > pageSize ? (
          <DataPagination className="mt-6 border-t pt-4" page={currentPage} totalPages={totalPages} totalItems={visible.length} pageSize={pageSize} itemLabel="presets" onPageChange={goToPage} />
        ) : null}
      </PageSection>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent size="wide" className="sm:max-w-6xl" closeDisabled={busy}>
          <DialogHeader className="shrink-0 border-b px-6 py-5 pr-14">
            <DialogTitle className="text-2xl font-semibold">{editing ? "Edit preset" : "Add Photo Booth preset"}</DialogTitle>
            <DialogDescription>{editing ? "Update preset details and kiosk thumbnail." : "Add preset details and a kiosk thumbnail."}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
              <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
                <Field label="Preset name" id="preset-name"><Input id="preset-name" value={draft.name} maxLength={100} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value, code: editing ? current.code : "" }))} /></Field>
                <div className="space-y-2">
                  <Label htmlFor="preset-category">Category</Label>
                  <SelectMenu ariaLabel="Preset category" value={draft.category} options={[...categoryOptions]} onChange={(value) => categories.has(value as PhotoBoothCategory) && setDraft((current) => ({ ...current, category: value as PhotoBoothCategory }))} />
                </div>
                <Field label="Preset key" id="preset-code"><Input id="preset-code" value={draft.code || presetCode(draft.name)} readOnly /></Field>
                <Field label="Sort order" id="preset-order"><Input id="preset-order" type="number" min="0" max="100000" value={draft.sortOrder} onChange={(event) => setDraft((current) => ({ ...current, sortOrder: Number(event.target.value) }))} /></Field>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="preset-description">Short description (optional)</Label>
                  <Textarea id="preset-description" value={draft.description} maxLength={240} rows={2} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
                </div>
                {draft.category === "FRAME" ? (
                  <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                    <Field label="Inner width (px)" id="frame-inner-width"><Input id="frame-inner-width" type="number" min="0" max="80" value={draft.frameConfig.innerWidth} onChange={(event) => setDraft((current) => ({ ...current, frameConfig: { ...current.frameConfig, innerWidth: Number(event.target.value) } }))} /></Field>
                    <Field label="Inner color" id="frame-inner-color"><Input id="frame-inner-color" type="color" value={draft.frameConfig.innerColor} onChange={(event) => setDraft((current) => ({ ...current, frameConfig: { ...current.frameConfig, innerColor: event.target.value } }))} /></Field>
                    <Field label="Outer width (px)" id="frame-outer-width"><Input id="frame-outer-width" type="number" min="0" max="80" value={draft.frameConfig.outerWidth} onChange={(event) => setDraft((current) => ({ ...current, frameConfig: { ...current.frameConfig, outerWidth: Number(event.target.value) } }))} /></Field>
                    <Field label="Outer color" id="frame-outer-color"><Input id="frame-outer-color" type="color" value={draft.frameConfig.outerColor} onChange={(event) => setDraft((current) => ({ ...current, frameConfig: { ...current.frameConfig, outerColor: event.target.value } }))} /></Field>
                    <Field label="Extra lower border (px)" id="frame-bottom-extra"><Input id="frame-bottom-extra" type="number" min="0" max="80" value={draft.frameConfig.bottomExtra} onChange={(event) => setDraft((current) => ({ ...current, frameConfig: { ...current.frameConfig, bottomExtra: Number(event.target.value) } }))} /></Field>
                  </div>
                ) : (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="preset-instructions">Generation instructions</Label>
                    <Textarea id="preset-instructions" value={draft.instructions} maxLength={4000} rows={5} placeholder={draft.category === "FUNNY" ? "Describe the original look and scene..." : "Describe the replacement background..."} onChange={(event) => setDraft((current) => ({ ...current, instructions: event.target.value }))} />
                    <p className="text-xs text-muted-foreground">These instructions stay on SelfX. Identity-preservation and safety rules are added by the server.</p>
                  </div>
                )}
              </div>
              <div className="min-w-0 space-y-3 border-t pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <Label htmlFor="preset-thumbnail">Kiosk thumbnail{editing ? " (optional)" : ""}</Label>
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border bg-muted">
                  {currentThumbnailUrl ? <img src={currentThumbnailUrl} alt="Preset thumbnail preview" className="h-full w-full object-cover" /> : <span className="text-sm text-muted-foreground">No thumbnail selected</span>}
                  {currentThumbnailUrl ? <Button size="icon" variant="outline" className="absolute right-2 top-2" aria-label="View thumbnail full size" onClick={() => setPreview({ name: draft.name || "Thumbnail preview", thumbnailUrl: currentThumbnailUrl })}><Expand aria-hidden="true" /></Button> : null}
                </div>
                <p className="text-sm text-muted-foreground">{draft.thumbnail ? draft.thumbnail.name : editing ? "Current thumbnail" : "Choose a thumbnail for kiosk cards"}</p>
                <Input ref={thumbnailInput} id="preset-thumbnail" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setDraft((current) => ({ ...current, thumbnail: event.target.files?.[0] }))} />
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => thumbnailInput.current?.click()}><Upload aria-hidden="true" />{editing || draft.thumbnail ? "Change image" : "Upload image"}</Button>
                  {draft.thumbnail ? <Button size="icon" variant="outline" aria-label="Clear selected image" onClick={() => { setDraft((current) => ({ ...current, thumbnail: undefined })); if (thumbnailInput.current) thumbnailInput.current.value = ""; }}><Trash2 aria-hidden="true" /></Button> : null}
                </div>
                <p className="text-xs text-muted-foreground">JPEG, PNG, or WebP · Max 2 MB.<br />Portrait images fit the kiosk cards best.</p>
              </div>
            </div>
          </div>
          {error ? <div className="px-6 text-sm text-destructive" role="alert">{error}</div> : null}
          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none bg-popover px-6 py-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void save()} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save draft"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-h-[90vh] sm:max-w-3xl">
          <DialogHeader><DialogTitle>{preview?.name}</DialogTitle></DialogHeader>
          {preview ? <img src={preview.thumbnailUrl} alt={preview.name} className="max-h-[75vh] w-full object-contain" /> : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

function presetCode(name: string): string {
  const code = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  return /^[A-Z]/.test(code) ? code : `PRESET_${code}`;
}
