"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/providers/auth-provider";
import { updateMe } from "@/lib/api/users";
import { ApiError } from "@/lib/api";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  className,
  collapsed,
  surface = "sidebar",
}: {
  className?: string;
  collapsed?: boolean;
  surface?: "sidebar" | "header";
}) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { user, refreshUser } = useAuth();
  const isDark = (resolvedTheme ?? theme) === "dark";

  useEffect(() => {
    const saved = user?.uiPrefs?.theme;
    if (saved && saved !== theme) {
      setTheme(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uiPrefs?.theme]);

  async function toggle() {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    try {
      await updateMe({ uiPrefs: { theme: next } });
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save theme");
    }
  }

  const sidebarStyles = collapsed
    ? "size-9 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
    : "h-9 w-full gap-2 px-3 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

  const headerStyles = "size-9 text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={toggle}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={cn(
              "inline-flex items-center justify-center rounded-lg transition-colors",
              surface === "header" ? headerStyles : sidebarStyles,
              className
            )}
          />
        }
      >
        {isDark ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />}
        {surface === "sidebar" && !collapsed ? (
          <span>{isDark ? "Light mode" : "Dark mode"}</span>
        ) : null}
      </TooltipTrigger>
      <TooltipContent side={collapsed || surface === "header" ? "bottom" : "top"}>
        {isDark ? "Switch to light mode" : "Switch to dark mode"}
      </TooltipContent>
    </Tooltip>
  );
}
