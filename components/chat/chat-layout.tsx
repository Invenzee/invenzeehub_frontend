"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Hash,
  Lock,
  Menu,
  Pin,
  Search,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  getChannel,
  joinChannel,
  markChannelRead,
  muteChannel,
  unmuteChannel,
  updateChannel,
} from "@/lib/api/channels";
import { getMessage } from "@/lib/api/messages";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { useSocket } from "@/providers/socket-provider";
import { ADMIN_ROLES } from "@/lib/constants";
import { channelDisplayName } from "@/components/chat/chat-utils";
import { ChannelList } from "@/components/chat/channel-list";
import { MessageList } from "@/components/chat/message-list";
import { MessageComposer } from "@/components/chat/message-composer";
import { ThreadPanel } from "@/components/chat/thread-panel";
import { InviteMembersDialog } from "@/components/chat/invite-members-dialog";
import { MessageSearch } from "@/components/chat/message-search";
import { PinsPanel } from "@/components/chat/pins-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getUnreadCount } from "@/lib/api/notifications";
import { cn } from "@/lib/utils";

export function ChatLayout({ channelId }: { channelId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { joinChannel: socketJoin, leaveChannel: socketLeave } = useSocket();
  const queryClient = useQueryClient();
  const [threadId, setThreadId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pinsOpen, setPinsOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState("");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(!channelId);

  const messageParam = searchParams.get("message");
  const threadParam = searchParams.get("thread");

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: getUnreadCount,
    refetchInterval: 60_000,
  });

  const {
    data: channel,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["channel", channelId],
    queryFn: () => getChannel(channelId!),
    enabled: Boolean(channelId),
  });

  const joinMutation = useMutation({
    mutationFn: () => joinChannel(channelId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["channel", channelId] });
      toast.success("Joined channel");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to join");
    },
  });

  const muteMutation = useMutation({
    mutationFn: () =>
      channel?.isMuted ? unmuteChannel(channelId!) : muteChannel(channelId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["channel", channelId] });
      toast.success(channel?.isMuted ? "Channel unmuted" : "Channel muted");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to update mute");
    },
  });

  const topicMutation = useMutation({
    mutationFn: () => updateChannel(channelId!, { topic: topicDraft.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channel", channelId] });
      setEditingTopic(false);
      toast.success("Topic updated");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to update topic");
    },
  });

  useEffect(() => {
    setPinsOpen(false);
    setSearchOpen(false);
    setEditingTopic(false);
    if (channelId) setMobileChannelsOpen(false);
  }, [channelId]);

  useEffect(() => {
    if (!channelId || !channel?.isMember) return;
    socketJoin(channelId);
    markChannelRead(channelId)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["channels"] });
        queryClient.invalidateQueries({ queryKey: ["chat", "unread-summary"] });
      })
      .catch(() => {});
    return () => socketLeave(channelId);
  }, [channelId, channel?.isMember, socketJoin, socketLeave, queryClient]);

  useEffect(() => {
    if (!channelId) return;
    if (threadParam) setThreadId(threadParam);
    if (messageParam) {
      setHighlightId(messageParam);
      getMessage(messageParam)
        .then((msg) => {
          if (msg.parentMessage && !threadParam) setThreadId(msg.parentMessage);
          requestAnimationFrame(() => {
            document
              .getElementById(`message-${messageParam}`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        })
        .catch(() => {});
      const t = setTimeout(() => setHighlightId(null), 4000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [channelId, messageParam, threadParam]);

  const title = channel ? channelDisplayName(channel, user?._id) : "Chat";
  const isMember = channel?.isMember !== false;
  const canInvite = channel && channel.type !== "dm" && isMember;
  const canEditTopic =
    channel &&
    channel.type !== "dm" &&
    isMember &&
    (user?._id ===
      (typeof channel.createdBy === "string"
        ? channel.createdBy
        : channel.createdBy?._id) ||
      (user && ADMIN_ROLES.includes(user.role)));

  return (
    <div className="flex h-[calc(100vh)] min-h-0 w-full overflow-hidden bg-background">
      <div
        className={cn(
          "absolute inset-y-0 left-0 z-30 w-[min(100%,18rem)] lg:static lg:z-auto lg:block lg:w-64",
          mobileChannelsOpen ? "block" : "hidden lg:block"
        )}
      >
        <ChannelList
          activeChannelId={channelId}
          onSelectChannel={(id) => {
            router.push(`/chat/${id}`);
            setMobileChannelsOpen(false);
          }}
        />
      </div>

      {mobileChannelsOpen ? (
        <button
          type="button"
          className="absolute inset-0 z-20 bg-black/40 lg:hidden"
          aria-label="Close channels"
          onClick={() => setMobileChannelsOpen(false)}
        />
      ) : null}

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-card/90 px-3 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              size="icon-sm"
              variant="outline"
              className="lg:hidden"
              onClick={() => setMobileChannelsOpen(true)}
              aria-label="Open channels"
            >
              <Menu className="size-4" />
            </Button>
            {channel ? (
              <>
                {channel.type === "private" ? (
                  <Lock className="size-4 shrink-0 text-muted-foreground" />
                ) : channel.type === "public" ? (
                  <Hash className="size-4 shrink-0 text-muted-foreground" />
                ) : null}
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold">{title}</h1>
                  {channel.type !== "dm" ? (
                    editingTopic ? (
                      <form
                        className="mt-0.5 flex items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          topicMutation.mutate();
                        }}
                      >
                        <Input
                          value={topicDraft}
                          onChange={(e) => setTopicDraft(e.target.value)}
                          className="h-7 text-xs"
                          maxLength={250}
                          autoFocus
                          placeholder="Add a topic…"
                        />
                        <Button size="sm" type="submit" disabled={topicMutation.isPending}>
                          Save
                        </Button>
                        <Button
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={() => setEditingTopic(false)}
                        >
                          Cancel
                        </Button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="truncate text-left text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          if (!canEditTopic) return;
                          setTopicDraft(channel.topic || "");
                          setEditingTopic(true);
                        }}
                        title={canEditTopic ? "Edit topic" : undefined}
                      >
                        {channel.topic ||
                          `${channel.members?.length || 0} members${
                            canEditTopic ? " · add a topic" : ""
                          }`}
                      </button>
                    )
                  ) : null}
                </div>
              </>
            ) : (
              <h1 className="text-sm font-semibold">Chat</h1>
            )}
          </div>

          <div className="flex items-center gap-1">
            {channelId && isMember ? (
              <>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-label="Search messages"
                >
                  <Search className="size-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setPinsOpen((v) => !v)}
                  aria-label="Pinned messages"
                >
                  <Pin className="size-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => muteMutation.mutate()}
                  aria-label={channel?.isMuted ? "Unmute" : "Mute"}
                >
                  {channel?.isMuted ? (
                    <VolumeX className="size-4" />
                  ) : (
                    <Volume2 className="size-4" />
                  )}
                </Button>
              </>
            ) : null}
            {canInvite ? (
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => setInviteOpen(true)}
                aria-label="Invite members"
              >
                <UserPlus className="size-4" />
              </Button>
            ) : null}
            <div className="hidden sm:block">
              <ThemeToggle surface="header" />
            </div>
            <NotificationBell unreadCount={unreadData?.unreadCount ?? 0} />
          </div>
        </header>

        {searchOpen && channelId ? (
          <MessageSearch
            channelId={channelId}
            onClose={() => setSearchOpen(false)}
            onSelectMessage={(msgId, chId, parentId) => {
              const qs = new URLSearchParams({ message: msgId });
              if (parentId) qs.set("thread", parentId);
              router.push(`/chat/${chId}?${qs.toString()}`);
            }}
          />
        ) : null}

        {channelId ? (
          <PinsPanel
            channelId={channelId}
            open={pinsOpen}
            onClose={() => setPinsOpen(false)}
            onJump={(msgId) => {
              setHighlightId(msgId);
              document
                .getElementById(`message-${msgId}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        ) : null}

        {!channelId ? (
          <EmptyChat onBrowse={() => setMobileChannelsOpen(true)} />
        ) : isLoading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            Loading channel…
          </div>
        ) : error || !channel ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="font-medium">Channel unavailable</p>
            <p className="text-sm text-muted-foreground">
              {error instanceof ApiError
                ? error.message
                : "You may not have access to this channel."}
            </p>
          </div>
        ) : !isMember ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <Users className="size-8 text-muted-foreground" />
            <div>
              <p className="font-medium">#{channel.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Join this public channel to read and send messages.
              </p>
            </div>
            <Button
              onClick={() => joinMutation.mutate()}
              disabled={joinMutation.isPending}
            >
              {joinMutation.isPending ? "Joining…" : "Join channel"}
            </Button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              <MessageList
                channelId={channelId}
                onOpenThread={setThreadId}
                highlightMessageId={highlightId}
                members={channel.members || []}
              />
              <MessageComposer
                channelId={channelId}
                members={channel.members || []}
                placeholder={`Message ${
                  channel.type === "dm" ? title : `#${channel.name}`
                }`}
              />
            </div>
            {threadId ? (
              <div className="absolute inset-y-14 right-0 z-10 w-full border-l border-border bg-card shadow-xl lg:static lg:inset-auto lg:z-auto lg:w-96 lg:shadow-none">
                <ThreadPanel
                  channelId={channelId}
                  messageId={threadId}
                  members={channel.members || []}
                  onClose={() => setThreadId(null)}
                />
              </div>
            ) : null}
          </div>
        )}
      </div>

      {channel && canInvite ? (
        <InviteMembersDialog
          open={inviteOpen}
          onOpenChange={setInviteOpen}
          channel={channel}
        />
      ) : null}
    </div>
  );
}

function EmptyChat({ onBrowse }: { onBrowse: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="rounded-2xl bg-muted/60 p-4">
        <Hash className="size-8 text-muted-foreground" />
      </div>
      <div>
        <p className="text-lg font-semibold tracking-tight">Welcome to Chat</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Pick a channel, start a DM, or create a new public/private channel for
          the team.
        </p>
      </div>
      <Button className="lg:hidden" onClick={onBrowse}>
        Browse channels
      </Button>
    </div>
  );
}
