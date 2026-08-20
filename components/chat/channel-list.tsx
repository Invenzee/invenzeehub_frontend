"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Hash,
  Lock,
  MessageSquare,
  Plus,
  Search,
  UserRound,
  VolumeX,
} from "lucide-react";
import { listChannels, joinChannel } from "@/lib/api/channels";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { useSocket } from "@/providers/socket-provider";
import type { Channel } from "@/lib/types";
import { channelDisplayName } from "@/components/chat/chat-utils";
import { CreateChannelDialog } from "@/components/chat/create-channel-dialog";
import { DmUserPicker } from "@/components/chat/dm-user-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

export function ChannelList({
  activeChannelId,
  onSelectChannel,
}: {
  activeChannelId?: string | null;
  onSelectChannel: (channelId: string) => void;
}) {
  const { user } = useAuth();
  const { isOnline } = useSocket();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [dmOpen, setDmOpen] = useState(false);

  const { data: channels = [], isLoading } = useQuery({
    queryKey: ["channels"],
    queryFn: listChannels,
  });

  const joinMutation = useMutation({
    mutationFn: (id: string) => joinChannel(id),
    onSuccess: (channel) => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      onSelectChannel(channel._id);
      toast.success(`Joined #${channel.name}`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to join");
    },
  });

  const { memberChannels, discoverChannels, dmChannels } = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const match = (c: Channel) => {
      const label = channelDisplayName(c, user?._id).toLowerCase();
      return !q || label.includes(q);
    };

    const member = channels.filter(
      (c) => c.isMember !== false && c.type !== "dm" && match(c)
    );
    const discover = channels.filter(
      (c) => c.type === "public" && c.isMember === false && match(c)
    );
    const dms = channels.filter(
      (c) => c.type === "dm" && c.isMember !== false && match(c)
    );
    return { memberChannels: member, discoverChannels: discover, dmChannels: dms };
  }, [channels, filter, user?._id]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-[#0f1729] text-sidebar-foreground lg:w-64">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-cyan-300" />
          <h2 className="text-sm font-semibold tracking-tight text-white">Chat</h2>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => setDmOpen(true)}
            aria-label="New message"
          >
            <UserRound className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => setCreateOpen(true)}
            aria-label="Create channel"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      <div className="border-b border-white/10 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/40" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter…"
            className="h-8 border-white/10 bg-white/5 pl-8 text-white placeholder:text-white/40"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-2">
        {isLoading ? (
          <p className="px-2 py-4 text-xs text-white/50">Loading channels…</p>
        ) : (
          <>
            <ChannelSection title="Channels">
              {memberChannels.length === 0 ? (
                <p className="px-2 py-1 text-xs text-white/40">No channels yet</p>
              ) : (
                memberChannels.map((channel) => (
                  <ChannelRow
                    key={channel._id}
                    channel={channel}
                    active={channel._id === activeChannelId}
                    currentUserId={user?._id}
                    onClick={() => onSelectChannel(channel._id)}
                  />
                ))
              )}
            </ChannelSection>

            {discoverChannels.length > 0 ? (
              <ChannelSection title="Browse public">
                {discoverChannels.map((channel) => (
                  <ChannelRow
                    key={channel._id}
                    channel={channel}
                    active={false}
                    currentUserId={user?._id}
                    actionLabel="Join"
                    onAction={() => joinMutation.mutate(channel._id)}
                    onClick={() => joinMutation.mutate(channel._id)}
                  />
                ))}
              </ChannelSection>
            ) : null}

            <ChannelSection title="Direct messages">
              {dmChannels.length === 0 ? (
                <p className="px-2 py-1 text-xs text-white/40">No DMs yet</p>
              ) : (
                dmChannels.map((channel) => {
                  const other = channel.members?.find((m) => m._id !== user?._id);
                  return (
                    <ChannelRow
                      key={channel._id}
                      channel={channel}
                      active={channel._id === activeChannelId}
                      currentUserId={user?._id}
                      online={other ? isOnline(other._id) : undefined}
                      onClick={() => onSelectChannel(channel._id)}
                    />
                  );
                })
              )}
            </ChannelSection>
          </>
        )}
      </div>

      <CreateChannelDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={onSelectChannel}
      />
      <DmUserPicker open={dmOpen} onOpenChange={setDmOpen} onOpened={onSelectChannel} />
    </aside>
  );
}

function ChannelSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="px-2 pb-1 text-[0.65rem] font-semibold tracking-wider text-white/40 uppercase">
        {title}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function ChannelRow({
  channel,
  active,
  currentUserId,
  onClick,
  actionLabel,
  onAction,
  online,
}: {
  channel: Channel;
  active: boolean;
  currentUserId?: string;
  onClick: () => void;
  actionLabel?: string;
  onAction?: () => void;
  online?: boolean;
}) {
  const label = channelDisplayName(channel, currentUserId);
  const dmOther =
    channel.type === "dm"
      ? channel.members?.find((m) => m._id !== currentUserId)
      : null;
  const unread = channel.unreadCount || 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
        active
          ? "bg-cyan-500/20 text-white"
          : "text-white/70 hover:bg-white/10 hover:text-white",
        channel.isMuted && "opacity-70"
      )}
    >
      {channel.type === "dm" && dmOther ? (
        <UserAvatar
          name={dmOther.name}
          avatarUrl={dmOther.avatarUrl}
          size="sm"
          online={online}
        />
      ) : channel.type === "private" ? (
        <Lock className="size-3.5 shrink-0 opacity-70" />
      ) : (
        <Hash className="size-3.5 shrink-0 opacity-70" />
      )}
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          unread > 0 && !active && "font-semibold text-white"
        )}
      >
        {label}
      </span>
      {channel.isMuted ? <VolumeX className="size-3 shrink-0 text-white/40" /> : null}
      {unread > 0 ? (
        <span className="min-w-5 rounded-full bg-cyan-500 px-1.5 py-0.5 text-center text-[0.65rem] font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
      {actionLabel && onAction ? (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onAction();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation();
              onAction();
            }
          }}
          className="rounded px-1.5 py-0.5 text-[0.65rem] font-medium text-cyan-300 opacity-0 transition-opacity group-hover:opacity-100"
        >
          {actionLabel}
        </span>
      ) : null}
    </button>
  );
}
