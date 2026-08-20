import type { Channel, User, WorkspaceUser } from "@/lib/types";

export function channelDisplayName(
  channel: Channel,
  currentUserId?: string | null
): string {
  if (channel.type !== "dm") {
    return channel.name || "untitled";
  }

  const others = (channel.members || []).filter(
    (m) => m._id !== currentUserId
  );
  if (others.length) {
    return others.map((m) => m.name).join(", ");
  }
  return "Direct message";
}

export function channelInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function reactionUserIds(users: (WorkspaceUser | string)[]) {
  return users.map((u) => (typeof u === "string" ? u : u._id));
}

export function mentionIdsFromText(text: string, users: User[]) {
  const found = new Set<string>();
  for (const user of users) {
    const pattern = new RegExp(`@${escapeRegExp(user.name)}\\b`, "i");
    if (pattern.test(text)) found.add(user._id);
  }
  return [...found];
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function plainTextPreview(text?: string | null, fallback = "Attachment") {
  if (!text) return fallback;
  const plain = text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  return plain || fallback;
}

export function formatMessageTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
