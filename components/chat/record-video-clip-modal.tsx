"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Mic,
  MicOff,
  Monitor,
  Settings,
  Sparkles,
  Upload,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_SECONDS = 60;

type RecordVideoClipModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (file: File) => void | Promise<void>;
};

type ShareMode = "none" | "screen";

function formatTime(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function RecordVideoClipModal({
  open,
  onOpenChange,
  onComplete,
}: RecordVideoClipModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [shareMode, setShareMode] = useState<ShareMode>("none");
  const [filterOn, setFilterOn] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDeviceId, setVideoDeviceId] = useState<string>("");
  const [audioDeviceId, setAudioDeviceId] = useState<string>("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [screenLabel, setScreenLabel] = useState<string | null>(null);

  const stopTracks = useCallback((stream: MediaStream | null) => {
    stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const stopAll = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    stopTracks(cameraStreamRef.current);
    stopTracks(screenStreamRef.current);
    cameraStreamRef.current = null;
    screenStreamRef.current = null;
    recorderRef.current = null;
  }, [stopTracks]);

  const attachPreview = useCallback(async () => {
    if (!videoRef.current) return;
    if (shareMode === "screen" && screenStreamRef.current) {
      videoRef.current.srcObject = screenStreamRef.current;
    } else if (cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
    } else {
      videoRef.current.srcObject = null;
    }
    try {
      await videoRef.current.play();
    } catch {
      /* autoplay may fail briefly */
    }
  }, [shareMode]);

  const startCamera = useCallback(async () => {
    try {
      stopTracks(cameraStreamRef.current);
      const constraints: MediaStreamConstraints = {
        video: cameraOn
          ? videoDeviceId
            ? { deviceId: { exact: videoDeviceId } }
            : { facingMode: "user" }
          : false,
        audio: micOn
          ? audioDeviceId
            ? { deviceId: { exact: audioDeviceId } }
            : true
          : false,
      };
      if (!constraints.video && !constraints.audio) {
        cameraStreamRef.current = null;
        await attachPreview();
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      cameraStreamRef.current = stream;
      if (!cameraOn) {
        stream.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      if (!micOn) {
        stream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      await attachPreview();
    } catch {
      toast.error("Camera/microphone permission denied.");
    }
  }, [attachPreview, audioDeviceId, cameraOn, micOn, stopTracks, videoDeviceId]);

  useEffect(() => {
    if (!open) {
      stopAll();
      setRecording(false);
      setSeconds(0);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setPreviewBlob(null);
      setShareMode("none");
      setScreenLabel(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        setDevices(list);
        const cams = list.filter((d) => d.kind === "videoinput");
        const mics = list.filter((d) => d.kind === "audioinput");
        if (cams[0] && !videoDeviceId) setVideoDeviceId(cams[0].deviceId);
        if (mics[0] && !audioDeviceId) setAudioDeviceId(mics[0].deviceId);
      } catch {
        /* ignore */
      }
      if (!cancelled) await startCamera();
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || previewUrl || recording) return;
    startCamera();
  }, [cameraOn, micOn, videoDeviceId, audioDeviceId, open, previewUrl, recording, startCamera]);

  useEffect(() => {
    if (!open || previewUrl) return;
    attachPreview();
  }, [attachPreview, open, previewUrl, shareMode]);

  async function startScreenShare() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      stopTracks(screenStreamRef.current);
      screenStreamRef.current = stream;
      setShareMode("screen");
      setScreenLabel(stream.getVideoTracks()[0]?.label || "Shared screen");
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        stopTracks(screenStreamRef.current);
        screenStreamRef.current = null;
        setShareMode("none");
        setScreenLabel(null);
      });
      await attachPreview();
    } catch {
      toast.error("Screen share was cancelled or denied.");
    }
  }

  function clearScreenShare() {
    stopTracks(screenStreamRef.current);
    screenStreamRef.current = null;
    setShareMode("none");
    setScreenLabel(null);
  }

  function buildRecordStream(): MediaStream | null {
    const tracks: MediaStreamTrack[] = [];
    if (shareMode === "screen" && screenStreamRef.current) {
      tracks.push(...screenStreamRef.current.getVideoTracks());
      tracks.push(...screenStreamRef.current.getAudioTracks());
    } else if (cameraStreamRef.current) {
      tracks.push(...cameraStreamRef.current.getVideoTracks().filter((t) => t.enabled));
    }
    if (cameraStreamRef.current) {
      tracks.push(...cameraStreamRef.current.getAudioTracks().filter((t) => t.enabled));
    }
    if (!tracks.length) return null;
    return new MediaStream(tracks);
  }

  function startRecording() {
    const stream = buildRecordStream();
    if (!stream || stream.getTracks().length === 0) {
      toast.error("Turn on camera, mic, or screen share to record.");
      return;
    }

    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
      ? "video/webm;codecs=vp9,opus"
      : MediaRecorder.isTypeSupported("video/webm")
        ? "video/webm"
        : "";
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      // Always label blob as video/webm (no codecs) for reliable uploads
      const blob = new Blob(chunksRef.current, { type: "video/webm" });
      if (blob.size < 100) {
        toast.error("Recording was empty.");
        setRecording(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      setPreviewBlob(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setRecording(false);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.src = url;
        videoRef.current.controls = true;
        videoRef.current.play().catch(() => undefined);
      }
    };
    recorder.start(250);
    setRecording(true);
    setSeconds(0);
    timerRef.current = setInterval(() => {
      setSeconds((prev) => {
        const next = prev + 1;
        if (next >= MAX_SECONDS) {
          stopRecording();
        }
        return next;
      });
    }, 1000);
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function discardPreview() {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPreviewBlob(null);
    if (videoRef.current) {
      videoRef.current.controls = false;
      videoRef.current.removeAttribute("src");
    }
    startCamera();
  }

  async function confirmPreview() {
    if (!previewBlob) return;
    setBusy(true);
    try {
      const file = new File([previewBlob], `clip-${Date.now()}.webm`, {
        // Base type only — codec params break multer/busboy MIME parsing
        type: "video/webm",
      });
      await onComplete(file);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  async function onUploadFile(file: File | undefined) {
    if (!file) return;
    const looksVideo =
      file.type.startsWith("video/") || /\.(webm|mp4|mov|m4v)$/i.test(file.name);
    if (!looksVideo) {
      toast.error("Please choose a video file.");
      return;
    }
    setBusy(true);
    try {
      const baseType = /\.mp4$/i.test(file.name)
        ? "video/mp4"
        : /\.mov$/i.test(file.name)
          ? "video/quicktime"
          : "video/webm";
      const uploadFile = new File([file], file.name, { type: baseType });
      await onComplete(uploadFile);
      onOpenChange(false);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const videoInputs = devices.filter((d) => d.kind === "videoinput");
  const audioInputs = devices.filter((d) => d.kind === "audioinput");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        showCloseButton
      >
        <DialogHeader>
          <DialogTitle>Record video clip</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl bg-zinc-900 aspect-video">
            <video
              ref={videoRef}
              muted={!previewUrl}
              playsInline
              className={cn(
                "h-full w-full object-cover",
                filterOn && !previewUrl && "contrast-110 saturate-125"
              )}
            />
            <canvas ref={canvasRef} className="hidden" />
            {recording ? (
              <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
                <span className="size-2 animate-pulse rounded-full bg-red-500" />
                {formatTime(seconds)} / {formatTime(MAX_SECONDS)}
              </div>
            ) : null}
            {!previewUrl ? (
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                <IconRound
                  active={cameraOn}
                  label={cameraOn ? "Turn camera off" : "Turn camera on"}
                  onClick={() => setCameraOn((v) => !v)}
                >
                  {cameraOn ? <Camera className="size-4" /> : <VideoOff className="size-4" />}
                </IconRound>
                <IconRound
                  active={micOn}
                  label={micOn ? "Mute microphone" : "Unmute microphone"}
                  onClick={() => setMicOn((v) => !v)}
                >
                  {micOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                </IconRound>
                <IconRound
                  active={filterOn}
                  label="Toggle filter"
                  onClick={() => setFilterOn((v) => !v)}
                >
                  <Sparkles className="size-4" />
                </IconRound>
                <IconRound
                  active={showSettings}
                  label="Settings"
                  onClick={() => setShowSettings((v) => !v)}
                >
                  <Settings className="size-4" />
                </IconRound>
              </div>
            ) : null}
          </div>

          {showSettings && !previewUrl ? (
            <div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">Camera</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={videoDeviceId}
                  onChange={(e) => setVideoDeviceId(e.target.value)}
                >
                  {videoInputs.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || "Camera"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">Microphone</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={audioDeviceId}
                  onChange={(e) => setAudioDeviceId(e.target.value)}
                >
                  {audioInputs.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || "Microphone"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {!previewUrl ? (
            <div>
              <p className="mb-2 text-sm text-muted-foreground">
                Share your screen (optional)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startScreenShare}
                  disabled={recording}
                  className={cn(
                    "flex w-36 flex-col items-center gap-2 rounded-lg border border-border p-2 text-xs hover:bg-muted",
                    shareMode === "screen" && "border-primary bg-primary/5"
                  )}
                >
                  <div className="flex h-16 w-full items-center justify-center rounded bg-muted">
                    <Monitor className="size-6 text-muted-foreground" />
                  </div>
                  <span className="truncate">
                    {screenLabel || "Entire screen / window"}
                  </span>
                </button>
                {shareMode === "screen" ? (
                  <button
                    type="button"
                    onClick={clearScreenShare}
                    disabled={recording}
                    className="flex w-28 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border p-2 text-xs text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-4" />
                    Clear share
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => onUploadFile(e.target.files?.[0])}
              />
              {!previewUrl && !recording ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="size-4" />
                  Upload Video
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {previewUrl ? (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={discardPreview}>
                    Discard
                  </Button>
                  <Button type="button" size="sm" disabled={busy} onClick={confirmPreview}>
                    {busy ? "Uploading…" : "Use clip"}
                  </Button>
                </>
              ) : recording ? (
                <Button type="button" variant="destructive" size="sm" onClick={stopRecording}>
                  Stop
                </Button>
              ) : (
                <Button type="button" size="sm" disabled={busy} onClick={startRecording}>
                  <Video className="size-4" />
                  Record
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function IconRound({
  children,
  onClick,
  label,
  active,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-9 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75",
        active && "ring-2 ring-white/40"
      )}
    >
      {children}
    </button>
  );
}
