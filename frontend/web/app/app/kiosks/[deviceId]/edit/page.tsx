"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  SaveIcon,
  ShieldAlertIcon,
  UploadIcon,
  Volume2Icon,
  LoaderCircleIcon,
} from "lucide-react";

import {
  Button,
  AdminUiScope,
  ErrorState,
  Input,
  Label,
  LoadingState,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
} from "@selfx/ui";

import { SafeApiError } from "@/lib/api";
import styles from "./kiosk-editor.module.css";
import {
  type KioskConfiguration,
  type KioskConfigurationAssetType,
  type KioskConfigurationGarmentIntent,
  type KioskConfigurationSoundProfile,
  type KioskDevice,
  type KioskIdleMode,
} from "@/lib/kiosks";
import { useSession } from "@/lib/session";
import {
  getCurrentMerchantStoreAccess,
  hasStoreResourcePermission,
} from "@/lib/current-store";
import {
  getStoreKiosk,
  getStoreKioskConfiguration,
  updateStoreKiosk,
  updateStoreKioskConfiguration,
  createStoreKioskConfigurationAssetUploadIntent,
} from "@/lib/stores";

const soundProfiles: KioskConfigurationSoundProfile[] = [
  "SELFX_SIGNATURE",
  "SOFT",
  "STUDIO",
  "MINIMAL",
  "MUTED",
];
const garmentIntents: KioskConfigurationGarmentIntent[] = [
  "TOP",
  "BOTTOM",
  "FULL_OUTFIT",
];
const presentationImageTypes = ["image/jpeg", "image/png", "image/webp"];
const presentationVideoTypes = ["video/mp4"];
const presentationMediaTypes = [
  ...presentationImageTypes,
  ...presentationVideoTypes,
];
const bundledDefaultVideoUrl = "/kiosk/default-start-screen.mp4";

type KioskConfigurationForm = {
  idleMode: KioskIdleMode;
  slideDurationSeconds: number;
  title: string;
  subtitle: string;
  ctaLabel: string;
  countdownSeconds: number;
  soundEnabled: boolean;
  soundProfile: KioskConfigurationSoundProfile;
  guidanceAudioEnabled: boolean;
  enabledGarmentIntents: KioskConfigurationGarmentIntent[];
  multiGarmentSelectionEnabled: boolean;
  maxTryOnPicks: number;
  sessionIdleTimeoutSeconds: number;
  presentationAssets: PresentationAssetFormItem[];
};

type PresentationAssetFormItem = {
  id: string;
  type: KioskConfigurationAssetType;
  label: string;
  url?: string | null;
  bundledAssetKey?: string | null;
  assetRef?: string | null;
  contentType?: string | null;
  sizeBytes?: number | null;
  durationSeconds?: number | null;
};

