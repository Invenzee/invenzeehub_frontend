"use client";

import { useEffect, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus, Trash2 } from "lucide-react";
import type { KanbanList as KanbanListType, KanbanCard } from "@/lib/types";
import { KanbanCardItem } from "@/components/kanban/kanban-card-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function SortableCard({
  card,
  canEdit,
  onCardClick,
}: {
  card: KanbanCard;
  canEdit: boolean;
  onCardClick: (card: KanbanCard) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card._id,
    data: { type: "card", card },
    disabled: !canEdit,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <KanbanCardItem card={card} onClick={() => onCardClick(card)} />
    </div>
  );
}

export function KanbanListColumn({
  list,
  canEdit,
  onCardClick,
  onAddCard,
  onDeleteList,
  onRenameList,
}: {
  list: KanbanListType;
  index: number;
  canEdit: boolean;
  onCardClick: (card: KanbanCard) => void;
  onAddCard: (listId: string, title: string) => void;
  onDeleteList: (listId: string) => void;
  onRenameList: (listId: string, title: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [listTitle, setListTitle] = useState(list.title);

  useEffect(() => {
    setListTitle(list.title);
  }, [list.title]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: list._id,
    data: { type: "list", list },
    disabled: !canEdit,
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `column-${list._id}`,
    data: { type: "column", list },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const cardIds = list.cards.map((c) => c._id);

  function submitCard() {
    const title = newTitle.trim();
    if (!title) return;
    onAddCard(list._id, title);
    setNewTitle("");
    setAdding(false);
  }

  function saveListTitle() {
    const title = listTitle.trim();
    if (title && title !== list.title) {
      onRenameList(list._id, title);
    } else {
      setListTitle(list.title);
    }
    setEditingTitle(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-no-board-pan
      className="flex w-[272px] shrink-0 flex-col max-h-full"
    >
      <div
        className={cn(
          "flex max-h-[calc(100vh-10rem)] flex-col rounded-xl bg-[#1d2125]/85 backdrop-blur-md ring-1 ring-white/10",
          isDragging && "shadow-2xl ring-sky-400/40"
        )}
      >
        <div
          className="flex cursor-grab items-center justify-between gap-2 px-3 py-2.5 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          {editingTitle && canEdit ? (
            <Input
              value={listTitle}
              onChange={(e) => setListTitle(e.target.value)}
              onBlur={saveListTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveListTitle();
                if (e.key === "Escape") {
                  setListTitle(list.title);
                  setEditingTitle(false);
                }
              }}
              className="h-7 border-white/10 bg-white/10 text-sm text-white"
              autoFocus
              onPointerDown={(e) => e.stopPropagation()}
            />
          ) : (
            <button
              type="button"
              className="text-left text-sm font-semibold text-white/90 hover:text-white"
              onClick={() => canEdit && setEditingTitle(true)}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {list.title}
              <span className="ml-2 text-xs font-normal text-white/40">
                {list.cards.length}
              </span>
            </button>
          )}
          {canEdit ? (
            <Button
              size="icon-sm"
              variant="ghost"
              className="size-7 text-white/50 hover:bg-white/10 hover:text-white"
              onClick={() => {
                if (confirm("Delete this list and all its cards?")) {
                  onDeleteList(list._id);
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>

        <div
          ref={setDropRef}
          className={cn(
            "flex min-h-[8px] flex-col gap-2 overflow-y-auto px-2 pb-2",
            isOver && "rounded-lg bg-white/5"
          )}
        >
          <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
            {list.cards.map((card) => (
              <SortableCard
                key={card._id}
                card={card}
                canEdit={canEdit}
                onCardClick={onCardClick}
              />
            ))}
          </SortableContext>
        </div>

        {canEdit ? (
          <div className="px-2 pb-2" onPointerDown={(e) => e.stopPropagation()}>
            {adding ? (
              <div className="space-y-2 rounded-lg bg-[#22272b] p-2 ring-1 ring-white/10">
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Enter card title..."
                  className="border-white/10 bg-white/5 text-white placeholder:text-white/40"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitCard();
                    if (e.key === "Escape") setAdding(false);
                  }}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={submitCard}>
                    Add card
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-white/60 hover:bg-white/10 hover:text-white"
                onClick={() => setAdding(true)}
              >
                <Plus className="size-4" />
                Add a card
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
