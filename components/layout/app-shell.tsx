"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  AppSidebar,
  SIDEBAR_COLLAPSED,
  SIDEBAR_EXPANDED,
} from "@/components/layout/app-sidebar";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getUnreadCount } from "@/lib/api/notifications";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/workspaces": "Workspaces",
  "/users": "Users",
  "/approvals": "Approvals",
  "/notifications": "Notifications",
  "/profile": "Profile",
};

function getPageTitle(pathname: string) {
  if (pageTitles[pathname]) return pageTitles[pathname];
  if (pathname.startsWith("/workspaces/new")) return "New workspace";
  if (pathname.includes("/boards/")) return "";
  if (pathname.startsWith("/chat")) return "";
  if (pathname.startsWith("/workspaces/")) return "Workspace";
  return "InvenzeeHub";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isBoardView = pathname.includes("/boards/");
  const isChatView = pathname.startsWith("/chat");
  const isImmersive = isBoardView || isChatView;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (isImmersive) {
      setCollapsed(true);
    } else {
      setCollapsed(false);
    }
  }, [isImmersive]);

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: getUnreadCount,
    refetchInterval: 60_000,
  });

  const unreadCount = unreadData?.unreadCount ?? 0;
  const pageTitle = getPageTitle(pathname);
  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED;

  return (
    <div className="min-h-screen bg-mesh">
      <AppSidebar
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />

      <div
        className="flex min-h-screen min-w-0 flex-col transition-[padding] duration-200"
        style={{ paddingLeft: undefined }}
      >
        <div
          className={cn(
            "flex min-h-screen min-w-0 flex-1 flex-col",
            "lg:pl-[var(--sidebar-w)]"
          )}
          style={
            {
              "--sidebar-w": `${sidebarWidth}px`,
            } as React.CSSProperties
          }
        >
          {!isImmersive ? (
            <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md lg:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        size="icon-sm"
                        variant="outline"
                        className="lg:hidden"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Open menu"
                      />
                    }
                  >
                    <Menu className="size-4" />
                  </TooltipTrigger>
                  <TooltipContent>Open menu</TooltipContent>
                </Tooltip>
                {pageTitle ? (
                  <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
                    {pageTitle}
                  </h1>
                ) : null}
              </div>

              <div className="hidden max-w-md flex-1 items-center md:flex">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    placeholder="Search…"
                    className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
                    aria-label="Search"
                    readOnly
                    title="Page search is available in list views"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1">
                <div className="hidden sm:block">
                  <ThemeToggle surface="header" />
                </div>
                <NotificationBell unreadCount={unreadCount} />
              </div>
            </header>
          ) : null}

          <main
            className={
              isImmersive
                ? "min-h-0 min-w-0 flex-1 overflow-hidden"
                : "min-w-0 flex-1 overflow-y-auto p-4 lg:p-6 xl:p-8"
            }
          >
            <div className={isImmersive ? "h-full w-full" : "mx-auto max-w-7xl"}>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