export default function KioskEditPage() {
  const params = useParams<{ deviceId: string }>();
  const deviceId = params.deviceId;
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [device, setDevice] = useState<KioskDevice | null>(null);
  const [storeId, setStoreId] = useState("");
  const [canRename, setCanRename] = useState(false);
  const [form, setForm] = useState<KioskConfigurationForm>(defaultConfigForm());
  const [version, setVersion] = useState(1);
  const [displayName, setDisplayName] = useState("");
  const [assetUploadLimits, setAssetUploadLimits] = useState({
    maxImageBytes: 12 * 1024 * 1024,
    maxVideoBytes: 80 * 1024 * 1024,
    maxVideoDurationSeconds: 60,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!successMessage) {
      return;
    }
    const timeout = window.setTimeout(() => setSuccessMessage(null), 3600);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  const load = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setLoading(true);
    setDevice(null);
    setStoreId("");
    setError(null);
    try {
      const access = await getCurrentMerchantStoreAccess(accessToken);
      if (
        !access.store ||
        !hasStoreResourcePermission(access.permissions, "kiosks.configure")
      )
        throw new SafeApiError(
          "STORE_PERMISSION_DENIED",
          "Store membership and kiosk configuration permission are required.",
          403,
        );
      const [nextDevice, configuration] = await Promise.all([
        getStoreKiosk(accessToken, access.store.id, deviceId),
        getStoreKioskConfiguration(accessToken, access.store.id, deviceId),
      ]);
      setStoreId(access.store.id);
      setCanRename(
        hasStoreResourcePermission(access.permissions, "kiosks.update"),
      );
      setDevice(nextDevice);
      setVersion(configuration.version);
      setForm(formFromConfiguration(configuration));
      setAssetUploadLimits({
        maxImageBytes: configuration.assetUpload.maxImageBytes,
        maxVideoBytes: configuration.assetUpload.maxVideoBytes,
        maxVideoDurationSeconds:
          configuration.assetUpload.maxVideoDurationSeconds,
      });
      setDisplayName(nextDevice.displayName);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [accessToken, deviceId]);

  useEffect(() => {
    void load();
    const refresh = () => {
      void load();
    };
    window.addEventListener("selfx:impersonation-changed", refresh);
    return () =>
      window.removeEventListener("selfx:impersonation-changed", refresh);
  }, [load]);

  async function save() {
    if (!device || !accessToken || saving || uploading) {
      return;
    }
    const validationError = validateConfigurationForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    const nextDisplayName = displayName.trim();
    if (!nextDisplayName) {
      setError("Kiosk name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let nextDevice = device;
      if (nextDisplayName !== nextDevice.displayName) {
        nextDevice = await updateStoreKiosk(accessToken, storeId, device.id, {
          displayName: nextDisplayName,
        });
      }
      const configuration = await updateStoreKioskConfiguration(
        accessToken,
        storeId,
        device.id,
        {
          display: {
            idleMode: form.idleMode,
            slideDurationSeconds: form.slideDurationSeconds,
            title: form.title || null,
            subtitle: form.subtitle || null,
            ctaLabel: form.ctaLabel || "Start Try-On",
            assets: configurationAssets(form),
          },
          capture: {
            countdownSeconds: form.countdownSeconds,
            soundEnabled: form.soundEnabled,
            soundProfile: form.soundProfile,
            guidanceAudioEnabled: form.guidanceAudioEnabled,
          },
          experience: {
            enabledGarmentIntents: form.enabledGarmentIntents,
            multiGarmentSelectionEnabled: form.multiGarmentSelectionEnabled,
            maxTryOnPicks: form.maxTryOnPicks,
            sessionIdleTimeoutSeconds: form.sessionIdleTimeoutSeconds,
          },
        },
      );
      setDevice({
        ...nextDevice,
        latestConfigurationVersion: configuration.version,
      });
      setVersion(configuration.version);
      setForm(formFromConfiguration(configuration));
      setAssetUploadLimits({
        maxImageBytes: configuration.assetUpload.maxImageBytes,
        maxVideoBytes: configuration.assetUpload.maxVideoBytes,
        maxVideoDurationSeconds:
          configuration.assetUpload.maxVideoDurationSeconds,
      });
      setDisplayName(nextDevice.displayName);
      setSuccessMessage("Kiosk configuration saved successfully.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function uploadPresentationAssets(fileList: FileList) {
    if (!device || !accessToken || saving || uploading) {
      return;
    }
    const selectedFiles = Array.from(fileList);
    const files =
      form.idleMode === "STATIC" ? selectedFiles.slice(0, 1) : selectedFiles;
    const remainingSlots =
      form.idleMode === "STATIC" ? 1 : 12 - form.presentationAssets.length;
    const uploadableFiles = files.slice(0, Math.max(0, remainingSlots));
    if (uploadableFiles.length === 0) {
      setError("Presentation assets are limited to 12 media files.");
      return;
    }
    const invalid = uploadableFiles.find(
      (file) => !isSupportedPresentationFile(file, assetUploadLimits),
    );
    if (invalid) {
      setError(
        `File is too big or not supported. Upload JPG, PNG or WebP images up to ${formatFileSize(
          assetUploadLimits.maxImageBytes,
        )}, or MP4 videos up to ${formatFileSize(
          assetUploadLimits.maxVideoBytes,
        )}.`,
      );
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploadedAssets: PresentationAssetFormItem[] = [];
      for (const file of uploadableFiles) {
        let durationSeconds: number | undefined;
        if (presentationVideoTypes.includes(file.type)) {
          try {
            durationSeconds = await videoDurationSeconds(file);
          } catch {
            setError("Video duration could not be read.");
            return;
          }
        }
        if (
          durationSeconds !== undefined &&
          durationSeconds > assetUploadLimits.maxVideoDurationSeconds
        ) {
          setError(
            `Presentation videos must be ${assetUploadLimits.maxVideoDurationSeconds} seconds or shorter.`,
          );
          return;
        }
        const intent = await createStoreKioskConfigurationAssetUploadIntent(
          accessToken,
          storeId,
          device.id,
          {
            contentType: file.type,
            sizeBytes: file.size,
            fileName: file.name,
            durationSeconds,
          },
        );
        const response = await fetch(intent.uploadUrl, {
          method: intent.method,
          headers: intent.headers,
          body: file,
        });
        if (!response.ok) {
          throw new Error("upload failed");
        }
        uploadedAssets.push({
          id: localPresentationAssetId(),
          type: intent.type,
          label: intent.label,
          url: URL.createObjectURL(file),
          assetRef: intent.assetRef,
          contentType: file.type,
          sizeBytes: file.size,
          durationSeconds,
        });
      }
      setForm((current) => ({
        ...current,
        presentationAssets:
          current.idleMode === "STATIC"
            ? uploadedAssets.slice(0, 1)
            : [...current.presentationAssets, ...uploadedAssets].slice(0, 12),
      }));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setUploading(false);
    }
  }

  const currentStoreName =
    device?.assignment.organizationName ?? device?.assignment.storeName ?? null;

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Store kiosk"
          title={device ? `Edit ${device.displayName}` : "Edit Kiosk"}
          description={
            device
              ? `Configure kiosk runtime settings. Current version ${version}.`
              : "Configure this Store’s kiosk display, capture and experience."
          }
          actions={
            <Button
              render={<Link href="/app/kiosks" />}
              variant="outline"
              disabled={saving || uploading}
            >
              <ArrowLeftIcon aria-hidden="true" />
              Back to Kiosks
            </Button>
          }
        />

        <PageSection>
          {successMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3 text-sm"
            >
              <CheckCircleIcon size={18} aria-hidden="true" />
              {successMessage}
            </div>
          ) : null}
          <div className={`${styles.editor} space-y-4`}>
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
              >
                <ShieldAlertIcon size={18} aria-hidden="true" />
                {error}
              </div>
            ) : null}
            {loading ? (
              <LoadingState label="Loading kiosk configuration" />
            ) : device ? (
              <>
                <fieldset
                  aria-label="Kiosk configuration"
                  disabled={saving || uploading}
                  className={styles.sections}
                >
                  <fieldset className={`${styles.section} ${styles.full}`}>
                    <legend className="px-1 text-sm font-semibold">
                      Kiosk Details
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-2 text-sm">
                        <Label htmlFor="configure-kiosk-name">Kiosk Name</Label>
                        <Input
                          id="configure-kiosk-name"
                          disabled={!canRename || saving || uploading}
                          value={displayName}
                          maxLength={160}
                          onChange={(event) =>
                            setDisplayName(event.target.value)
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2 text-sm">
                        <span className="font-medium">Store</span>
                        <p className="text-sm">
                          {currentStoreName ?? "Current Store"}
                        </p>{" "}
                      </div>
                    </div>
                  </fieldset>

                  <fieldset className={`${styles.section} space-y-3`}>
                    <legend className="px-1 text-sm font-semibold">
                      Display
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-2 text-sm">
                        <Label htmlFor="kiosk-idle-mode">Idle Mode</Label>
                        <SelectMenu
                          id="kiosk-idle-mode"
                          disabled={saving || uploading}
                          ariaLabel="Idle mode"
                          value={form.idleMode}
                          options={[
                            { value: "STATIC", label: "Static" },
                            { value: "SLIDESHOW", label: "Slideshow" },
                          ]}
                          onChange={(value) =>
                            setForm((current) => ({
                              ...current,
                              idleMode: value,
                            }))
                          }
                        />
                      </div>
                      <label className="flex flex-col gap-2 text-sm">
                        <span>Slide Duration</span>
                        <Input
                          type="number"
                          min={3}
                          max={60}
                          value={form.slideDurationSeconds}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              slideDurationSeconds: Number(event.target.value),
                            }))
                          }
                        />
                      </label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-2 text-sm">
                        <span>Title</span>
                        <Input
                          value={form.title}
                          maxLength={120}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              title: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-2 text-sm">
                        <span>CTA Label</span>
                        <Input
                          value={form.ctaLabel}
                          maxLength={40}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              ctaLabel: event.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>
                    <label className="flex flex-col gap-2 text-sm">
                      <span>Subtitle</span>
                      <Input
                        value={form.subtitle}
                        maxLength={180}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            subtitle: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </fieldset>

                  <fieldset className={`${styles.section} space-y-3`}>
                    <legend className="px-1 text-sm font-semibold">
                      Capture
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-2 text-sm">
                        <Label htmlFor="kiosk-countdown">Countdown</Label>
                        <SelectMenu
                          id="kiosk-countdown"
                          disabled={saving || uploading}
                          ariaLabel="Countdown"
                          value={String(form.countdownSeconds)}
                          options={[
                            { value: "5", label: "5 seconds" },
                            { value: "10", label: "10 seconds" },
                            { value: "15", label: "15 seconds" },
                          ]}
                          onChange={(value) =>
                            setForm((current) => ({
                              ...current,
                              countdownSeconds: Number(value),
                            }))
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2 text-sm">
                        <Label htmlFor="kiosk-sound-profile">
                          Sound Profile
                        </Label>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                          <SelectMenu
                            id="kiosk-sound-profile"
                            disabled={saving || uploading}
                            ariaLabel="Sound profile"
                            value={form.soundProfile}
                            options={soundProfiles.map((profile) => ({
                              value: profile,
                              label: profileLabel(profile),
                            }))}
                            onChange={(value) =>
                              setForm((current) => ({
                                ...current,
                                soundProfile: value,
                                soundEnabled:
                                  value === "MUTED"
                                    ? false
                                    : current.soundEnabled,
                              }))
                            }
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Sound preview unavailable"
                            title="Sound preview is unavailable until web-served kiosk sound assets are added."
                            disabled
                          >
                            <Volume2Icon aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.soundEnabled}
                        disabled={form.soundProfile === "MUTED"}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            soundEnabled: event.target.checked,
                          }))
                        }
                      />
                      Capture sounds enabled
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.guidanceAudioEnabled}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            guidanceAudioEnabled: event.target.checked,
                          }))
                        }
                      />
                      Guidance audio enabled
                    </label>
                  </fieldset>

                  <fieldset
                    className={`${styles.section} ${styles.full} space-y-3`}
                  >
                    <legend className="px-1 text-sm font-semibold">
                      Experience
                    </legend>
                    <div className="flex flex-wrap gap-3">
                      {garmentIntents.map((intent) => (
                        <label
                          key={intent}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={form.enabledGarmentIntents.includes(
                              intent,
                            )}
                            onChange={() => toggleIntent(intent)}
                          />
                          {intentLabel(intent)}
                        </label>
                      ))}
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={form.multiGarmentSelectionEnabled}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            multiGarmentSelectionEnabled: event.target.checked,
                          }))
                        }
                      />
                      <span>
                        <span className="font-medium">
                          Multi-garment selection
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Let customers add several garments to My Picks before
                          generating looks one at a time.
                        </span>
                      </span>
                    </label>
                    <label className="flex flex-col gap-2 text-sm">
                      <span>Max Try-On Picks</span>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        value={form.maxTryOnPicks}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            maxTryOnPicks: Number(event.target.value),
                          }))
                        }
                      />
                      <span className="block text-xs text-muted-foreground">
                        Limits how many garments customers can keep in My Picks.
                      </span>
                    </label>
                    <label className="flex flex-col gap-2 text-sm">
                      <span>Session Idle Timeout</span>
                      <Input
                        type="number"
                        min={30}
                        max={900}
                        value={form.sessionIdleTimeoutSeconds}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            sessionIdleTimeoutSeconds: Number(
                              event.target.value,
                            ),
                          }))
                        }
                      />
                    </label>
                  </fieldset>

                  <fieldset className={`${styles.section} ${styles.full}`}>
                    <legend className="px-1 text-sm font-semibold">
                      Presentation Media
                    </legend>
                    <PresentationAssetUploader
                      assets={form.presentationAssets}
                      idleMode={form.idleMode}
                      uploading={uploading}
                      disabled={saving || uploading}
                      onUpload={(files) => void uploadPresentationAssets(files)}
                    />
                  </fieldset>
                </fieldset>

                <div className={styles.actions}>
                  <Button
                    render={<Link href="/app/kiosks" />}
                    variant="outline"
                    disabled={saving || uploading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={saving || uploading}
                    aria-busy={saving || uploading}
                    onClick={save}
                  >
                    {saving || uploading ? (
                      <LoaderCircleIcon
                        aria-hidden="true"
                        className="selfx-dialog-spinner"
                      />
                    ) : (
                      <SaveIcon aria-hidden="true" />
                    )}
                    {saving
                      ? "Saving…"
                      : uploading
                        ? "Uploading…"
                        : "Save Changes"}
                  </Button>
                </div>
              </>
            ) : (
              <ErrorState
                title="Kiosk configuration unavailable"
                description="Retry loading the current Store’s kiosk configuration."
                action={{ label: "Retry", onClick: () => void load() }}
              />
            )}
          </div>
        </PageSection>
      </PageContainer>
    </AdminUiScope>
  );

  function toggleIntent(intent: KioskConfigurationGarmentIntent) {
    setForm((current) => {
      const hasIntent = current.enabledGarmentIntents.includes(intent);
      const next = hasIntent
        ? current.enabledGarmentIntents.filter((value) => value !== intent)
        : [...current.enabledGarmentIntents, intent];
      return {
        ...current,
        enabledGarmentIntents: next.length > 0 ? next : [intent],
      };
    });
  }
}

