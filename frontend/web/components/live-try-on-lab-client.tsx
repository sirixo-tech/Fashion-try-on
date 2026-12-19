"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CameraIcon,
  CheckCircle2Icon,
  DownloadIcon,
  LoaderCircleIcon,
  RefreshCwIcon,
  ShirtIcon,
  SquareIcon,
  UploadIcon,
  VideoIcon,
} from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SelectMenu,
} from "@selfx/ui";

import {
  createLiveTryOnLabSession,
  getLiveTryOnLabSettings,
} from "@/lib/try-on-lab-api";
import { useSession } from "@/lib/session";
import styles from "./live-try-on-lab.module.css";

type MirrorConnection = {
  disconnect: () => Promise<unknown>;
  set: (update: { referenceImage: File }) => Promise<unknown>;
};

type MirrorClient = {
  connect: (
    stream: MediaStream,
    options: {
      capability: "tryon";
      referenceImage: File;
      onRemoteStream: (stream: MediaStream) => void;
      signal?: AbortSignal;
    },
  ) => Promise<MirrorConnection>;
};

type MirrorSdk = {
  createMirrorClient: (options: {
    sessionProvider: (input: {
      capability: string;
      queue: boolean;
    }) => Promise<Record<string, unknown>>;
    onQueue: (queue: { position: number; status: string }) => void;
    onError: (error: unknown) => void;
  }) => MirrorClient;
  prepareMirrorRuntime: () => Promise<unknown>;
};

type CameraOption = { value: string; label: string };

const mirrorSdkUrl = "https://api.ikawn.com/sdk/mirror.js";

