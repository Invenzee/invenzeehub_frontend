"use client";

import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { listMessages } from "@/lib/api/messages";
import type { ChatMessage, WorkspaceUser } from "@/lib/types";
import { MessageItem } from "@/components/chat/message-item";
import { Button } from "@/components/ui/button";

export function MessageList({
  channelId,
  onOpenThread,
  highlightMessageId,
  members = [],
}: {
  channelId: string;
  onOpenThread: (messageId: string) => void;
  highlightMessageId?: string | null;
  members?: WorkspaceUser[];
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const query = useInfiniteQuery({
    queryKey: ["messages", channelId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      listMessages(channelId, {
        before: pageParam,
        limit: 40,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.meta?.hasMore ? lastPage.meta.nextCursor || undefined : undefined,
  });

  const messages: ChatMessage[] = [];
  if (query.data) {
    // pages are older→newer within each page; infinite pages: first page is newest chunk
    // We requested newest first then reversed in API; pages[0] = newest window.
    // Flatten oldest→newest for display.
    const pages = [...query.data.pages].reverse();
    for (const page of pages) {
      messages.push(...page.messages);
    }
  }

  useEffect(() => {
    if (!stickToBottom.current) return;
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages.length, channelId]);

  function onScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = distance < 80;

    if (el.scrollTop < 80 && query.hasNextPage && !query.isFetchingNextPage) {
      const prevHeight = el.scrollHeight;
      query.fetchNextPage().then(() => {
        requestAnimationFrame(() => {
          if (!scrollerRef.current) return;
          const nextHeight = scrollerRef.current.scrollHeight;
          scrollerRef.current.scrollTop = nextHeight - prevHeight;
        });
      });
    }
  }

  return (
    <div
      ref={scrollerRef}
      onScroll={onScroll}
      className="min-h-0 flex-1 overflow-y-auto px-2 py-3"
    >
      {query.hasNextPage ? (
        <div className="mb-3 flex justify-center">
          <Button
            size="sm"
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? "Loading…" : "Load earlier messages"}
          </Button>
        </div>
      ) : null}

      {query.isLoading ? (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">
          Loading messages…
        </p>
      ) : messages.length === 0 ? (
        <div className="flex h-full min-h-[240px] flex-col items-center justify-center px-6 text-center">
          <p className="text-base font-medium">No messages yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Say hello — this is the start of the conversation.
          </p>
        </div>
      ) : (
        messages.map((message) => (
          <MessageItem
            key={message._id}
            message={message}
            onOpenThread={onOpenThread}
            highlighted={message._id === highlightMessageId}
            channelMembers={members}
          />
        ))
      )}
      <div ref={bottomRef} />
    </div>
  );
}