function PresentationAssetUploader({
  assets,
  idleMode,
  uploading,
  disabled,
  onUpload,
}: {
  assets: PresentationAssetFormItem[];
  idleMode: KioskIdleMode;
  uploading: boolean;
  disabled: boolean;
  onUpload: (files: FileList) => void;
}) {
  const inputId = "presentation-asset-upload";
  const inputRef = useRef<HTMLInputElement>(null);
  const currentAsset = assets[0] ?? null;
  const currentPreviewUrl = presentationPreviewUrl(currentAsset);
  const currentMediaKind = presentationMediaKind(currentAsset);
  const currentDescription = currentAsset
    ? presentationAssetDescription(currentAsset)
    : "Bundled kiosk video";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={inputId}>Current start screen media</Label>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <UploadIcon size={16} aria-hidden="true" />
          {uploading ? "Uploading" : "Upload / Replace Media"}
        </Button>
        <input
          id={inputId}
          ref={inputRef}
          className="sr-only"
          type="file"
          accept={presentationMediaTypes.join(",")}
          multiple={idleMode === "SLIDESHOW"}
          disabled={disabled}
          onChange={(event) => {
            const files = event.currentTarget.files;
            if (files) {
              onUpload(files);
            }
            event.currentTarget.value = "";
          }}
        />
      </div>
      <div className="max-w-md min-w-0 border-t pt-3">
        <div className="relative aspect-video overflow-hidden rounded-md border bg-muted">
          {currentMediaKind === "video" && currentPreviewUrl ? (
            <video
              key={currentPreviewUrl}
              src={currentPreviewUrl}
              className="size-full object-cover"
              autoPlay
              loop
              muted
              playsInline
              controls
            />
          ) : currentPreviewUrl ? (
            <Image
              src={currentPreviewUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 36rem, 100vw"
              unoptimized
              className="size-full object-cover"
            />
          ) : (
            <DefaultWallpaperPreview />
          )}
        </div>
        <div className="mt-2 min-w-0">
          <div className="truncate text-sm font-medium">
            {currentAsset?.label ?? "SelfX default video"}
          </div>
          <div className="text-xs text-muted-foreground">
            {currentDescription}
          </div>
        </div>
      </div>
    </div>
  );
}

