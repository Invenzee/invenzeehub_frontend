"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  ClipboardList,
  LayoutGrid,
  MessageSquare,
  MoveRight,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAllReadNotifications,
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { ApiError } from "@/lib/api";
import { formatNotificationType } from "@/lib/constants";
import type { Notification, NotificationType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const typeIcons: Record<NotificationType, React.ElementType> = {
  mention: AtSign,
  assigned: UserPlus,
  due_soon: CalendarClock,
  comment: MessageSquare,
  card_moved: MoveRight,
  message: MessageSquare,
  board_invite: LayoutGrid,
  board_delete_request: ClipboardList,
  board_delete_approved: Check,
  board_delete_rejected: X,
};

function notificationHref(notification: Notification): string | null {
  if (notification.type === "board_delete_request") return "/approvals";
  return null;
}

function timeAgo(date: string) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function NotificationRow({
  notification,
  compact,
  onAction,
}: {
  notification: Notification;
  compact?: boolean;
  onAction?: () => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const Icon = typeIcons[notification.type] ?? Bell;
  const href = notificationHref(notification);

  const markReadMutation = useMutation({
    mutationFn: () => markNotificationRead(notification._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteNotification(notification._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
      toast.success("Notification removed");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not delete");
    },
  });

  return (
    <div
      className={cn(
        "group relative rounded-xl border transition-all",
        notification.read
          ? "border-border/60 bg-card/50"
          : "border-primary/20 bg-primary/[0.04] shadow-sm"
      )}
    >
      <button
        type="button"
        className="w-full p-3 text-left"
        onClick={() => {
          if (!notification.read) markReadMutation.mutate();
          if (href) router.push(href);
          onAction?.();
        }}
      >
        <div className="flex gap-3">
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              notification.read ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"
            )}
          >
            <Icon className="size-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p
                className={cn(
                  "text-sm leading-snug",
                  notification.read ? "font-normal text-foreground" : "font-medium text-foreground"
                )}
              >
                {notification.title || formatNotificationType(notification.type)}
              </p>
              {!notification.read ? (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
              ) : null}
            </div>
            {notification.body ? (
              <p
                className={cn(
                  "mt-0.5 text-muted-foreground",
                  compact ? "line-clamp-2 text-xs" : "text-xs"
                )}
              >
                {notification.body}
              </p>
            ) : null}
            <p className="mt-1.5 text-[0.65rem] text-muted-foreground/80">
              {timeAgo(notification.createdAt)}
            </p>
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={() => deleteMutation.mutate()}
        className="absolute top-2 right-2 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground"
        aria-label="Delete notification"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

export function NotificationPanel({
  compact = false,
  onClose,
}: {
  compact?: boolean;
  onClose?: () => void;
}) {
  const queryClient = useQueryClient();

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: getUnreadCount,
    refetchInterval: 30_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", "panel"],
    queryFn: () => listNotifications({ limit: compact ? 8 : 30 }),
    refetchInterval: 30_000,
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All marked as read");
    },
  });

  const clearReadMutation = useMutation({
    mutationFn: deleteAllReadNotifications,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Read notifications cleared");
    },
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = unreadData?.unreadCount ?? 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[0.65rem] font-semibold text-primary-foreground">
              {unreadCount}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 ? (
            <Button
              size="icon-xs"
              variant="ghost"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              title="Mark all read"
            >
              <CheckCheck className="size-3.5" />
            </Button>
          ) : null}
          {onClose ? (
            <Button size="icon-xs" variant="ghost" onClick={onClose} aria-label="Close panel">
              <X className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {isLoading ? (
          <p className="px-1 py-8 text-center text-xs text-muted-foreground">Loading...</p>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted">
              <Bell className="size-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">All caught up</p>
            <p className="mt-1 text-xs text-muted-foreground">No notifications yet</p>
          </div>
        ) : (
          notifications.map((n) => (
            <NotificationRow key={n._id} notification={n} compact={compact} />
          ))
        )}
      </div>

      <div className="space-y-2 border-t border-border/80 p-3">
        {notifications.some((n) => n.read) ? (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => clearReadMutation.mutate()}
            disabled={clearReadMutation.isPending}
          >
            Clear read
          </Button>
        ) : null}
        <Button render={<Link href="/notifications" />} variant="secondary" size="sm" className="w-full">
          View all notifications
        </Button>
      </div>
    </div>
  );
}

export { NotificationRow, timeAgo };
