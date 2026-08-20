"use client";

import { ChevronsUp } from "lucide-react";
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const AVATAR_COLORS = [
  "bg-sky-600",
  "bg-rose-600",
  "bg-amber-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-cyan-600",
  "bg-orange-600",
  "bg-pink-600",
];

function colorForName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function UserAvatar({
  name,
  avatarUrl,
  className,
  size = "md",
  showManagerBadge = false,
  online,
}: {
  name: string;
  avatarUrl?: string | null;
  className?: string;
  size?: "sm" | "md" | "lg";
  showManagerBadge?: boolean;
  online?: boolean;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sizeClass =
    size === "sm" ? "size-6 text-[0.55rem]" : size === "lg" ? "size-10 text-sm" : "size-8 text-xs";

  return (
    <Avatar className={cn("relative", sizeClass, "border border-white/20", className)}>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
      <AvatarFallback className={cn("font-semibold text-white", colorForName(name))}>
        {initials}
      </AvatarFallback>
      {showManagerBadge ? (
        <AvatarBadge className="size-3.5 bg-[#1d2125] text-white ring-1 ring-white/40 group-data-[size=sm]/avatar:size-2.5 group-data-[size=sm]/avatar:[&>svg]:block group-data-[size=sm]/avatar:[&>svg]:size-2">
          <ChevronsUp className="size-2.5" strokeWidth={2.5} />
        </AvatarBadge>
      ) : null}
      {online !== undefined ? (
        <span
          className={cn(
            "absolute right-0 bottom-0 size-2 rounded-full ring-2 ring-background",
            online ? "bg-emerald-500" : "bg-zinc-400"
          )}
          aria-hidden
        />
      ) : null}
    </Avatar>
  );
}
