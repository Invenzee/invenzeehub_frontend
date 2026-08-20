"use client";

import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { getThread } from "@/lib/api/messages";
import type { WorkspaceUser } from "@/lib/types";
import { MessageItem } from "@/components/chat/message-item";
import { MessageComposer } from "@/components/chat/message-composer";
import { Button } from "@/components/ui/button";

export function ThreadPanel({
  channelId,
  messageId,
  members = [],
  onClose,
}: {
  channelId: string;
  messageId: string;
  members?: WorkspaceUser[];
  onClose: () => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["thread", messageId],
    queryFn: () => getThread(messageId),
  });

  return (
    <aside className="flex h-full w-full flex-col border-l border-border bg-card lg:w-96">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3">
        <div>
          <h3 className="text-sm font-semibold">Thread</h3>
          <p className="text-xs text-muted-foreground">Replies stay in this channel</p>
        </div>
        <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close thread">
          <X className="size-4" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-2">
        {isLoading ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">Loading thread…</p>
        ) : data ? (
          <>
            <MessageItem
              message={data.parent}
              showThreadButton={false}
              channelMembers={members}
            />
            <div className="mx-3 my-2 border-t border-border pt-2 text-xs font-medium text-muted-foreground">
              {data.replies.length}{" "}
              {data.replies.length === 1 ? "reply" : "replies"}
            </div>
            {data.replies.map((reply) => (
              <MessageItem
                key={reply._id}
                message={reply}
                showThreadButton={false}
                dense
                channelMembers={members}
              />
            ))}
          </>
        ) : (
          <p className="px-3 py-6 text-sm text-muted-foreground">Thread not found</p>
        )}
      </div>

      <MessageComposer
        channelId={channelId}
        members={members}
        parentMessageId={messageId}
        placeholder="Reply in thread…"
        compact
      />
    </aside>
  );
}
