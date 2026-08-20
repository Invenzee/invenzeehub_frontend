"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Loader2,
  Maximize2,
  Mic,
  MoreVertical,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import WaveSurfer from "wavesurfer.js";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { MessageAttachment } from "@/lib/types";
import { classifyChatAttachment } from "@/lib/chat-media";
import { ApiError } from "@/lib/api";
import { transcribeAudio } from "@/lib/api/messages";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function mediaDuration(el: HTMLMediaElement) {
  if (Number.isFinite(el.duration) && el.duration > 0) return el.duration;
  try {
    if (el.seekable?.length) {
      const end = el.seekable.end(el.seekable.length - 1);
      if (Number.isFinite(end) && end > 0) return end;
    }
  } catch {
    /* ignore */
  }
  return 0;
}

export type MediaSender = {
  name?: string;
  avatarUrl?: string | null;
};

/** In-chat video: click plays inline; hover shows Slack-like controls. */
export function ChatVideoPlayer({
  src,
  filename,
  className,
  compact,
}: {
  src: string;
  filename?: string;
  className?: string;
  compact?: boolean;
  sender?: MediaSender;
  createdAt?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const showChrome = hover || !playing;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const sync = () => {
      setCurrent(el.currentTime || 0);
      const d = mediaDuration(el);
      if (d) setDuration(d);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
    };
    el.addEventListener("timeupdate", sync);
    el.addEventListener("loadedmetadata", sync);
    el.addEventListener("durationchange", sync);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    return () => {
      el.removeEventListener("timeupdate", sync);
      el.removeEventListener("loadedmetadata", sync);
      el.removeEventListener("durationchange", sync);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
    };
  }, [src]);

  async function togglePlay(e?: React.MouseEvent) {
    e?.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    try {
      if (el.paused) await el.play();
      else el.pause();
    } catch {
      /* ignore autoplay blocks */
    }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    const d = duration || mediaDuration(el);
    if (!d) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * d;
    setCurrent(el.currentTime);
    setDuration(d);
  }

  function cycleSpeed(e: React.MouseEvent) {
    e.stopPropagation();
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }

  function toggleMute(e: React.MouseEvent) {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  }

  function enterFullscreen(e: React.MouseEvent) {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => undefined);
    else if (
      (el as HTMLVideoElement & { webkitEnterFullscreen?: () => void })
        .webkitEnterFullscreen
    ) {
      (
        el as HTMLVideoElement & { webkitEnterFullscreen: () => void }
      ).webkitEnterFullscreen();
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        className={cn(
          "group relative size-28 overflow-hidden rounded-2xl bg-zinc-900 text-left",
          className
        )}
        onClick={togglePlay}
      >
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="metadata"
          className="pointer-events-none h-full w-full object-cover"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
          {playing ? (
            <Pause className="size-8 fill-white text-white" />
          ) : (
            <Play className="size-10 fill-white text-white drop-shadow" />
          )}
        </span>
      </button>
    );
  }

  const progress = duration > 0 ? current / duration : 0;

  return (
    <div
      className={cn(
        "group relative w-full max-w-[420px] overflow-hidden rounded-2xl bg-zinc-900 shadow-sm aspect-video",
        className
      )}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
        onClick={togglePlay}
      />

      {/* Center play when paused */}
      {!playing ? (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/20"
          aria-label={`Play ${filename || "video"}`}
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-black/50 text-white shadow-lg backdrop-blur-sm">
            <Play className="size-7 fill-white pl-0.5" />
          </span>
        </button>
      ) : null}

      {/* Hover / idle chrome */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-20 transition-opacity",
          showChrome ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="pointer-events-auto absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/55 p-0.5">
          <button
            type="button"
            onClick={enterFullscreen}
            className="rounded p-1.5 text-white hover:bg-white/15"
            aria-label="Fullscreen"
          >
            <Maximize2 className="size-3.5" />
          </button>
          <a
            href={src}
            download={filename || "clip.webm"}
            onClick={(e) => e.stopPropagation()}
            className="rounded p-1.5 text-white hover:bg-white/15"
            aria-label="Download"
          >
            <Download className="size-3.5" />
          </a>
        </div>

        <div className="pointer-events-auto absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2.5 pb-2.5 pt-8">
          <div
            className="mb-2 h-1 cursor-pointer rounded-full bg-white/30"
            onClick={seek}
          >
            <div
              className="h-full rounded-full bg-[#1264a3]"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-white">
            <button
              type="button"
              onClick={togglePlay}
              className="rounded p-1 hover:bg-white/15"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <Pause className="size-4 fill-white" />
              ) : (
                <Play className="size-4 fill-white" />
              )}
            </button>
            <span className="text-xs tabular-nums text-white/95">
              {formatTime(playing || current > 0 ? current : duration)}
            </span>
            <button
              type="button"
              onClick={toggleMute}
              className="rounded p-1 hover:bg-white/15"
              aria-label={muted ? "Unmute" : "Mute"}
            >
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
            <div className="flex-1" />
            <button
              type="button"
              onClick={cycleSpeed}
              className="rounded px-1.5 py-0.5 text-xs font-medium hover:bg-white/15"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={enterFullscreen}
              className="rounded p-1 hover:bg-white/15"
              aria-label="Fullscreen"
            >
              <Maximize2 className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Voice notes via WaveSurfer (real peaks + synced progress). */
