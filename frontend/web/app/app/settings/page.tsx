"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  CameraIcon,
  CheckCircleIcon,
  CoinsIcon,
  ImageIcon,
  LoaderCircleIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShirtIcon,
  TimerIcon,
  VideoIcon,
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
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@selfx/ui";

import { platformCurrencyOptions } from "@/components/product-form-controls";
import { SafeApiError } from "@/lib/api";
import {
  getLoginPageSettings,
  getPlatformMediaUploadSettings,
  getPlatformVirtualTryOnSettings,
  updateLoginPageSettings,
  updatePlatformMediaUploadSettings,
  updatePlatformVirtualTryOnSettings,
  type LoginPageMediaType,
  type LoginPageSettings,
  type PlatformMediaUploadSettings,
  type PlatformVirtualTryOnSettings,
} from "@/lib/platform-settings";
import { useSession } from "@/lib/session";
import { getCurrentPlatformAccess } from "@/lib/access-control";
import { BrandingLogoEditor } from "@/components/branding-logo-editor";
import styles from "./settings.module.css";

export default function SettingsPage() {
  const session = useSession();
  const accessToken =
    session.status === "authenticated" ? session.accessToken : null;
  const [canBrand, setCanBrand] = useState(false);
  useEffect(() => {
    let active = true;
    setCanBrand(false);
    if (accessToken)
      void getCurrentPlatformAccess(accessToken)
        .then((access) => {
          if (active) setCanBrand(access.isSuperadmin);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken]);
  const [settings, setSettings] = useState<PlatformVirtualTryOnSettings | null>(
    null,
  );
  const [mediaSettings, setMediaSettings] =
    useState<PlatformMediaUploadSettings | null>(null);
  const [loginSettings, setLoginSettings] = useState<LoginPageSettings | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [customSessionDurationSelected, setCustomSessionDurationSelected] =
    useState(false);
  const [customSessionDurationDraft, setCustomSessionDurationDraft] =
    useState("");
  const [activeTab, setActiveTab] = useState("platform");
  const controlsDisabled = loading || saving;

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
    setError(null);
    setSuccessMessage(null);
    try {
      const [nextSettings, nextLoginSettings, nextMediaSettings] =
        await Promise.all([
          getPlatformVirtualTryOnSettings(accessToken),
          getLoginPageSettings(accessToken),
          getPlatformMediaUploadSettings(accessToken),
        ]);
      setSettings(nextSettings);
      setCustomSessionDurationDraft(
        String(nextSettings.liveTryOnSessionDurationSeconds),
      );
      setLoginSettings(nextLoginSettings);
      setMediaSettings(nextMediaSettings);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setGarmentPreviewEnabled(enabled: boolean) {
    if (!accessToken || !settings || controlsDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      setSettings(
        await updatePlatformVirtualTryOnSettings(accessToken, {
          garmentPreviewEnabled: enabled,
        }),
      );
      setSuccessMessage("Platform settings saved.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function setDefaultCurrency(defaultCurrency: string) {
    if (!accessToken || !settings || controlsDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      setSettings(
        await updatePlatformVirtualTryOnSettings(accessToken, {
          defaultCurrency,
        }),
      );
      setSuccessMessage("Default currency saved.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function setLiveTryOnSessionDuration(
    liveTryOnSessionDurationSeconds: number,
  ) {
    if (!accessToken || !settings || controlsDisabled) return;
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      setSettings(
        await updatePlatformVirtualTryOnSettings(accessToken, {
          liveTryOnSessionDurationSeconds,
        }),
      );
      setCustomSessionDurationDraft(String(liveTryOnSessionDurationSeconds));
      setSuccessMessage("Live Try-On session limit saved.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function saveLoginSettings() {
    if (!accessToken || !loginSettings || controlsDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      setLoginSettings(
        await updateLoginPageSettings(accessToken, loginSettings),
      );
      setSuccessMessage("Login page saved.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  async function saveMediaSettings(
    input: Pick<
      PlatformMediaUploadSettings,
      "captureImageMaxMb" | "presentationImageMaxMb" | "presentationVideoMaxMb"
    >,
  ) {
    if (!accessToken || !mediaSettings || controlsDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      setMediaSettings(
        await updatePlatformMediaUploadSettings(accessToken, input),
      );
      setSuccessMessage("Media upload limits saved.");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  }

  function updateLoginDraft(input: Partial<LoginPageSettings>) {
    setLoginSettings((current) =>
      current ? { ...current, ...input } : current,
    );
  }

  return (
    <AdminUiScope>
      <PageContainer>
        <PageHeader
          title="General Settings"
          description="Platform-wide SelfX controls and defaults."
        />

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            if (typeof value === "string") setActiveTab(value);
          }}
        >
          <div className={styles.tabBar}>
            <TabsList
              aria-label="General Settings sections"
              className={styles.tabList}
            >
              <TabsTrigger value="platform" className={styles.tabTrigger}>
                Platform Settings
              </TabsTrigger>
              <TabsTrigger value="login" className={styles.tabTrigger}>
                Login Page
              </TabsTrigger>
            </TabsList>
            <div className={styles.tabActions}>
              {activeTab === "platform" ? (
                <span className="text-sm text-muted-foreground">
                  Changes save immediately
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={controlsDisabled}
                onClick={() => void load()}
              >
                <RefreshCwIcon aria-hidden="true" />
                Refresh
              </Button>
            </div>
          </div>

          {saving || successMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3 text-sm"
            >
              {saving ? (
                <LoaderCircleIcon
                  size={18}
                  aria-hidden="true"
                  className="selfx-dialog-spinner shrink-0"
                />
              ) : (
                <CheckCircleIcon
                  size={18}
                  aria-hidden="true"
                  className="shrink-0"
                />
              )}
              {saving ? "Saving settings…" : successMessage}
            </div>
          ) : null}

          {error ? (
            <PageSection>
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
              >
                <ShieldAlertIcon
                  size={18}
                  aria-hidden="true"
                  className="shrink-0"
                />
                {error}
              </div>
            </PageSection>
          ) : null}

          {loading ? (
            <PageSection>
              <LoadingState label="Loading Platform settings" />
            </PageSection>
          ) : !settings || !mediaSettings || !loginSettings ? (
            <PageSection>
              <ErrorState
                title="Settings unavailable"
                description="Use Refresh to load the Platform settings again."
              />
            </PageSection>
          ) : (
            <>
              <TabsContent value="platform" className={styles.tabContent}>
                {accessToken && canBrand && (
                  <div className={styles.platformLogo}>
                    <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm" aria-label="Platform branding">
                      <div><h2 className="text-xl font-semibold">Platform branding</h2><p className="text-sm text-muted-foreground">Used across SelfX unless a Store has its own branding.</p></div>
                      <div className="grid gap-4 lg:grid-cols-2">
                        <BrandingLogoEditor accessToken={accessToken} />
                        <BrandingLogoEditor accessToken={accessToken} kind="favicon" />
                      </div>
                    </section>
                  </div>
                )}
                <div className={styles.platformGrid}>
                  <PageSection>
                    <section
                      aria-labelledby="try-on-settings"
                      className={styles.card}
                    >
                      <div className={styles.cardHeading}>
                        <div className={styles.headingIcon}>
                          <ShirtIcon aria-hidden="true" />
                        </div>
                        <div>
                          <h2
                            id="try-on-settings"
                            className="text-xl font-semibold"
                          >
                            Virtual Try-On
                          </h2>
                          <p className="text-sm text-muted-foreground">
                            Global controls for SelfX Virtual Try-On behavior.
                          </p>
                        </div>
                      </div>
                      <div className={styles.cardRows}>
                        <div className={styles.settingRow}>
                          <ImageIcon
                            aria-hidden="true"
                            className={styles.rowIcon}
                          />
                          <div className={styles.rowCopy}>
                            <span className="block font-medium">
                              Captured Garment Preview
                            </span>
                            <span className="block text-sm text-muted-foreground">
                              Allow garment extraction previews across all
                              Stores.
                            </span>
                          </div>
                          <Switch
                            id="garment-preview"
                            aria-label="Captured Garment Preview"
                            checked={settings.garmentPreviewEnabled}
                            disabled={controlsDisabled}
                            onCheckedChange={(checked) =>
                              void setGarmentPreviewEnabled(checked)
                            }
                          />
                        </div>
                        <div className={styles.settingRow}>
                          <CoinsIcon
                            aria-hidden="true"
                            className={styles.rowIcon}
                          />
                          <div className={styles.rowCopy}>
                            <Label htmlFor="default-currency">
                              Default Currency
                            </Label>
                            <div className="text-sm text-muted-foreground">
                              Store and platform catalog pricing.
                            </div>
                          </div>
                          <SelectMenu
                            id="default-currency"
                            disabled={controlsDisabled}
                            ariaLabel="Select default currency"
                            value={settings.defaultCurrency}
                            options={platformCurrencyOptions}
                            onChange={(value) => void setDefaultCurrency(value)}
                          />
                        </div>
                        <div className={styles.settingRow}>
                          <TimerIcon
                            aria-hidden="true"
                            className={styles.rowIcon}
                          />
                          <div className={styles.rowCopy}>
                            <Label htmlFor="live-try-on-session-limit">
                              Live Try-On session limit
                            </Label>
                            <div className="text-sm text-muted-foreground">
                              Custom values: 10–120 seconds.
                            </div>
                          </div>
                          <div className={styles.durationControls}>
                            <SelectMenu
                              id="live-try-on-session-limit"
                              disabled={controlsDisabled}
                              ariaLabel="Live Try-On session limit"
                              value={
                                [20, 30, 60].includes(
                                  settings.liveTryOnSessionDurationSeconds,
                                ) && !customSessionDurationSelected
                                  ? String(
                                      settings.liveTryOnSessionDurationSeconds,
                                    )
                                  : "custom"
                              }
                              options={[
                                { value: "20", label: "20 seconds" },
                                { value: "30", label: "30 seconds" },
                                { value: "60", label: "60 seconds" },
                                { value: "custom", label: "Custom" },
                              ]}
                              onChange={(value) => {
                                if (value === "custom") {
                                  setCustomSessionDurationSelected(true);
                                  setCustomSessionDurationDraft(
                                    String(
                                      settings.liveTryOnSessionDurationSeconds,
                                    ),
                                  );
                                } else {
                                  setCustomSessionDurationSelected(false);
                                  void setLiveTryOnSessionDuration(
                                    Number(value),
                                  );
                                }
                              }}
                            />
                            {(customSessionDurationSelected ||
                              ![20, 30, 60].includes(
                                settings.liveTryOnSessionDurationSeconds,
                              )) && (
                              <Input
                                aria-label="Custom session duration in seconds"
                                type="number"
                                min={10}
                                max={120}
                                step={1}
                                value={customSessionDurationDraft}
                                disabled={controlsDisabled}
                                onChange={(event) =>
                                  setCustomSessionDurationDraft(
                                    event.target.value,
                                  )
                                }
                                onBlur={(event) => {
                                  const seconds = Number(event.target.value);
                                  if (
                                    Number.isInteger(seconds) &&
                                    seconds >= 10 &&
                                    seconds <= 120
                                  ) {
                                    void setLiveTryOnSessionDuration(seconds);
                                  } else {
                                    setCustomSessionDurationDraft(
                                      String(
                                        settings.liveTryOnSessionDurationSeconds,
                                      ),
                                    );
                                  }
                                }}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    </section>
                  </PageSection>

                  <PageSection>
                    <section
                      aria-labelledby="media-settings"
                      className={styles.card}
                    >
                      <div className={styles.cardHeading}>
                        <div className={styles.headingIcon}>
                          <ImageIcon aria-hidden="true" />
                        </div>
                        <div>
                          <h2
                            id="media-settings"
                            className="text-xl font-semibold"
                          >
                            Media Upload Limits
                          </h2>
                          <p className="text-sm text-muted-foreground">
                            Active platform limits for kiosk capture and managed
                            media.
                          </p>
                        </div>
                      </div>
                      <div className={styles.limits}>
                        <LimitSelect
                          icon={<CameraIcon aria-hidden="true" />}
                          title="Live capture images"
                          description={`Person and garment captures sent from kiosk apps. Server ceiling ${formatMb(mediaSettings.imageHardMaxBytes)}.`}
                          value={mediaSettings.captureImageMaxMb}
                          options={imageLimitOptions}
                          disabled={controlsDisabled}
                          onChange={(captureImageMaxMb) =>
                            void saveMediaSettings({
                              captureImageMaxMb,
                              presentationImageMaxMb:
                                mediaSettings.presentationImageMaxMb,
                              presentationVideoMaxMb:
                                mediaSettings.presentationVideoMaxMb,
                            })
                          }
                        />
                        <LimitSelect
                          icon={<ImageIcon aria-hidden="true" />}
                          title="Presentation images"
                          description={`Managed start-screen images for kiosks. Server ceiling ${formatMb(mediaSettings.imageHardMaxBytes)}.`}
                          value={mediaSettings.presentationImageMaxMb}
                          options={imageLimitOptions}
                          disabled={controlsDisabled}
                          onChange={(presentationImageMaxMb) =>
                            void saveMediaSettings({
                              captureImageMaxMb:
                                mediaSettings.captureImageMaxMb,
                              presentationImageMaxMb,
                              presentationVideoMaxMb:
                                mediaSettings.presentationVideoMaxMb,
                            })
                          }
                        />
                        <LimitSelect
                          icon={<VideoIcon aria-hidden="true" />}
                          title="Presentation videos"
                          description={`Managed start-screen MP4 videos for kiosks. Server ceiling ${formatMb(mediaSettings.videoHardMaxBytes)}.`}
                          value={mediaSettings.presentationVideoMaxMb}
                          options={videoLimitOptions}
                          disabled={controlsDisabled}
                          onChange={(presentationVideoMaxMb) =>
                            void saveMediaSettings({
                              captureImageMaxMb:
                                mediaSettings.captureImageMaxMb,
                              presentationImageMaxMb:
                                mediaSettings.presentationImageMaxMb,
                              presentationVideoMaxMb,
                            })
                          }
                        />
                      </div>
                    </section>
                  </PageSection>
                </div>
              </TabsContent>

              <TabsContent value="login" className={styles.tabContent}>
                <section
                  aria-labelledby="login-settings"
                  className={styles.loginSettings}
                >
                  <h2 id="login-settings" className="sr-only">
                    Login Page
                  </h2>
                  <div className={styles.loginGrid}>
                    <div className={styles.loginCard}>
                      <h3 className={styles.loginCardTitle}>Login media</h3>
                      <div className={styles.loginCardBody}>
                        <div className={styles.loginMediaPreview}>
                          <span className="text-sm font-medium">
                            Login page media preview
                          </span>
                          <div className={styles.loginMediaPreviewFrame}>
                            {loginSettings.mediaUrl.trim() ? (
                              loginSettings.mediaType === "VIDEO" ? (
                                <video
                                  key={`${loginSettings.mediaType}:${loginSettings.mediaUrl}:${loginSettings.mediaPosterUrl ?? ""}`}
                                  aria-label="Login page video preview"
                                  src={loginSettings.mediaUrl}
                                  poster={
                                    loginSettings.mediaPosterUrl ?? undefined
                                  }
                                  controls
                                  playsInline
                                  muted={loginSettings.mediaMuted !== false}
                                  preload="metadata"
                                />
                              ) : (
                                <img
                                  key={`${loginSettings.mediaType}:${loginSettings.mediaUrl}`}
                                  src={loginSettings.mediaUrl}
                                  alt="Login page media preview"
                                />
                              )
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                Enter a media URL to preview the login page
                                media.
                              </p>
                            )}
                          </div>
                        </div>
                        <div className={styles.loginMediaControls}>
                          <div className={styles.mediaFields}>
                            <div className="flex flex-col gap-2 text-sm">
                              <Label htmlFor="login-media-type">
                                Media Type
                              </Label>
                              <SelectMenu
                                id="login-media-type"
                                disabled={controlsDisabled}
                                ariaLabel="Select login page media type"
                                value={loginSettings.mediaType}
                                options={loginMediaTypeOptions}
                                onChange={(value) =>
                                  updateLoginDraft({ mediaType: value })
                                }
                              />
                            </div>
                            <label className="flex flex-col gap-2 text-sm">
                              <span>Media URL</span>
                              <Input
                                disabled={controlsDisabled}
                                type="text"
                                value={loginSettings.mediaUrl}
                                maxLength={2048}
                                placeholder="/kiosk/default-start-screen.mp4"
                                onChange={(event) =>
                                  updateLoginDraft({
                                    mediaUrl: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label className="flex flex-col gap-2 text-sm">
                              <span>Video Poster URL</span>
                              <Input
                                disabled={controlsDisabled}
                                type="text"
                                value={loginSettings.mediaPosterUrl ?? ""}
                                maxLength={2048}
                                placeholder="Optional poster image for video"
                                onChange={(event) =>
                                  updateLoginDraft({
                                    mediaPosterUrl: event.target.value || null,
                                  })
                                }
                              />
                            </label>
                          </div>
                          <div className={styles.soundRow}>
                            <Switch
                              id="login-video-sound"
                              aria-label="Login Video Sound"
                              checked={loginSettings.mediaMuted === false}
                              disabled={
                                controlsDisabled ||
                                loginSettings.mediaType !== "VIDEO"
                              }
                              onCheckedChange={(checked) =>
                                updateLoginDraft({ mediaMuted: !checked })
                              }
                            />
                            <div className="block leading-6">
                              <span className="block font-medium">
                                Login Video Sound
                              </span>
                              <span className="block text-muted-foreground">
                                Keep off for reliable autoplay.
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className={styles.loginCard}>
                      <h3 className={styles.loginCardTitle}>Login content</h3>
                      <div className={styles.loginCardBody}>
                        <div className={styles.loginContentFields}>
                          <label className="flex flex-col gap-2 text-sm">
                            <span>Eyebrow</span>
                            <Input
                              disabled={controlsDisabled}
                              type="text"
                              value={loginSettings.eyebrow}
                              maxLength={80}
                              onChange={(event) =>
                                updateLoginDraft({
                                  eyebrow: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="flex flex-col gap-2 text-sm">
                            <span>Headline</span>
                            <Input
                              disabled={controlsDisabled}
                              type="text"
                              value={loginSettings.headline}
                              maxLength={120}
                              onChange={(event) =>
                                updateLoginDraft({
                                  headline: event.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                        <label className="flex flex-col gap-2 text-sm">
                          <span>Body</span>
                          <Textarea
                            disabled={controlsDisabled}
                            value={loginSettings.body}
                            maxLength={260}
                            rows={4}
                            onChange={(event) =>
                              updateLoginDraft({ body: event.target.value })
                            }
                          />
                        </label>
                        <div className={styles.pairedFields}>
                          {loginSettings.cards
                            .slice(0, 2)
                            .map((card, index) => (
                              <fieldset
                                key={index}
                                className="min-w-0 space-y-3 border-l pl-4"
                              >
                                <legend className="text-sm font-medium">
                                  Feature Card {index + 1}
                                </legend>
                                <Label htmlFor={`login-card-${index}-title`}>
                                  Title
                                </Label>
                                <Input
                                  disabled={controlsDisabled}
                                  type="text"
                                  id={`login-card-${index}-title`}
                                  aria-label={`Feature card ${index + 1} title`}
                                  value={card.title}
                                  maxLength={48}
                                  onChange={(event) =>
                                    updateLoginDraft({
                                      cards: loginSettings.cards.map(
                                        (entry, cardIndex) =>
                                          cardIndex === index
                                            ? {
                                                ...entry,
                                                title: event.target.value,
                                              }
                                            : entry,
                                      ),
                                    })
                                  }
                                />
                                <Label
                                  htmlFor={`login-card-${index}-description`}
                                >
                                  Description
                                </Label>
                                <Textarea
                                  disabled={controlsDisabled}
                                  id={`login-card-${index}-description`}
                                  aria-label={`Feature card ${index + 1} description`}
                                  value={card.description}
                                  maxLength={120}
                                  rows={3}
                                  onChange={(event) =>
                                    updateLoginDraft({
                                      cards: loginSettings.cards.map(
                                        (entry, cardIndex) =>
                                          cardIndex === index
                                            ? {
                                                ...entry,
                                                description: event.target.value,
                                              }
                                            : entry,
                                      ),
                                    })
                                  }
                                />
                              </fieldset>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.saveBar}>
                    <span className="text-sm text-muted-foreground">
                      Edits apply when saved.
                    </span>
                    <Button
                      type="button"
                      disabled={controlsDisabled}
                      aria-busy={saving}
                      onClick={() => void saveLoginSettings()}
                    >
                      {saving ? (
                        <LoaderCircleIcon
                          aria-hidden="true"
                          className="selfx-dialog-spinner"
                        />
                      ) : null}
                      {saving ? "Saving…" : "Save Login Page"}
                    </Button>
                  </div>
                </section>
              </TabsContent>
            </>
          )}
        </Tabs>
      </PageContainer>
    </AdminUiScope>
  );
}

const loginMediaTypeOptions: Array<{
  value: LoginPageMediaType;
  label: string;
}> = [
  { value: "VIDEO", label: "Video" },
  { value: "IMAGE", label: "Image" },
  { value: "GIF", label: "GIF" },
];

const imageLimitOptions = ["10", "12", "15", "25", "50"].map((value) => ({
  value,
  label: `${value} MB`,
}));

const videoLimitOptions = ["50", "80", "100", "150"].map((value) => ({
  value,
  label: `${value} MB`,
}));

function LimitSelect({
  icon,
  title,
  description,
  value,
  options,
  disabled,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  value: number;
  options: Array<{ value: string; label: string }>;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className={styles.row}>
      <span className={styles.rowIcon}>{icon}</span>
      <div className={styles.rowCopy}>
        <div className="font-medium">{title}</div>
        <div className="mt-1 text-sm text-muted-foreground">{description}</div>
      </div>
      <SelectMenu
        disabled={disabled}
        ariaLabel={`Select ${title.toLowerCase()} limit`}
        value={String(value)}
        options={options}
        onChange={(nextValue) => {
          if (!disabled) {
            onChange(Number(nextValue));
          }
        }}
      />
    </div>
  );
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function messageFor(caught: unknown): string {
  if (caught instanceof SafeApiError) {
    return caught.message;
  }
  return "Platform settings could not be loaded.";
}
