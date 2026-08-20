"use client";

import { useQuery } from "@tanstack/react-query";
import { Pin, X } from "lucide-react";
import { listPinnedMessages } from "@/lib/api/channels";
import { formatMessageTime, plainTextPreview } from "@/components/chat/chat-utils";
import { Button } from "@/components/ui/button";

export function PinsPanel({
  channelId,
  open,
  onClose,
  onJump,
}: {
  channelId: string;
  open: boolean;
  onClose: () => void;
  onJump: (messageId: string) => void;
}) {
  const { data: pins = [], isLoading } = useQuery({
    queryKey: ["pins", channelId],
    queryFn: () => listPinnedMessages(channelId),
    enabled: open,
  });

  if (!open) return null;

  return (
    <div className="absolute top-14 right-3 z-20 w-[min(100%,22rem)] rounded-xl border border-border bg-card p-3 shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Pin className="size-4" />
          Pinned messages
        </div>
        <Button size="icon-sm" variant="ghost" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : pins.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No pinned messages yet
          </p>
        ) : (
          pins.map((msg) => (
            <button
              key={msg._id}
              type="button"
              onClick={() => {
                onJump(msg._id);
                onClose();
              }}
              className="w-full rounded-lg px-2 py-2 text-left hover:bg-muted/70"
            >
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{msg.sender?.name}</span>
                <span>{formatMessageTime(msg.createdAt)}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-sm">
                {plainTextPreview(msg.text)}
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