function DefaultWallpaperPreview() {
  return (
    <div className="relative flex size-full overflow-hidden bg-zinc-950 text-white">
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#09090b_0%,#18181b_58%,#7c2d12_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-black/35" />
      <div className="relative flex size-full flex-col justify-end p-5">
        <div className="max-w-[78%]">
          <div className="text-lg font-semibold leading-tight">
            SelfX Virtual Try-On
          </div>
          <div className="mt-1 text-xs text-white/75">
            Find your perfect fit in seconds.
          </div>
          <div className="mt-3 inline-flex rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
            Start Try-On
          </div>
        </div>
      </div>
    </div>
  );
}

function configurationAssets(form: KioskConfigurationForm) {
  if (form.presentationAssets.length === 0) {
    return [
      {
        type: "BUNDLED_IMAGE" as const,
        label: "SelfX default video",
        bundledAssetKey: "selfx-default-kiosk-video",
      },
    ];
  }
  return form.presentationAssets.map((asset) => ({
    type: asset.type,
    label: asset.label,
    ...(asset.url ? { url: asset.url } : {}),
    ...(asset.bundledAssetKey
      ? { bundledAssetKey: asset.bundledAssetKey }
      : {}),
    ...(asset.assetRef ? { assetRef: asset.assetRef } : {}),
    ...(asset.contentType ? { contentType: asset.contentType } : {}),
    ...(asset.sizeBytes ? { sizeBytes: asset.sizeBytes } : {}),
    ...(asset.durationSeconds
      ? { durationSeconds: asset.durationSeconds }
      : {}),
  }));
}