export function LiveTryOnLabClient() {
  const session = useSession();
  const [sessionDurationSeconds, setSessionDurationSeconds] = useState<
    number | null
  >(null);
  const [garment, setGarment] = useState<File | null>(null);
  const [garmentUrl, setGarmentUrl] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [cameraStatus, setCameraStatus] = useState<
    "opening" | "ready" | "error"
  >("opening");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [state, setState] = useState<
    "idle" | "connecting" | "live" | "ending" | "ended"
  >("idle");
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recordingUnavailable, setRecordingUnavailable] = useState(false);
  const [recordedSession, setRecordedSession] = useState<Blob | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const garmentInputRef = useRef<HTMLInputElement>(null);
  const cameraPreviewRef = useRef<HTMLVideoElement>(null);
  const outputVideoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraRequestIdRef = useRef(0);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const connectionRef = useRef<MirrorConnection | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const endRequestedRef = useRef(false);
  const endSessionRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!session.accessToken) return;
    let active = true;
    void getLiveTryOnLabSettings(session.accessToken)
      .then((settings) => {
        if (active) {
          setSessionDurationSeconds(settings.sessionDurationSeconds);
          setSecondsLeft(settings.sessionDurationSeconds);
        }
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load Live Try-On settings.",
          );
      });
    return () => {
      active = false;
    };
  }, [session.accessToken]);

  useEffect(() => {
    if (!recordedSession) {
      setDownloadUrl(null);
      return;
    }
    const url = URL.createObjectURL(recordedSession);
    setDownloadUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordedSession]);

  useEffect(() => {
    if (!garment) {
      setGarmentUrl(null);
      return;
    }
    const url = URL.createObjectURL(garment);
    setGarmentUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [garment]);

  const stopTracks = useCallback((stream: MediaStream | null) => {
    stream?.getTracks().forEach((track) => track.stop());
  }, []);

  const refreshCameras = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const inputs = (await navigator.mediaDevices.enumerateDevices())
      .filter((device) => device.kind === "videoinput")
      .map((device, index) => ({
        value: device.deviceId,
        label: device.label || `Camera ${index + 1}`,
      }));
    setCameras(inputs);
    setCameraId((current) =>
      current && inputs.some((input) => input.value === current)
        ? current
        : (inputs[0]?.value ?? ""),
    );
  }, []);

  const openCamera = useCallback(
    async (deviceId?: string) => {
      const requestId = ++cameraRequestIdRef.current;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus("error");
        setCameraError(
          "Camera access needs HTTPS or localhost in a supported browser.",
        );
        return;
      }
      setCameraStatus("opening");
      setCameraError(null);
      try {
        const video = {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          width: { ideal: 1280 },
          height: { ideal: 720 },
          aspectRatio: { ideal: 16 / 9 },
          resizeMode: "none",
        };
        const stream = await navigator.mediaDevices.getUserMedia({
          video,
          audio: false,
        });
        if (requestId !== cameraRequestIdRef.current) {
          stopTracks(stream);
          return;
        }
        const previous = cameraStreamRef.current;
        if (cameraPreviewRef.current) {
          cameraPreviewRef.current.srcObject = stream;
          try {
            await cameraPreviewRef.current.play();
          } catch (caught) {
            cameraPreviewRef.current.srcObject = previous;
            stopTracks(stream);
            throw caught;
          }
        }
        if (requestId !== cameraRequestIdRef.current) {
          if (cameraPreviewRef.current?.srcObject === stream)
            cameraPreviewRef.current.srcObject = cameraStreamRef.current;
          stopTracks(stream);
          return;
        }
        cameraStreamRef.current = stream;
        stopTracks(previous);
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
          if (cameraStreamRef.current !== stream) return;
          cameraStreamRef.current = null;
          setCameraStatus("error");
          setCameraError("The camera disconnected. Choose a camera or retry.");
          void refreshCameras().catch(() => {});
        });
        const activeId = stream.getVideoTracks()[0]?.getSettings().deviceId;
        if (activeId || deviceId) setCameraId(activeId || deviceId || "");
        setCameraStatus("ready");
        void refreshCameras().catch(() => {});
      } catch (caught) {
        if (requestId !== cameraRequestIdRef.current) return;
        setCameraStatus(cameraStreamRef.current ? "ready" : "error");
        setCameraError(
          caught instanceof DOMException && caught.name === "NotAllowedError"
            ? "Camera access was denied. Allow camera access in your browser, then retry."
            : "Could not open the camera. Choose another camera or retry.",
        );
      }
    },
    [refreshCameras, stopTracks],
  );

  useEffect(() => {
    const start = window.setTimeout(() => void openCamera(), 0);
    return () => window.clearTimeout(start);
  }, [openCamera]);

  useEffect(() => {
    navigator.mediaDevices?.addEventListener?.("devicechange", refreshCameras);
    return () =>
      navigator.mediaDevices?.removeEventListener?.(
        "devicechange",
        refreshCameras,
      );
  }, [refreshCameras]);

  const finishRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder) {
      setRecordingUnavailable(true);
      return;
    }
    if (recorder.state === "inactive") {
      const chunks = chunksRef.current;
      chunksRef.current = [];
      recorderRef.current = null;
      if (chunks.length) {
        const blob = new Blob(chunks, {
          type: recorder.mimeType || "video/webm",
        });
        if (blob.size) setRecordedSession(blob);
        else setRecordingUnavailable(true);
      } else {
        setRecordingUnavailable(true);
      }
      return;
    }
    const recording = new Promise<Blob | null>((resolve) => {
      recorder.addEventListener(
        "stop",
        () => {
          const chunks = chunksRef.current;
          chunksRef.current = [];
          recorderRef.current = null;
          resolve(
            chunks.length
              ? new Blob(chunks, { type: recorder.mimeType || "video/webm" })
              : null,
          );
        },
        { once: true },
      );
    });
    recorder.stop();
    const blob = await recording;
    if (blob?.size) setRecordedSession(blob);
    else setRecordingUnavailable(true);
  }, []);

  const endSession = useCallback(async () => {
    if (endRequestedRef.current) return;
    endRequestedRef.current = true;
    setState("ending");
    abortControllerRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      await connectionRef.current?.disconnect();
    } catch {
      setError(
        "The session could not be confirmed as ended. Close this page if the stream remains active.",
      );
    } finally {
      connectionRef.current = null;
      abortControllerRef.current = null;
      await finishRecording();
      stopTracks(remoteStreamRef.current);
      remoteStreamRef.current = null;
      if (outputVideoRef.current) outputVideoRef.current.srcObject = null;
      setQueuePosition(null);
      setState("ended");
      if (
        !cameraStreamRef.current
          ?.getVideoTracks()
          .some((track) => track.readyState === "live")
      )
        void openCamera(cameraId || undefined);
    }
  }, [cameraId, finishRecording, openCamera, stopTracks]);
  endSessionRef.current = endSession;

  useEffect(() => {
    return () => {
      cameraRequestIdRef.current += 1;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      void connectionRef.current?.disconnect();
      const camera = cameraStreamRef.current;
      cameraStreamRef.current = null;
      stopTracks(camera);
      stopTracks(remoteStreamRef.current);
      if (recorderRef.current?.state === "recording")
        recorderRef.current.stop();
    };
  }, [stopTracks]);

  useEffect(() => {
    void refreshCameras().catch(() => {});
  }, [refreshCameras]);

  const startRecording = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") {
      setRecordingUnavailable(true);
      return;
    }
    const mimeType = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) {
      setRecordingUnavailable(true);
      return;
    }
    try {
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setRecordingUnavailable(false);
    } catch {
      setRecordingUnavailable(true);
    }
  }, []);

  async function startSession() {
    if (
      !session.accessToken ||
      !garment ||
      cameraStatus !== "ready" ||
      sessionDurationSeconds === null ||
      state === "connecting" ||
      state === "live" ||
      state === "ending"
    )
      return;
    const camera = cameraStreamRef.current;
    if (
      !camera?.getVideoTracks().some((track) => track.readyState === "live")
    ) {
      setCameraStatus("error");
      setCameraError("The camera disconnected. Choose a camera or retry.");
      return;
    }
    setError(null);
    setRecordedSession(null);
    setRecordingUnavailable(false);
    setQueuePosition(null);
    setState("connecting");
    endRequestedRef.current = false;

    try {
      const sdk = (await import(
        /* webpackIgnore: true */ mirrorSdkUrl
      )) as MirrorSdk;
      await sdk.prepareMirrorRuntime();
      const requestKey = crypto.randomUUID();
      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      const mirror = sdk.createMirrorClient({
        sessionProvider: ({ capability, queue }) => {
          if (capability !== "tryon")
            throw new Error("Only garment try-on is supported in this lab.");
          return createLiveTryOnLabSession(
            session.accessToken!,
            requestKey,
            queue,
          );
        },
        onQueue: ({ position }) =>
          setQueuePosition(position > 0 ? position : null),
        onError: (caught) =>
          setError(
            caught instanceof Error
              ? caught.message
              : "The live session encountered an error.",
          ),
      });
      setSecondsLeft(sessionDurationSeconds);
      const connection = await mirror.connect(camera, {
        capability: "tryon",
        referenceImage: garment,
        signal: abortController.signal,
        onRemoteStream: (stream) => {
          if (endRequestedRef.current || remoteStreamRef.current) return;
          remoteStreamRef.current = stream;
          if (outputVideoRef.current) {
            outputVideoRef.current.srcObject = stream;
            void outputVideoRef.current.play().catch(() => {
              setError("Select Play on the video to view the live result.");
            });
          }
          startRecording(stream);
          const endAt = Date.now() + sessionDurationSeconds * 1000;
          timerRef.current = window.setInterval(() => {
            const remaining = Math.max(
              0,
              Math.ceil((endAt - Date.now()) / 1000),
            );
            setSecondsLeft(remaining);
            if (remaining === 0) void endSessionRef.current();
          }, 250);
          setQueuePosition(null);
          setState("live");
        },
      });
      connectionRef.current = connection;
      abortControllerRef.current = null;
      if (endRequestedRef.current) await connection.disconnect();
    } catch (caught) {
      abortControllerRef.current = null;
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (endRequestedRef.current) return;
      if (recorderRef.current) await finishRecording();
      setQueuePosition(null);
      setState("idle");
      if (
        !cameraStreamRef.current
          ?.getVideoTracks()
          .some((track) => track.readyState === "live")
      )
        void openCamera(cameraId || undefined);
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not start the live session.",
      );
    }
  }

  async function selectGarment(file: File | null) {
    if (!file) return;
    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/avif",
        "image/gif",
      ].includes(file.type)
    ) {
      setError("Choose a JPEG, PNG, WebP, AVIF or GIF garment image.");
      return;
    }
    setError(null);
    setGarment(file);
    if (connectionRef.current) {
      try {
        await connectionRef.current.set({ referenceImage: file });
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not change the garment.",
        );
      }
    }
  }

  const busy = state === "connecting" || state === "ending";
  const isLive =
    state === "live" || state === "connecting" || state === "ending";

  return (
    <main className={styles.page}>
      <p className="shrink-0 text-sm leading-6 text-muted-foreground sm:text-base">
        Test a garment on a live camera stream and download the processed video
        when the session ends.
      </p>
      <div className={styles.columns}>
        <Card className={`${styles.card} gap-0 py-0`}>
          <CardHeader className="shrink-0 border-b px-5 py-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShirtIcon className="size-5 text-primary" aria-hidden="true" />
              Garment image
            </CardTitle>
          </CardHeader>
          <CardContent className={`${styles.cardBody} p-4 sm:p-5`}>
            <input
              ref={garmentInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              className="sr-only"
              aria-label="Choose garment image"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0] ?? null;
                event.currentTarget.value = "";
                void selectGarment(file);
              }}
            />
            <button
              type="button"
              className={`relative grid w-full place-items-center overflow-hidden rounded-xl border bg-muted/20 p-3 text-center transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 ${styles.garmentPicker} ${garmentUrl ? "border-solid" : "border-dashed"}`}
              onClick={() => garmentInputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!busy)
                  void selectGarment(event.dataTransfer.files[0] ?? null);
              }}
              disabled={busy}
              aria-label={
                garment ? "Replace garment image" : "Upload garment image"
              }
            >
              {garmentUrl ? (
                <img
                  src={garmentUrl}
                  alt="Selected garment"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="space-y-3 text-center text-sm text-muted-foreground">
                  <UploadIcon className="mx-auto size-11" aria-hidden="true" />
                  <span className="block text-base font-semibold text-foreground">
                    Upload garment image
                  </span>
                  <span className="block">
                    Drag and drop or{" "}
                    <span className="text-primary underline">browse</span>
                  </span>
                  <span className="inline-flex flex-wrap justify-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs">
                    JPEG · PNG · WebP · AVIF · GIF
                  </span>
                </div>
              )}
              {garmentUrl && (
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-md bg-background/90 px-3 py-2 text-sm font-medium text-foreground shadow-sm">
                  <UploadIcon className="size-4" aria-hidden="true" />
                  Replace garment
                </span>
              )}
            </button>
            {garment && (
              <p className="truncate text-sm text-muted-foreground">
                {garment.name}
              </p>
            )}
            {error && (
              <Alert color="red" title="Live Try-On failed">
                {error}
              </Alert>
            )}
            {!error && sessionDurationSeconds === null && (
              <p role="status" className="text-sm text-muted-foreground">
                Loading session settings…
              </p>
            )}
            <div className="mt-auto space-y-2 border-t pt-4">
              {!isLive ? (
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void startSession()}
                  disabled={
                    !garment ||
                    cameraStatus !== "ready" ||
                    sessionDurationSeconds === null ||
                    busy
                  }
                >
                  <VideoIcon aria-hidden="true" />
                  Generate Try-On
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => void endSession()}
                  disabled={state === "ending"}
                >
                  {state === "ending" ? (
                    <LoaderCircleIcon
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <SquareIcon aria-hidden="true" />
                  )}
                  {state === "ending" ? "Ending session…" : "End session"}
                </Button>
              )}
              {!garment && (
                <p className="text-center text-sm text-muted-foreground">
                  Upload a garment to start.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className={`${styles.card} gap-0 py-0`}>
          <CardHeader className="shrink-0 border-b px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-3 text-lg">
                Live preview
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${state === "live" || cameraStatus === "ready" ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}
                >
                  {state === "live" ? (
                    <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                  ) : cameraStatus === "ready" ? (
                    <VideoIcon className="size-3.5" aria-hidden="true" />
                  ) : null}
                  {state === "live"
                    ? "Live"
                    : state === "connecting"
                      ? "Connecting"
                      : state === "ending"
                        ? "Ending"
                        : cameraStatus === "opening"
                          ? "Opening camera"
                          : cameraStatus === "ready"
                            ? "Camera ready"
                            : "Camera unavailable"}
                </span>
              </CardTitle>
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:flex-none">
                <label
                  className="text-sm font-medium"
                  htmlFor="live-try-on-camera"
                >
                  Camera
                </label>
                <SelectMenu
                  id="live-try-on-camera"
                  ariaLabel="Camera"
                  className="min-w-0 flex-1 sm:w-64 sm:flex-none"
                  value={cameraId}
                  disabled={isLive || cameras.length === 0}
                  options={
                    cameras.length
                      ? cameras
                      : [{ value: "", label: "Default camera" }]
                  }
                  onChange={(value) => void openCamera(value)}
                />
              </div>
            </div>
            {queuePosition !== null && (
              <span role="status" className="text-sm text-muted-foreground">
                Queue position {queuePosition}
              </span>
            )}
          </CardHeader>
          <CardContent className={`${styles.cardBody} p-4 sm:p-5`}>
            {cameraError && (
              <div className="flex flex-wrap items-center gap-2">
                <Alert color="red" title="Camera unavailable">
                  {cameraError}
                </Alert>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void openCamera(cameraId || undefined)}
                  disabled={isLive}
                >
                  Retry camera
                </Button>
              </div>
            )}
            <div
              className={`${styles.previewStage} relative rounded-xl border bg-black`}
            >
              <video
                ref={outputVideoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 size-full object-contain ${state === "live" || state === "ending" ? "" : "hidden"}`}
                aria-label="Processed live try-on video"
              />
              <video
                ref={cameraPreviewRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 size-full object-contain ${state === "live" || state === "ending" ? "hidden" : ""}`}
                aria-label="Local camera preview"
              />
              {!isLive && !cameraStreamRef.current && (
                <div className="pointer-events-none z-10 text-center text-sm text-white/70">
                  <CameraIcon
                    className="mx-auto mb-2 size-9"
                    aria-hidden="true"
                  />
                  {cameraStatus === "opening"
                    ? "Opening camera…"
                    : "Allow camera access to see your live preview"}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-t pt-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <VideoIcon className="size-4" aria-hidden="true" />
                Session
                <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                  {formatSessionTime(secondsLeft)}
                </span>
              </div>
              {recordingUnavailable &&
                (state === "live" || state === "ended") && (
                  <p className="text-sm text-muted-foreground">
                    No session video could be recorded in this browser.
                  </p>
                )}
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="ml-auto"
                aria-label="Restart camera"
                title="Restart camera"
                onClick={() => void openCamera(cameraId || undefined)}
                disabled={isLive}
              >
                <RefreshCwIcon aria-hidden="true" />
              </Button>
              {downloadUrl ? (
                <a
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  href={downloadUrl}
                  download={`selfx-live-tryon-${new Date().toISOString().replaceAll(":", "-")}.webm`}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  Download session
                </a>
              ) : (
                <Button type="button" disabled>
                  <DownloadIcon aria-hidden="true" />
                  Download session
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function formatSessionTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
