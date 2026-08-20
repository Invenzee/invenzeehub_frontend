"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Link2,
  MessageSquareText,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import {
  deleteMessage,
  pinMessage,
  reactToMessage,
  unpinMessage,
  updateMessage,
} from "@/lib/api/messages";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { useSocket } from "@/providers/socket-provider";
import type { ChatMessage, WorkspaceUser } from "@/lib/types";
import {
  formatMessageTime,
  reactionUserIds,
} from "@/components/chat/chat-utils";
import {
  ChatRichEditor,
  type ChatRichEditorHandle,
} from "@/components/chat/chat-rich-editor";
import { MessageAttachments, MessageBody } from "@/components/chat/message-body";
import { extractMentionIds, isEmptyHtml } from "@/components/editor/rich-text-editor";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { ADMIN_ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🎉", "👀"];

export function MessageItem({
  message,
  onOpenThread,
  showThreadButton = true,
  dense,
  highlighted,
  channelMembers = [],
}: {
  message: ChatMessage;
  onOpenThread?: (messageId: string) => void;
  showThreadButton?: boolean;
  dense?: boolean;
  highlighted?: boolean;
  channelMembers?: WorkspaceUser[];
}) {
  const { user } = useAuth();
  const { isOnline } = useSocket();
  const queryClient = useQueryClient();
  const editRef = useRef<ChatRichEditorHandle>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text);
  const [showFormatBar, setShowFormatBar] = useState(true);

  const isAuthor = user?._id === message.sender?._id;
  const canDelete = isAuthor || (user && ADMIN_ROLES.includes(user.role));
  const isPinned = Boolean(message.pinnedAt);

  const channelId =
    typeof message.channel === "string" ? message.channel : message.channel?._id;

  const mentionUsers = channelMembers.map((m) => ({
    id: m._id,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));

  function invalidate(msg: ChatMessage) {
    const ch =
      typeof msg.channel === "string" ? msg.channel : msg.channel?._id;
    if (ch) {
      queryClient.invalidateQueries({ queryKey: ["messages", ch] });
      queryClient.invalidateQueries({ queryKey: ["pins", ch] });
    }
    if (msg.parentMessage) {
      queryClient.invalidateQueries({ queryKey: ["thread", msg.parentMessage] });
    } else {
      queryClient.invalidateQueries({ queryKey: ["thread", msg._id] });
    }
  }

  const editMutation = useMutation({
    mutationFn: () => {
      const html = editRef.current?.getHTML() || draft;
      return updateMessage(message._id, {
        text: html,
        contentFormat: "html",
        mentions: extractMentionIds(html),
      });
    },
    onSuccess: () => {
      setEditing(false);
      invalidate(message);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to edit");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteMessage(message._id),
    onSuccess: () => invalidate(message),
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    },
  });

  const reactMutation = useMutation({
    mutationFn: (emoji: string) => reactToMessage(message._id, emoji),
    onSuccess: () => invalidate(message),
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to react");
    },
  });

  const pinMutation = useMutation({
    mutationFn: () => (isPinned ? unpinMessage(message._id) : pinMessage(message._id)),
    onSuccess: () => {
      invalidate(message);
      toast.success(isPinned ? "Unpinned" : "Pinned");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to update pin");
    },
  });

  async function copyLink() {
    if (!channelId) return;
    const url = `${window.location.origin}/chat/${channelId}?message=${message._id}${
      message.parentMessage ? `&thread=${message.parentMessage}` : ""
    }`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  const editInitial =
    message.contentFormat === "html" || /<\/?[a-z][\s\S]*>/i.test(message.text)
      ? message.text
      : `<p>${message.text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\n/g, "<br>")}</p>`;

  return (
    <div
      id={`message-${message._id}`}
      className={cn(
        "group relative rounded-lg px-3 py-2 hover:bg-muted/40",
        dense && "px-2 py-1.5",
        highlighted && "bg-cyan-500/10 ring-1 ring-cyan-500/30"
      )}
    >
      <div className="flex gap-3">
        <UserAvatar
          name={message.sender?.name || "?"}
          avatarUrl={message.sender?.avatarUrl}
          size="sm"
          online={message.sender?._id ? isOnline(message.sender._id) : undefined}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold">{message.sender?.name}</span>
            <span className="text-[0.7rem] text-muted-foreground">
              {formatMessageTime(message.createdAt)}
              {message.editedAt ? " · edited" : ""}
              {isPinned ? " · pinned" : ""}
            </span>
          </div>

          {editing ? (
            <div className="mt-1 space-y-2">
              <div className="overflow-hidden rounded-xl border border-border bg-background">
                <ChatRichEditor
                  ref={editRef}
                  value={draft || editInitial}
                  onChange={setDraft}
                  showFormatBar={showFormatBar}
                  mentionUsers={mentionUsers}
                  placeholder="Edit message…"
                  minHeight="72px"
                  autofocus
                  onSubmit={() => {
                    if (!isEmptyHtml(editRef.current?.getHTML() || draft)) {
                      editMutation.mutate();
                    }
                  }}
                />
                <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowFormatBar((v) => !v)}
                  >
                    {showFormatBar ? "Hide formatting" : "Show formatting"}
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(false);
                        setDraft(message.text);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={isEmptyHtml(draft) || editMutation.isPending}
                      onClick={() => editMutation.mutate()}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <MessageBody text={message.text} contentFormat={message.contentFormat} />
              <MessageAttachments
                attachments={message.attachments || []}
                sender={{
                  name: message.sender?.name,
                  avatarUrl: message.sender?.avatarUrl,
                }}
                createdAt={message.createdAt}
              />
            </>
          )}

          {message.reactions?.length ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {message.reactions.map((reaction) => {
                const ids = reactionUserIds(reaction.users);
                const mine = user?._id ? ids.includes(user._id) : false;
                return (
                  <button
                    key={reaction.emoji}
                    type="button"
                    onClick={() => reactMutation.mutate(reaction.emoji)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors",
                      mine
                        ? "border-primary/40 bg-primary/10"
                        : "border-border bg-background hover:bg-muted"
                    )}
                  >
                    <span>{reaction.emoji}</span>
                    <span className="text-muted-foreground">{ids.length}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {!editing ? (
        <div className="absolute top-1 right-2 flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="rounded px-1.5 py-0.5 text-sm hover:bg-muted"
              onClick={() => reactMutation.mutate(emoji)}
            >
              {emoji}
            </button>
          ))}
          <EmojiPickerButton
            title="Add reaction"
            buttonClassName="size-6 rounded text-muted-foreground hover:bg-muted"
            onSelect={(emoji) => reactMutation.mutate(emoji)}
          />
          {showThreadButton && !message.parentMessage && onOpenThread ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => onOpenThread(message._id)}
              aria-label="Open thread"
            >
              <MessageSquareText className="size-3.5" />
            </Button>
          ) : null}
          {!message.parentMessage ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => pinMutation.mutate()}
              aria-label={isPinned ? "Unpin" : "Pin"}
            >
              {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
            </Button>
          ) : null}
          <Button size="icon-sm" variant="ghost" onClick={copyLink} aria-label="Copy link">
            <Link2 className="size-3.5" />
          </Button>
          {isAuthor ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => {
                setDraft(editInitial);
                setEditing(true);
              }}
              aria-label="Edit"
            >
              <Pencil className="size-3.5" />
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => {
                if (confirm("Delete this message?")) deleteMutation.mutate();
              }}
              aria-label="Delete"
            >
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