function defaultConfigForm(): KioskConfigurationForm {
  return {
    idleMode: "STATIC",
    slideDurationSeconds: 6,
    title: "SelfX Virtual Try-On",
    subtitle: "Find your perfect fit in seconds.",
    ctaLabel: "Start Try-On",
    countdownSeconds: 5,
    soundEnabled: true,
    soundProfile: "SELFX_SIGNATURE",
    guidanceAudioEnabled: false,
    enabledGarmentIntents: ["TOP", "BOTTOM", "FULL_OUTFIT"],
    multiGarmentSelectionEnabled: true,
    maxTryOnPicks: 5,
    sessionIdleTimeoutSeconds: 120,
    presentationAssets: [],
  };
}

function formFromConfiguration(
  configuration: KioskConfiguration,
): KioskConfigurationForm {
  return {
    idleMode: configuration.display.idleMode,
    slideDurationSeconds: configuration.display.slideDurationSeconds,
    title: configuration.display.title ?? "",
    subtitle: configuration.display.subtitle ?? "",
    ctaLabel: configuration.display.ctaLabel,
    countdownSeconds: configuration.capture.countdownSeconds,
    soundEnabled: configuration.capture.soundEnabled,
    soundProfile: configuration.capture.soundProfile,
    guidanceAudioEnabled: configuration.capture.guidanceAudioEnabled,
    enabledGarmentIntents: configuration.experience.enabledGarmentIntents,
    multiGarmentSelectionEnabled:
      configuration.experience.multiGarmentSelectionEnabled ?? true,
    maxTryOnPicks: configuration.experience.maxTryOnPicks ?? 5,
    sessionIdleTimeoutSeconds:
      configuration.experience.sessionIdleTimeoutSeconds,
    presentationAssets: configuration.display.assets.map((asset) => ({
      id: asset.id,
      type: asset.type,
      label: asset.label,
      url: asset.url,
      bundledAssetKey: asset.bundledAssetKey,
      assetRef: asset.assetRef,
      contentType: asset.contentType,
      sizeBytes: asset.sizeBytes,
      durationSeconds: asset.durationSeconds,
    })),
  };
}

