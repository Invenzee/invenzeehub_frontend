"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { searchMessages } from "@/lib/api/messages";
import { getDirectory } from "@/lib/api/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMessageTime, plainTextPreview } from "@/components/chat/chat-utils";
import { cn } from "@/lib/utils";

export function MessageSearch({
  channelId,
  onClose,
  onSelectMessage,
}: {
  channelId?: string;
  onClose: () => void;
  onSelectMessage?: (messageId: string, channelId: string, parentMessageId?: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [fromUserId, setFromUserId] = useState("");
  const [scopeChannelOnly, setScopeChannelOnly] = useState(Boolean(channelId));

  const { data: directory = [] } = useQuery({
    queryKey: ["users", "directory"],
    queryFn: getDirectory,
  });

  const { data: results = [], isFetching, isError, error } = useQuery({
    queryKey: [
      "messages",
      "search",
      submitted,
      scopeChannelOnly ? channelId : null,
      fromUserId,
    ],
    queryFn: () =>
      searchMessages({
        q: submitted,
        channelId: scopeChannelOnly ? channelId : undefined,
        fromUserId: fromUserId || undefined,
        limit: 40,
      }),
    enabled: submitted.length >= 2,
  });

  const grouped = useMemo(() => {
    const map = new Map<string, typeof results>();
    for (const msg of results) {
      const ch =
        typeof msg.channel === "string"
          ? msg.channel
          : msg.channel?._id || "unknown";
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch)!.push(msg);
    }
    return [...map.entries()];
  }, [results]);

  const emptyLabel = useMemo(() => {
    if (!submitted) return "Search messages (min 2 characters)";
    if (isFetching) return "Searching…";
    if (isError) return error instanceof Error ? error.message : "Search failed";
    return "No messages found";
  }, [submitted, isFetching, isError, error]);

  return (
    <div className="absolute inset-x-0 top-0 z-20 border-b border-border bg-card/95 p-3 shadow-sm backdrop-blur-md">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(q.trim());
        }}
      >
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search messages…"
              className="pl-9"
              autoFocus
            />
          </div>
          <Button type="submit" disabled={q.trim().length < 2}>
            Search
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {channelId ? (
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={scopeChannelOnly}
                onChange={(e) => setScopeChannelOnly(e.target.checked)}
              />
              This channel only
            </label>
          ) : null}
          <select
            value={fromUserId}
            onChange={(e) => setFromUserId(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">From anyone</option>
            {directory.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div className="mt-3 max-h-72 space-y-3 overflow-y-auto">
        {!results.length ? (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">
            {emptyLabel}
          </p>
        ) : (
          grouped.map(([chId, msgs]) => {
            const chName =
              typeof msgs[0]?.channel === "object" && msgs[0].channel?.name
                ? `#${msgs[0].channel.name}`
                : typeof msgs[0]?.channel === "object" && msgs[0].channel?.type === "dm"
                  ? "Direct message"
                  : "channel";
            return (
              <div key={chId}>
                <p className="px-2 pb-1 text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                  {chName}
                </p>
                <div className="space-y-1">
                  {msgs.map((msg) => (
                    <button
                      key={msg._id}
                      type="button"
                      onClick={() => {
                        const ch =
                          typeof msg.channel === "string"
                            ? msg.channel
                            : msg.channel?._id;
                        if (ch && onSelectMessage) {
                          onSelectMessage(msg._id, ch, msg.parentMessage);
                        }
                        onClose();
                      }}
                      className={cn(
                        "w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted/70"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate font-medium text-foreground/80">
                          {msg.sender?.name}
                        </span>
                        <span className="shrink-0">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm">
                        {plainTextPreview(msg.text)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
