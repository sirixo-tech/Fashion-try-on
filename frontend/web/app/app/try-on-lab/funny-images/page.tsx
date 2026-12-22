"use client";

import { useEffect, useRef, useState } from "react";
import { DownloadIcon, Loader2Icon, RotateCcwIcon, SparklesIcon, UploadIcon } from "lucide-react";
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader, PageSection, SelectMenu, buttonVariants } from "@selfx/ui";
import { SafeApiError, selfxApi } from "@/lib/api";
import { useSession } from "@/lib/session";

type Result = { imageDataUri: string; model: string; funny: string; background: string; frame: string };
type PresetOption = { category: "FUNNY" | "BACKGROUND" | "FRAME"; code: string; name: string };

export default function FunnyImageLabPage() {
  const session = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [funny, setFunny] = useState<string>("NONE");
  const [background, setBackground] = useState<string>("NONE");
  const [frame, setFrame] = useState<string>("NONE");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<PresetOption[]>([]);
  const [presetsLoading, setPresetsLoading] = useState(true);
  const [presetsError, setPresetsError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== "authenticated") return;
    let active = true;
    selfxApi<{ data: PresetOption[] }>("/api/v1/try-on-lab/funny-images/presets", {
      accessToken: session.accessToken,
      cache: "no-store",
    }).then((response) => {
      if (active) setPresets(response.data);
    }).catch(() => {
      if (active) setPresetsError("Photo Booth options could not be loaded. Refresh the page to try again.");
    }).finally(() => {
      if (active) setPresetsLoading(false);
    });
    return () => { active = false; };
  }, [session.status, session.accessToken]);

  const optionsFor = (category: PresetOption["category"]) => [
    { value: "NONE", label: "None" },
    ...presets.filter((preset) => preset.category === category)
      .map((preset) => ({ value: preset.code, label: preset.name })),
  ];

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function generate() {
    if (session.status !== "authenticated" || !file || busy) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, or WebP photo up to 8 MB.");
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("personImage", file);
    form.append("funny", funny);
    form.append("background", background);
    form.append("frame", frame);
    try {
      setResult(await selfxApi<Result>("/api/v1/try-on-lab/funny-images", {
        method: "POST", body: form, accessToken: session.accessToken,
      }));
    } catch (caught) {
      setError(caught instanceof SafeApiError ? caught.message : "Image generation failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFile(null);
    setFunny("NONE");
    setBackground("NONE");
    setFrame("NONE");
    setResult(null);
    setError(null);
  }

  const resultExtension = result?.imageDataUri.startsWith("data:image/jpeg")
    ? "jpg" : result?.imageDataUri.startsWith("data:image/webp") ? "webp" : "png";

  return (
    <PageContainer width="wide">
      <PageHeader eyebrow="Try-On Lab" title="Funny Image Lab" />
      <PageSection>
        <div className="grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.8fr)_minmax(0,1fr)]">
          <Card className="min-w-0 flex flex-col">
            <CardHeader><CardTitle className="text-lg">Source photo</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <input id="funny-image-photo" ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="hidden"
                onChange={(event) => {
                  const nextFile = event.target.files?.[0] ?? null;
                  if (nextFile && (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type) || nextFile.size > 8 * 1024 * 1024)) {
                    event.target.value = "";
                    setFile(null);
                    setResult(null);
                    setError("Choose a JPEG, PNG, or WebP photo up to 8 MB.");
                    return;
                  }
                  setFile(nextFile);
                  setResult(null);
                  setError(null);
                }} />
              <button type="button" aria-label={previewUrl ? "Replace source photo" : "Upload source photo"} disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="relative flex h-80 w-full cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-muted/20 p-3 text-center hover:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed md:h-96 xl:h-[28rem]">
                {previewUrl ? <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Selected source photo" className="max-h-full max-w-full object-contain" />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-md bg-background/90 px-3 py-1 text-sm font-medium text-foreground shadow-sm">
                    <UploadIcon className="size-4" aria-hidden="true" /> Replace photo
                  </span>
                </> : <span className="text-sm text-muted-foreground">
                  <UploadIcon className="mx-auto mb-2 size-8" aria-hidden="true" />Click to upload a photo
                </span>}
              </button>
              {file ? <p className="truncate text-sm text-muted-foreground" title={file.name}>{file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</p> : null}
              <p className="text-xs text-muted-foreground">Use an adult photo you have permission to edit. JPEG, PNG, or WebP, up to 8 MB.</p>
            </CardContent>
          </Card>

          <Card className="min-w-0 flex flex-col">
            <CardHeader><CardTitle className="text-lg">Create image</CardTitle></CardHeader>
            <CardContent className="flex flex-1 flex-col gap-5">
              <div>
                <label htmlFor="funny-image-funny" className="mb-2 block font-medium">Funny image</label>
                <SelectMenu<string> id="funny-image-funny" ariaLabel="Funny image" value={funny}
                  options={optionsFor("FUNNY")}
                  disabled={busy || presetsLoading} onChange={(nextFunny) => { setFunny(nextFunny); setResult(null); setError(null); }} />
              </div>
              <div>
                <label htmlFor="funny-image-background" className="mb-2 block font-medium">Background change</label>
                <SelectMenu<string> id="funny-image-background" ariaLabel="Background change" value={background}
                  options={optionsFor("BACKGROUND")}
                  disabled={busy || presetsLoading} onChange={(nextBackground) => { setBackground(nextBackground); setResult(null); setError(null); }} />
              </div>
              <div>
                <label htmlFor="funny-image-frame" className="mb-2 block font-medium">Frame</label>
                <SelectMenu<string> id="funny-image-frame" ariaLabel="Frame" value={frame}
                  options={optionsFor("FRAME")}
                  disabled={busy || presetsLoading} onChange={(nextFrame) => { setFrame(nextFrame); setResult(null); setError(null); }} />
              </div>
              {presetsError ? <Alert color="red" title="Options unavailable">{presetsError}</Alert> : null}
              {error ? <Alert color="red" title="Could not create image">{error}</Alert> : null}
              <Button type="button" className="w-full" onClick={() => void generate()}
                disabled={!file || busy || presetsLoading || Boolean(presetsError) || session.status !== "authenticated" || (funny === "NONE" && background === "NONE" && frame === "NONE")}>
                {busy ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SparklesIcon aria-hidden="true" />}
                {busy ? "Creating image" : "Generate image"}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={reset} disabled={busy || !file}>
                <RotateCcwIcon aria-hidden="true" /> New image
              </Button>
              <p className="mt-auto border-t pt-4 text-xs text-muted-foreground">
                {funny !== "NONE" || background !== "NONE"
                  ? frame !== "NONE" ? "Your selected transformation and frame will be applied." : "Your selected photo transformation will be applied."
                  : frame !== "NONE" ? "Your selected frame will be applied." : "Choose at least one option."}
              </p>
            </CardContent>
          </Card>

          <Card className="min-w-0 flex flex-col lg:col-span-2 xl:col-span-1">
            <CardHeader><CardTitle className="text-lg">Generated image</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div role="status" className="flex h-80 items-center justify-center overflow-hidden rounded-md border bg-muted/20 p-3 text-center text-sm text-muted-foreground md:h-96 xl:h-[28rem]">
                {result ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.imageDataUri} alt="Generated image" className="max-h-full max-w-full object-contain" />
                ) : busy ? <span><Loader2Icon className="mx-auto mb-2 size-7 animate-spin" aria-hidden="true" />Creating your image…</span>
                  : <span>Add a photo and generate an image to see the result here.</span>}
              </div>
              {result ? <div className="flex flex-wrap gap-2">
                <a href={result.imageDataUri} download={`selfx-image.${resultExtension}`}
                  className={buttonVariants({ variant: "outline", className: "flex-1" })}>
                  <DownloadIcon aria-hidden="true" /> Download
                </a>
                {funny !== "NONE" || background !== "NONE" ? <Button type="button" variant="outline" className="flex-1" onClick={() => void generate()} disabled={busy}>
                  <RotateCcwIcon aria-hidden="true" /> Regenerate
                </Button> : null}
              </div> : null}
            </CardContent>
          </Card>
        </div>
      </PageSection>
    </PageContainer>
  );
}
