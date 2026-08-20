"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Briefcase, Plus, Users } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { listNotifications } from "@/lib/api/notifications";
import { listUsers } from "@/lib/api/users";
import { listWorkspaces } from "@/lib/api/workspaces";
import { ADMIN_ROLES, formatRole } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NotificationRow } from "@/components/notifications/notification-panel";
import {
  StatusBadge,
  statusToneFor,
} from "@/components/data-table/status-badge";
import { RowActionButton } from "@/components/data-table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function DashboardOverview() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);

  const { data: workspacesData, isLoading: workspacesLoading } = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => listWorkspaces({ limit: 6 }),
  });

  const { data: notificationsData } = useQuery({
    queryKey: ["notifications", "dashboard"],
    queryFn: () => listNotifications({ limit: 5 }),
  });

  const { data: usersData } = useQuery({
    queryKey: ["users", "count"],
    queryFn: () => listUsers({ limit: 1 }),
    enabled: Boolean(isAdmin),
  });

  const workspaces = workspacesData?.workspaces ?? [];
  const notifications = notificationsData?.notifications ?? [];
  const unreadCount =
    notificationsData?.meta && "unreadCount" in notificationsData.meta
      ? ((notificationsData.meta as { unreadCount?: number }).unreadCount ?? 0)
      : notifications.filter((n) => !n.read).length;

  const stats = [
    {
      label: "Workspaces",
      value: workspacesData?.meta?.total ?? workspaces.length,
      icon: Briefcase,
      href: "/workspaces",
      show: true,
      tone: "cyan" as const,
    },
    {
      label: "Unread alerts",
      value: unreadCount,
      icon: Bell,
      href: "/notifications",
      show: true,
      tone: "orange" as const,
    },
    {
      label: "Team members",
      value: usersData?.meta?.total ?? "—",
      icon: Users,
      href: "/users",
      show: Boolean(isAdmin),
      tone: "green" as const,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-accent">Welcome back</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {user?.name?.split(" ")[0] ?? "there"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatRole(user?.role ?? "member")} · Manage your workspaces and
            stay on top of updates
          </p>
        </div>
        {isAdmin ? (
          <Tooltip>
            <TooltipTrigger
              render={<Button render={<Link href="/workspaces" />} />}
            >
              <Plus className="size-4" />
              New workspace
            </TooltipTrigger>
            <TooltipContent>Go to workspaces to create one</TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats
          .filter((s) => s.show)
          .map((stat) => {
            const Icon = stat.icon;
            return (
              <Link key={stat.label} href={stat.href}>
                <Card className="h-full border-border/80 shadow-sm transition-all hover:border-brand-accent/40 hover:shadow-md">
                  <CardContent className="flex items-center gap-4 pt-6">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-[#62C6DE]/15 text-[#0e7490] dark:text-[#62C6DE]">
                      <Icon className="size-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-semibold tabular-nums">
                        {stat.value}
                      </p>
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-3 xl:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent workspaces</h2>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    render={<Link href="/workspaces" />}
                    variant="ghost"
                    size="sm"
                  />
                }
              >
                View all
                <ArrowRight className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>View all workspaces</TooltipContent>
            </Tooltip>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            {workspacesLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : workspaces.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {isAdmin ? (
                  <>
                    No workspaces yet.{" "}
                    <Link
                      href="/workspaces/new"
                      className="text-brand-accent hover:underline"
                    >
                      Create one
                    </Link>
                  </>
                ) : (
                  "No workspaces yet. Ask an admin to create one."
                )}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Members</TableHead>
                    <TableHead className="w-[70px] text-right">Open</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workspaces.slice(0, 6).map((ws) => (
                    <TableRow key={ws._id}>
                      <TableCell>
                        <Link
                          href={`/workspaces/${ws._id}`}
                          className="font-medium hover:text-brand-accent"
                        >
                          {ws.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusToneFor(ws.status)}>
                          {ws.status ?? "active"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {ws.members.length}
                      </TableCell>
                      <TableCell className="text-right">
                        <RowActionButton
                          label="Open workspace"
                          href={`/workspaces/${ws._id}`}
                        >
                          <ArrowRight className="size-4" />
                        </RowActionButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        <Card className="border-border/80 shadow-sm xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Latest notifications</CardTitle>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    render={<Link href="/notifications" />}
                    variant="ghost"
                    size="sm"
                  />
                }
              >
                View all
                <ArrowRight className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>View all notifications</TooltipContent>
            </Tooltip>
          </CardHeader>
          <CardContent className="space-y-2">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Badge variant="secondary">All clear</Badge>
                <p className="mt-2 text-sm text-muted-foreground">
                  No recent notifications
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationRow key={n._id} notification={n} compact />
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
