"use client";

import { useState, useRef, useEffect } from "react";
import { Bell } from "lucide-react";
import { NotificationPanel } from "@/components/notifications/notification-panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NotificationBell({
  unreadCount,
  variant = "default",
}: {
  unreadCount: number;
  variant?: "default" | "dark";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Button
        size="icon-sm"
        variant={variant === "dark" ? "ghost" : "outline"}
        className={cn(
          "relative",
          variant === "dark" && "border-white/20 text-white hover:bg-white/10 hover:text-white",
          open && variant === "dark" ? "bg-white/10" : open && "bg-muted"
        )}
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
      >
        <Bell className="size-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[0.6rem] font-bold text-primary-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </Button>

      {open ? (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[min(100vw-2rem,380px)] overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
        >
          <NotificationPanel compact onClose={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}
