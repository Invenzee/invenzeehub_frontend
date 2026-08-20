"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AtSign,
  Laptop,
  Layers,
  Mic,
  Plus,
  Send,
  Video,
} from "lucide-react";
import {
  createMessage,
  listRecentAttachments,
  uploadMessageAttachment,
} from "@/lib/api/messages";
import { ApiError } from "@/lib/api";
import { useSocket } from "@/providers/socket-provider";
import type { MessageAttachment, WorkspaceUser } from "@/lib/types";
import { isEmptyHtml } from "@/components/editor/rich-text-editor";
import {
  ChatRichEditor,
  type ChatRichEditorHandle,
} from "@/components/chat/chat-rich-editor";
import { AttachmentChip } from "@/components/chat/message-body";
import { VoiceRecorder } from "@/components/chat/voice-recorder";
import { RecordVideoClipModal } from "@/components/chat/record-video-clip-modal";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const FORMAT_BAR_KEY = "invenzeehub.chat.showFormatBar";

export function MessageComposer({
  channelId,
  members = [],
  parentMessageId,
  placeholder = "Message…",
  disabled,
  compact,
}: {
  channelId: string;
  members?: WorkspaceUser[];
  parentMessageId?: string | null;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const queryClient = useQueryClient();
  const { startTyping, stopTyping, typingByChannel } = useSocket();
  const editorRef = useRef<ChatRichEditorHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [html, setHtml] = useState("<p></p>");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [showFormatBar, setShowFormatBar] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(FORMAT_BAR_KEY);
      if (stored === "0") setShowFormatBar(false);
      if (stored === "1") setShowFormatBar(true);
    } catch {
      /* ignore */
    }
  }, []);

  function toggleFormatBar() {
    setShowFormatBar((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(FORMAT_BAR_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const mentionUsers = useMemo(
    () =>
      members.map((m) => ({
        id: m._id,
        name: m.name,
        avatarUrl: m.avatarUrl,
      })),
    [members]
  );

  const recentQuery = useQuery({
    queryKey: ["chat", "recent-attachments", channelId],
    queryFn: () => listRecentAttachments(channelId, 20),
    enabled: plusOpen && Boolean(channelId),
    staleTime: 30_000,
  });

  const typingUsers = (typingByChannel[channelId] || []).filter(Boolean);

  const mutation = useMutation({
    mutationFn: () => {
      const content = editorRef.current?.getHTML() || html;
      const mentions = editorRef.current?.getMentionIds() || [];
      return createMessage(channelId, {
        text: content,
        contentFormat: "html",
        mentions,
        parentMessage: parentMessageId || null,
        attachments,
      });
    },
    onSuccess: () => {
      editorRef.current?.clear();
      setHtml("<p></p>");
      setAttachments([]);
      stopTyping(channelId);
      editorRef.current?.focus();
      queryClient.invalidateQueries({ queryKey: ["messages", channelId] });
      queryClient.invalidateQueries({
        queryKey: ["chat", "recent-attachments", channelId],
      });
      if (parentMessageId) {
        queryClient.invalidateQueries({ queryKey: ["thread", parentMessageId] });
      }
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["chat", "unread-summary"] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to send");
    },
  });

  function onTypingActivity() {
    startTyping(channelId);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => stopTyping(channelId), 2000);
  }

  async function uploadFile(file: File) {
    setUploading(true);
    try {
      const name = file.name.toLowerCase();
      const rawType = (file.type || "").split(";")[0].trim().toLowerCase();
      let type = rawType;
      if (!type || type === "text/plain" || type === "application/octet-stream") {
        if (name.startsWith("voice-") || /\.(mp3|wav|ogg|m4a)$/i.test(name)) {
          type = "audio/webm";
        } else if (
          name.startsWith("clip-") ||
          /\.(webm|mp4|mov|m4v)$/i.test(name)
        ) {
          type = /\.mp4$/i.test(name) ? "video/mp4" : "video/webm";
        }
      } else if (type.startsWith("video/")) {
        type = type; // already base
      } else if (type.startsWith("audio/")) {
        type = type;
      }
      const upload =
        type && type !== file.type ? new File([file], file.name, { type }) : file;

      const uploaded = await uploadMessageAttachment(channelId, upload);
      setAttachments((prev) => {
        if (prev.length >= 5) {
          toast.error("Maximum 5 attachments per message");
          return prev;
        }
        return [...prev, uploaded];
      });
      return uploaded;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      return null;
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onPickFile(file: File | undefined) {
    if (!file) return;
    await uploadFile(file);
  }

  function attachRecent(att: MessageAttachment) {
    setAttachments((prev) => {
      if (prev.some((a) => a.url === att.url)) return prev;
      if (prev.length >= 5) {
        toast.error("Maximum 5 attachments per message");
        return prev;
      }
      return [
        ...prev,
        {
          url: att.url,
          filename: att.filename,
          size: att.size,
          mimeType: att.mimeType,
          publicId: att.publicId,
          resourceType: att.resourceType,
        },
      ];
    });
    setPlusOpen(false);
  }

  function submit() {
    const empty = editorRef.current?.isEmpty() ?? isEmptyHtml(html);
    if ((empty && !attachments.length) || disabled || mutation.isPending || uploading) {
      return;
    }
    mutation.mutate();
  }

  async function onVoiceConfirm(blob: Blob, filename: string) {
    setVoiceOpen(false);
    const file = new File([blob], filename, { type: "audio/webm" });
    await uploadFile(file);
  }

  async function onVideoComplete(file: File) {
    await uploadFile(file);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        if (!disabled && attachments.length < 5) fileRef.current?.click();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attachments.length, disabled]);

  const canSend = !isEmptyHtml(html) || attachments.length > 0;

  return (
    <div
      className={cn(
        "border-t border-border bg-card/80 p-3",
        compact && "border-t-0 p-2"
      )}
    >
      {typingUsers.length > 0 ? (
        <p className="mb-1.5 text-xs text-muted-foreground">
          {typingUsers.map((t) => t.name).join(", ")}{" "}
          {typingUsers.length === 1 ? "is" : "are"} typing…
        </p>
      ) : null}

      {attachments.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-end gap-3">
          {attachments.map((att, idx) => (
            <AttachmentChip
              key={`${att.url}-${idx}`}
              att={att}
              onRemove={() =>
                setAttachments((prev) => prev.filter((_, i) => i !== idx))
              }
            />
          ))}
        </div>
      ) : null}

      {voiceOpen ? (
        <VoiceRecorder
          className="mb-2"
          onCancel={() => setVoiceOpen(false)}
          onConfirm={onVoiceConfirm}
        />
      ) : null}

      <div className="relative overflow-hidden rounded-xl border border-border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
        <ChatRichEditor
          ref={editorRef}
          value={html}
          onChange={setHtml}
          placeholder={placeholder}
          disabled={disabled || mutation.isPending || voiceOpen}
          mentionUsers={mentionUsers}
          showFormatBar={showFormatBar}
          onSubmit={submit}
          onTyping={onTypingActivity}
          minHeight={compact ? "36px" : "44px"}
        />

        <div className="flex items-center justify-between gap-2 px-1.5 pb-1.5 pt-0.5">
          <div className="flex items-center gap-0.5">
            <DropdownMenu open={plusOpen} onOpenChange={setPlusOpen}>
              <DropdownMenuTrigger
                className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-50"
                disabled={disabled || uploading || attachments.length >= 5}
                aria-label="Add"
              >
                <Plus className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-64">
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2">
                    <Layers className="size-4" />
                    <span className="flex-1">Recent file</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-64 w-64 overflow-y-auto">
                    {recentQuery.isLoading ? (
                      <div className="px-2 py-3 text-xs text-muted-foreground">
                        Loading…
                      </div>
                    ) : (recentQuery.data || []).length === 0 ? (
                      <div className="px-2 py-3 text-xs text-muted-foreground">
                        No recent files in this chat
                      </div>
                    ) : (
                      (recentQuery.data || []).map((att) => (
                        <DropdownMenuItem
                          key={att.url}
                          className="gap-2"
                          onClick={() => attachRecent(att)}
                        >
                          <span className="truncate">{att.filename}</span>
                        </DropdownMenuItem>
                      ))
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem
                  className="gap-2"
                  onClick={() => fileRef.current?.click()}
                >
                  <Laptop className="size-4" />
                  <span className="flex-1">Upload from your computer</span>
                  <span className="text-[0.65rem] text-muted-foreground">Ctrl+O</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.txt,audio/*,video/*"
              onChange={(e) => onPickFile(e.target.files?.[0])}
            />

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className={cn(
                "size-8 text-muted-foreground",
                showFormatBar && "bg-muted text-foreground"
              )}
              aria-label={showFormatBar ? "Hide formatting" : "Show formatting"}
              title={showFormatBar ? "Hide formatting" : "Show formatting"}
              onClick={toggleFormatBar}
            >
              <span className="text-[0.7rem] font-semibold leading-none tracking-tight">
                Aa
              </span>
            </Button>

            <EmojiPickerButton
              onSelect={(emoji) => editorRef.current?.insertEmoji(emoji)}
            />

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="size-8 text-muted-foreground"
              aria-label="Mention someone"
              title="Mention someone"
              disabled={!mentionUsers.length}
              onClick={() => editorRef.current?.openMention()}
            >
              <AtSign className="size-4" />
            </Button>

            <span className="mx-1 h-4 w-px bg-border" aria-hidden />

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="size-8 text-muted-foreground"
              aria-label="Record video clip"
              title="Record video clip"
              disabled={disabled || uploading || attachments.length >= 5}
              onClick={() => setVideoOpen(true)}
            >
              <Video className="size-4" />
            </Button>

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className={cn(
                "size-8 text-muted-foreground",
                voiceOpen && "bg-muted text-foreground"
              )}
              aria-label="Record voice"
              title="Record voice"
              disabled={disabled || uploading || attachments.length >= 5}
              onClick={() => setVoiceOpen((v) => !v)}
            >
              <Mic className="size-4" />
            </Button>
          </div>

          <Button
            size="icon-sm"
            className="size-8"
            onClick={submit}
            disabled={
              !canSend ||
              disabled ||
              mutation.isPending ||
              uploading ||
              voiceOpen
            }
            aria-label="Send message"
          >
            <Send className="size-3.5" />
          </Button>
        </div>
      </div>

      <RecordVideoClipModal
        open={videoOpen}
        onOpenChange={setVideoOpen}
        onComplete={onVideoComplete}
      />
    </div>
  );
}
