"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const MAX_SECONDS = 120;

type VoiceRecorderProps = {
  onCancel: () => void;
  onConfirm: (blob: Blob, filename: string) => void;
  className?: string;
};

function formatTime(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VoiceRecorder({ onCancel, onConfirm, className }: VoiceRecorderProps) {
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 24 }, () => 0.15));
  const [error, setError] = useState<string | null>(null);
  const mediaRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const confirmingRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
    onCancelRef.current = onCancel;
  }, [onConfirm, onCancel]);

  function cleanupStreams() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    mediaRef.current?.getTracks().forEach((t) => t.stop());
    mediaRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    analyserRef.current = null;
  }

  function finishConfirm() {
    if (confirmingRef.current) return;
    confirmingRef.current = true;
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      cleanupStreams();
      onCancelRef.current();
      return;
    }
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      cleanupStreams();
      recorderRef.current = null;
      if (blob.size < 100) {
        onCancelRef.current();
        return;
      }
      onConfirmRef.current(blob, `voice-${Date.now()}.webm`);
    };
    try {
      recorder.stop();
    } catch {
      cleanupStreams();
      onCancelRef.current();
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : "";
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
        recorderRef.current = recorder;
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.start(200);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const next = Array.from({ length: 24 }, (_, i) => {
            const v = data[i % data.length] / 255;
            return Math.max(0.12, Math.min(1, v));
          });
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);

        timerRef.current = setInterval(() => {
          setSeconds((prev) => {
            const next = prev + 1;
            if (next >= MAX_SECONDS) {
              queueMicrotask(() => finishConfirm());
            }
            return Math.min(next, MAX_SECONDS);
          });
        }, 1000);
      } catch {
        setError("Microphone permission denied. Allow mic access to record voice.");
      }
    }

    start();

    return () => {
      cancelled = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      cleanupStreams();
      recorderRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleCancel() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    cleanupStreams();
    recorderRef.current = null;
    onCancel();
  }

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2 shadow-sm",
        className
      )}
    >
      {error ? (
        <p className="flex-1 text-xs text-destructive">{error}</p>
      ) : (
        <>
          <div className="flex h-8 flex-1 items-end gap-0.5 overflow-hidden">
            {levels.map((level, i) => (
              <span
                key={i}
                className="w-1 rounded-sm bg-primary/80 transition-[height] duration-75"
                style={{ height: `${Math.round(level * 100)}%` }}
              />
            ))}
          </div>
          <span className="min-w-[2.5rem] text-right text-sm tabular-nums text-muted-foreground">
            {formatTime(seconds)}
          </span>
        </>
      )}
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className="absolute -right-2 -top-2 size-6 rounded-full bg-foreground text-background hover:bg-foreground/90"
        onClick={handleCancel}
        aria-label="Cancel recording"
      >
        <X className="size-3.5" />
      </Button>
      {!error ? (
        <Button
          type="button"
          size="icon-sm"
          className="size-8 rounded-md bg-primary text-primary-foreground"
          onClick={finishConfirm}
          aria-label="Confirm recording"
        >
          <Check className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}