export function ChatAudioPlayer({
  src,
  filename,
  onRemove,
  className,
}: {
  src: string;
  filename?: string;
  onRemove?: () => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    const audio = audioRef.current;
    if (!el || !audio) return;

    setReady(false);
    setError(null);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setTranscript(null);
    setTranscriptOpen(false);
    setTranscriptError(null);

    // MediaElement path — works without CORS ArrayBuffer decode
    audio.src = src;
    audio.preload = "auto";

    let ws: WaveSurfer;
    try {
      ws = WaveSurfer.create({
        container: el,
        media: audio,
        height: 36,
        waveColor: "rgba(107, 114, 128, 0.55)",
        progressColor: "#1264a3",
        cursorColor: "#1264a3",
        cursorWidth: 2,
        barWidth: 2,
        barGap: 1.5,
        barRadius: 2,
        barHeight: 0.9,
        normalize: true,
        interact: true,
        dragToSeek: true,
      });
    } catch {
      setError("Could not load audio");
      return;
    }

    wavesurferRef.current = ws;

    const onReady = () => {
      setReady(true);
      const d = ws.getDuration();
      if (Number.isFinite(d) && d > 0) setDuration(d);
    };
    const onTime = () => setCurrent(ws.getCurrentTime());
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onFinish = () => {
      setPlaying(false);
      setCurrent(0);
    };
    const onError = () => setError("Could not load audio");

    ws.on("ready", onReady);
    ws.on("audioprocess", onTime);
    ws.on("timeupdate", onTime);
    ws.on("play", onPlay);
    ws.on("pause", onPause);
    ws.on("finish", onFinish);
    ws.on("interaction", onTime);
    ws.on("error", onError);

    // Force metadata for duration when media element reports it
    const onAudioMeta = () => {
      const d = mediaDuration(audio);
      if (d) setDuration(d);
      setReady(true);
    };
    audio.addEventListener("loadedmetadata", onAudioMeta);
    audio.addEventListener("durationchange", onAudioMeta);

    return () => {
      audio.removeEventListener("loadedmetadata", onAudioMeta);
      audio.removeEventListener("durationchange", onAudioMeta);
      ws.unAll();
      ws.destroy();
      wavesurferRef.current = null;
    };
  }, [src]);

  function togglePlay() {
    const ws = wavesurferRef.current;
    const audio = audioRef.current;
    if (ws && ready) {
      ws.playPause();
      return;
    }
    // Fallback if wavesurfer not ready
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => undefined);
    else audio.pause();
  }

  function cycleSpeed() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    wavesurferRef.current?.setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  async function handleGenerateTranscript() {
    if (transcriptLoading) return;
    if (transcript) {
      setTranscriptOpen((open) => !open);
      return;
    }

    setTranscriptLoading(true);
    setTranscriptError(null);
    try {
      const data = await transcribeAudio(src);
      setTranscript(data.text);
      setTranscriptOpen(true);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not generate transcript";
      setTranscriptError(message);
      setTranscriptOpen(true);
    } finally {
      setTranscriptLoading(false);
    }
  }

  const displayTime =
    playing || current > 0.05 ? formatTime(current) : formatTime(duration || 0);

  return (
    <div className={cn("flex w-full max-w-[380px] flex-col gap-2", className)}>
      <div className="relative flex w-full items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5 shadow-sm">
        <audio ref={audioRef} className="hidden" preload="auto" />
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause audio" : `Play ${filename || "audio"}`}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#1264a3] text-white hover:bg-[#0b4f82]"
        >
          {playing ? (
            <Pause className="size-4 fill-current" />
          ) : (
            <Play className="size-4 fill-current pl-0.5" />
          )}
        </button>

        <div className="relative min-w-0 flex-1">
          <div ref={containerRef} className="w-full min-h-[36px]" />
          {!ready && !error ? (
            <div className="pointer-events-none absolute inset-0 flex items-center">
              <div className="h-1 w-full animate-pulse rounded bg-muted" />
            </div>
          ) : null}
          {error ? <p className="text-[0.7rem] text-destructive">{error}</p> : null}
        </div>

        <span className="min-w-[2.4rem] shrink-0 text-sm tabular-nums text-foreground">
          {displayTime}
        </span>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              type="button"
              onClick={handleGenerateTranscript}
              disabled={transcriptLoading}
              className={cn(
                "relative flex size-7 shrink-0 items-center justify-center rounded-md text-foreground",
                "hover:bg-muted disabled:opacity-60",
                (transcriptOpen || transcript) && "bg-muted"
              )}
              aria-label="Generate transcript"
            >
              {transcriptLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <span className="relative inline-flex size-4 items-center justify-center">
                  <FileText className="size-4" strokeWidth={1.75} />
                  <Mic className="absolute -bottom-0.5 -right-0.5 size-2.5 fill-foreground" strokeWidth={2} />
                </span>
              )}
            </TooltipTrigger>
            <TooltipContent side="top">Generate transcript</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <button
          type="button"
          onClick={cycleSpeed}
          className="shrink-0 rounded px-1.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          title="Playback speed"
        >
          {speed}x
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="More"
          >
            <MoreVertical className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onClick={() => {
                void handleGenerateTranscript();
              }}
            >
              <FileText className="size-3.5" />
              Generate transcript
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                const a = document.createElement("a");
                a.href = src;
                a.download = filename || "audio.webm";
                a.click();
              }}
            >
              <Download className="size-3.5" />
              Download
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove audio"
            className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-foreground hover:text-background"
          >
            <X className="size-3" />
          </button>
        ) : null}
      </div>

      {transcriptOpen ? (
        <div className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm shadow-sm">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Transcript
            </p>
            <button
              type="button"
              onClick={() => setTranscriptOpen(false)}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Hide transcript"
            >
              <X className="size-3.5" />
            </button>
          </div>
          {transcriptError ? (
            <p className="text-destructive">{transcriptError}</p>
          ) : (
            <p className="whitespace-pre-wrap text-foreground leading-relaxed">{transcript}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function ComposerMediaPreview({
  att,
  onRemove,
}: {
  att: MessageAttachment;
  onRemove?: () => void;
}) {
  const kind = classifyChatAttachment(att);
  if (kind === "video") {
    return (
      <div className="relative inline-block">
        <ChatVideoPlayer src={att.url} filename={att.filename} compact />
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove video"
            className="absolute -right-1.5 -top-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-foreground hover:text-background"
          >
            <X className="size-3" />
          </button>
        ) : null}
      </div>
    );
  }
  if (kind === "audio") {
    return <ChatAudioPlayer src={att.url} filename={att.filename} onRemove={onRemove} />;
  }
  return null;
}
