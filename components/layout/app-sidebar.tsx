"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { ADMIN_ROLES } from "@/lib/constants";
import { getChatUnreadSummary } from "@/lib/api/channels";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const mainNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/workspaces", label: "Workspaces", icon: Briefcase },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/users", label: "Users", icon: Users, adminOnly: true },
  { href: "/approvals", label: "Approvals", icon: CheckSquare, adminOnly: true },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export const SIDEBAR_EXPANDED = 256;
export const SIDEBAR_COLLAPSED = 72;

export function AppSidebar({
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapse,
}: {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const isCollapsed = Boolean(collapsed);

  const { data: chatUnread } = useQuery({
    queryKey: ["chat", "unread-summary"],
    queryFn: getChatUnreadSummary,
    refetchInterval: 60_000,
    enabled: Boolean(user),
  });
  const chatUnreadTotal = chatUnread?.totalUnread ?? 0;

  const initials = user?.name
    ?.split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3">
        {!isCollapsed ? (
          <Link
            href="/dashboard"
            onClick={onMobileClose}
            className="flex min-w-0 flex-1 items-center"
            aria-label="InvenzeeHub"
          >
            <Image
              src="/logo.png"
              alt="InvenzeeHub"
              width={180}
              height={40}
              className="h-9 w-full max-w-full object-contain object-left"
              priority
            />
          </Link>
        ) : (
          <div></div>
        )}

        {onMobileClose ? (
          <button
            type="button"
            onClick={onMobileClose}
            className="shrink-0 rounded-lg p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        ) : null}

        {onToggleCollapse ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className={cn(
                    "hidden shrink-0 items-center justify-center rounded-lg p-1.5 text-sidebar-foreground/60 transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:inline-flex",
                    isCollapsed && "mx-auto"
                  )}
                  aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                />
              }
            >
              {isCollapsed ? (
                <ChevronRight className="size-4" />
              ) : (
                <ChevronLeft className="size-4" />
              )}
            </TooltipTrigger>
            <TooltipContent side="right">
              {isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {!isCollapsed ? (
          <p className="px-4 pt-4 text-[0.65rem] font-semibold tracking-wider text-sidebar-foreground/40 uppercase">
            Menu
          </p>
        ) : null}

        <nav
          className={cn(
            "flex-1 space-y-1 overflow-hidden p-2",
            isCollapsed && "px-1.5"
          )}
        >
          {mainNav
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              const className = cn(
                "flex items-center gap-3 rounded-xl text-sm font-medium transition-all",
                isCollapsed ? "justify-center px-0 py-2.5" : "px-3 py-2.5",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm ring-1 ring-brand-accent/30"
                  : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
              );

              if (isCollapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger
                      render={
                        <Link
                          href={item.href}
                          onClick={onMobileClose}
                          className={cn(className, "relative")}
                          aria-label={item.label}
                        />
                      }
                    >
                      <Icon className="size-4 shrink-0" />
                      {item.href === "/chat" && chatUnreadTotal > 0 ? (
                        <span className="absolute top-1 right-1 size-2 rounded-full bg-cyan-400" />
                      ) : null}
                    </TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onMobileClose}
                  className={className}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.href === "/chat" && chatUnreadTotal > 0 ? (
                    <span className="rounded-full bg-cyan-500/90 px-1.5 py-0.5 text-[0.65rem] font-semibold text-white">
                      {chatUnreadTotal > 99 ? "99+" : chatUnreadTotal}
                    </span>
                  ) : null}
                </Link>
              );
            })}
        </nav>

        <div
          className={cn(
            "shrink-0 space-y-1 border-t border-sidebar-border p-2",
            isCollapsed && "px-1.5"
          )}
        >
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  href="/profile"
                  onClick={onMobileClose}
                  className={cn(
                    "flex items-center rounded-xl transition-all",
                    isCollapsed ? "justify-center p-2" : "gap-3 px-3 py-2.5",
                    pathname.startsWith("/profile")
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
                  )}
                  aria-label="Profile settings"
                />
              }
            >
              <Avatar className="size-8 border border-white/20">
                {user?.avatarUrl ? (
                  <AvatarImage src={user.avatarUrl} alt={user.name} />
                ) : null}
                <AvatarFallback className="bg-white/10 text-xs text-white">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed ? (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-sidebar-foreground/45">
                      {user?.email}
                    </p>
                  </div>
                  <Settings className="size-4 shrink-0 opacity-40" />
                </>
              ) : null}
            </TooltipTrigger>
            <TooltipContent side={isCollapsed ? "right" : "top"}>
              Profile settings
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => logout()}
                  className={cn(
                    "flex w-full items-center rounded-xl text-sm font-medium text-sidebar-foreground/65 transition-all hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
                    isCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5"
                  )}
                  aria-label="Log out"
                />
              }
            >
              <LogOut className="size-4" />
              {!isCollapsed ? "Log out" : null}
            </TooltipTrigger>
            <TooltipContent side={isCollapsed ? "right" : "top"}>
              Log out
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </>
  );

  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onMobileClose}
          aria-hidden
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200",
          isCollapsed ? "w-[72px]" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
