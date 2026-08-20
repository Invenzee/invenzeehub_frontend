"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const STATUS_STYLES: Record<string, string> = {
  green:
    "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-transparent dark:bg-emerald-500/20 dark:text-emerald-300",
  red: "border-rose-300 bg-rose-100 text-rose-800 dark:border-transparent dark:bg-rose-500/20 dark:text-rose-300",
  orange:
    "border-orange-300 bg-orange-100 text-orange-800 dark:border-transparent dark:bg-orange-500/20 dark:text-orange-300",
  yellow:
    "border-amber-300 bg-amber-100 text-amber-900 dark:border-transparent dark:bg-amber-500/20 dark:text-amber-300",
  cyan: "border-cyan-300 bg-cyan-100 text-cyan-900 dark:border-transparent dark:bg-[#62C6DE]/20 dark:text-[#62C6DE]",
  gray: "border-slate-300 bg-slate-100 text-slate-700 dark:border-transparent dark:bg-muted dark:text-muted-foreground",
};

export type StatusTone = keyof typeof STATUS_STYLES;

export function StatusBadge({
  children,
  tone = "gray",
  className,
}: {
  children: React.ReactNode;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <Badge
      className={cn("border font-semibold capitalize", STATUS_STYLES[tone], className)}
      variant="outline"
    >
      {children}
    </Badge>
  );
}

export function statusToneFor(value?: string | null): StatusTone {
  const v = (value ?? "").toLowerCase();
  if (!v) return "gray";
  if (["active", "done", "completed", "high", "approved"].includes(v)) return "green";
  if (["disabled", "archived", "low", "overdue", "rejected"].includes(v)) return "red";
  if (["invited", "pending", "medium", "in_progress", "in progress"].includes(v))
    return "orange";
  if (["paused", "on_hold", "warning"].includes(v)) return "yellow";
  return "cyan";
}
