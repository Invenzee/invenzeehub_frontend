"use client";

import { Calendar, MessageSquare, Paperclip } from "lucide-react";
import type { KanbanCard } from "@/lib/types";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

export function KanbanCardItem({
  card,
  onClick,
  dragHandleProps,
}: {
  card: KanbanCard;
  onClick: () => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement> | null;
}) {
  const dueDate = card.dueDate ? new Date(card.dueDate) : null;
  const now = Date.now();
  const overdue = Boolean(dueDate && dueDate.getTime() < now && !card.dueComplete);
  const dueSoon = Boolean(
    dueDate &&
      dueDate.getTime() >= now &&
      dueDate.getTime() < now + 86400000 * 2 &&
      !card.dueComplete
  );

  const checklist = card.checklist ?? [];
  const labels = card.labels ?? [];
  const assignees = card.assignees ?? [];

  const checklistDone = checklist.filter((c) => c.done).length;
  const hasChecklist = checklist.length > 0;
  const hasMeta =
    card.dueDate ||
    hasChecklist ||
    (card.commentCount ?? 0) > 0 ||
    (card.attachmentCount ?? 0) > 0;

  const showLabelNames = labels.some((l) => l.name?.trim());

  return (
    <div
      {...dragHandleProps}
      onClick={onClick}
      className="group cursor-pointer overflow-hidden rounded-lg bg-[#22272b] shadow-md ring-1 ring-white/5 transition hover:ring-white/15"
    >
      {card.coverUrl ? (
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/20">
          <img
            src={card.coverUrl}
            alt=""
            className="h-full w-full object-cover object-top"
          />
        </div>
      ) : null}

      <div className="p-2.5">
        {labels.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1">
            {labels.slice(0, 5).map((label) =>
              showLabelNames ? (
                <span
                  key={`${label.name}-${label.color}`}
                  className="max-w-full truncate rounded px-1.5 py-0.5 text-[0.65rem] font-medium text-white"
                  style={{ backgroundColor: label.color }}
                  title={label.name}
                >
                  {label.name}
                </span>
              ) : (
                <span
                  key={`${label.name}-${label.color}`}
                  className="h-2 min-w-[32px] rounded-full px-0"
                  style={{ backgroundColor: label.color }}
                />
              )
            )}
          </div>
        ) : null}

        <div className="flex items-end justify-between gap-2">
          <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-white/95">
            {card.title}
          </p>
          {assignees.length > 0 ? (
            <div className="flex shrink-0 -space-x-1 self-end">
              {assignees.slice(0, 3).map((user) => (
                <UserAvatar
                  key={user._id}
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />
              ))}
            </div>
          ) : null}
        </div>

        {hasMeta ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.7rem] text-white/55">
            {card.dueDate ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded px-1.5 py-0.5",
                  card.dueComplete && "bg-emerald-500/20 text-emerald-300",
                  overdue && "bg-rose-500/25 text-rose-300",
                  dueSoon && !overdue && "bg-amber-500/20 text-amber-300",
                  !card.dueComplete && !overdue && !dueSoon && "bg-white/10"
                )}
              >
                <Calendar className="size-3" />
                {new Date(card.dueDate).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            ) : null}
            {hasChecklist ? (
              <span>
                ☑ {checklistDone}/{checklist.length}
              </span>
            ) : null}
            {(card.commentCount ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-0.5">
                <MessageSquare className="size-3" />
                {card.commentCount}
              </span>
            ) : null}
            {(card.attachmentCount ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-0.5">
                <Paperclip className="size-3" />
                {card.attachmentCount}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