function validateConfigurationForm(
  form: KioskConfigurationForm,
): string | null {
  if (
    !Number.isInteger(form.slideDurationSeconds) ||
    form.slideDurationSeconds < 3 ||
    form.slideDurationSeconds > 60
  ) {
    return "Slide duration must be between 3 and 60 seconds.";
  }
  if (form.presentationAssets.length > 12) {
    return "Presentation assets are limited to 12 media files.";
  }
  if (
    !Number.isInteger(form.maxTryOnPicks) ||
    form.maxTryOnPicks < 1 ||
    form.maxTryOnPicks > 20
  ) {
    return "Max Try-On picks must be between 1 and 20.";
  }
  if (form.idleMode === "SLIDESHOW" && form.presentationAssets.length < 2) {
    return "Slideshow mode requires at least two presentation media files.";
  }
  return null;
}

function videoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      const duration = Math.ceil(video.duration);
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("Video duration could not be read."));
        return;
      }
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Video duration could not be read."));
    };
    video.src = objectUrl;
  });
}

function formatFileSize(sizeBytes?: number | null): string {
  if (!sizeBytes) {
    return "Uploaded media";
  }
  if (sizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedPresentationFile(
  file: File,
  limits: { maxImageBytes: number; maxVideoBytes: number },
): boolean {
  if (presentationImageTypes.includes(file.type)) {
    return file.size <= limits.maxImageBytes;
  }
  if (presentationVideoTypes.includes(file.type)) {
    return file.size <= limits.maxVideoBytes;
  }
  return false;
}

function presentationMediaKind(
  asset: PresentationAssetFormItem | null,
): "image" | "video" {
  if (!asset) {
    return "video";
  }
  return asset.bundledAssetKey === "selfx-default-kiosk-video" ||
    asset.contentType?.startsWith("video/")
    ? "video"
    : "image";
}

function presentationPreviewUrl(
  asset: PresentationAssetFormItem | null,
): string {
  if (!asset) {
    return bundledDefaultVideoUrl;
  }
  if (asset.url) {
    return asset.url;
  }
  if (asset.bundledAssetKey === "selfx-default-kiosk-video") {
    return bundledDefaultVideoUrl;
  }
  return "";
}

function presentationAssetDescription(
  asset: PresentationAssetFormItem,
): string {
  if (asset.bundledAssetKey === "selfx-default-kiosk-video") {
    return "Bundled kiosk video";
  }
  if (asset.type === "BUNDLED_IMAGE") {
    return "Bundled kiosk image";
  }
  if (asset.contentType?.startsWith("video/")) {
    return "Hosted video";
  }
  if (asset.type === "REMOTE_IMAGE") {
    return "Hosted image";
  }
  return formatFileSize(asset.sizeBytes);
}

function localPresentationAssetId(): string {
  return `asset-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

function profileLabel(profile: KioskConfigurationSoundProfile): string {
  return profile
    .toLowerCase()
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function intentLabel(intent: KioskConfigurationGarmentIntent): string {
  return intent === "FULL_OUTFIT"
    ? "Full Outfit"
    : intent[0] + intent.slice(1).toLowerCase();
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  return "The kiosk request could not be completed.";
}
