import type { ActivityAction } from "@/lib/types";

export function formatActivityLabel(
  action: ActivityAction,
  meta: Record<string, unknown> = {}
): string {
  switch (action) {
    case "created":
      return "created this card";
    case "moved":
      return meta.listTitle
        ? `moved this card to ${String(meta.listTitle)}`
        : "moved this card";
    case "assigned":
      return "added a member";
    case "unassigned":
      return "removed a member";
    case "commented":
      return "added a comment";
    case "due_date_changed":
      return "updated the due date";
    case "priority_changed":
      return `changed priority to ${String(meta.to || "")}`.trim();
    case "label_added":
      return "updated labels";
    case "label_removed":
      return "removed a label";
    case "checklist_updated":
      return "updated the checklist";
    case "attachment_added":
      return meta.filename
        ? `attached ${String(meta.filename)}`
        : "added an attachment";
    case "attachment_removed":
      return meta.filename
        ? `removed ${String(meta.filename)}`
        : "removed an attachment";
    case "title_changed":
      return "renamed this card";
    case "description_changed":
      return "updated the description";
    case "archived":
      return "archived this card";
    case "unarchived":
      return "unarchived this card";
    case "copied":
      return "copied this card";
    case "watcher_added":
      return "started watching";
    case "watcher_removed":
      return "stopped watching";
    case "shared":
      return "shared this card";
    default:
      return String(action).replace(/_/g, " ");
  }
}
