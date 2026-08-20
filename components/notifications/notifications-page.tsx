"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCheck, Trash2 } from "lucide-react";
import {
  deleteAllNotifications,
  deleteAllReadNotifications,
  listNotifications,
  markAllNotificationsRead,
} from "@/lib/api/notifications";
import { ApiError } from "@/lib/api";
import { NOTIFICATION_TYPES } from "@/lib/constants";
import type { NotificationType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationRow } from "@/components/notifications/notification-panel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataToolbar } from "@/components/data-table";

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [typeFilter, setTypeFilter] = useState<NotificationType | "all">("all");

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", "page", filter, typeFilter],
    queryFn: () =>
      listNotifications({
        limit: 50,
        read: filter === "all" ? undefined : filter === "read",
        type: typeFilter === "all" ? undefined : typeFilter,
      }),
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

  const clearAllMutation = useMutation({
    mutationFn: deleteAllNotifications,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications cleared");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not clear");
    },
  });

  const notifications = data?.notifications ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Stay updated on assignments, mentions, and activity
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markAllMutation.mutate()}
                  disabled={markAllMutation.isPending}
                />
              }
            >
              <CheckCheck className="size-4" />
              Mark all read
            </TooltipTrigger>
            <TooltipContent>Mark every notification as read</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => clearReadMutation.mutate()}
                  disabled={clearReadMutation.isPending}
                />
              }
            >
              <Trash2 className="size-4" />
              Clear read
            </TooltipTrigger>
            <TooltipContent>Delete all read notifications</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <DataToolbar
        hideSearch
        tabs={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread" },
          { value: "read", label: "Read" },
        ]}
        activeTab={filter}
        onTabChange={(v) => setFilter(v as typeof filter)}
        trailing={
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as NotificationType | "all")}
          >
            <SelectTrigger className="w-[180px]" aria-label="Filter by type">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {NOTIFICATION_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <Card className="border-border/80 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">
            {data?.meta?.total ?? notifications.length} notification
            {(data?.meta?.total ?? notifications.length) === 1 ? "" : "s"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No notifications match your filters.
            </p>
          ) : (
            notifications.map((n) => <NotificationRow key={n._id} notification={n} />)
          )}
        </CardContent>
      </Card>

      {notifications.length > 0 ? (
        <div className="flex justify-end">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (confirm("Delete all notifications?")) clearAllMutation.mutate();
                  }}
                  disabled={clearAllMutation.isPending}
                />
              }
            >
              Clear all notifications
            </TooltipTrigger>
            <TooltipContent>Permanently delete all notifications</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
    </div>
  );
}
