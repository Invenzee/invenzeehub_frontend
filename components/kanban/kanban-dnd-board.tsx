"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { toast } from "sonner";
import { moveCard, reorderCards } from "@/lib/api/cards";
import { reorderLists } from "@/lib/api/lists";
import { ApiError } from "@/lib/api";
import type { KanbanCard, KanbanList } from "@/lib/types";
import { KanbanListColumn } from "@/components/kanban/kanban-list-column";
import { KanbanCardItem } from "@/components/kanban/kanban-card-item";

type Props = {
  boardId: string;
  lists: KanbanList[];
  setLists: React.Dispatch<React.SetStateAction<KanbanList[]>>;
  canEdit: boolean;
  onOpenCard: (cardId: string) => void;
  onAddCard: (listId: string, title: string) => void;
  onDeleteList: (listId: string) => void;
  onRenameList: (listId: string, title: string) => void;
  onInvalidate: () => void;
  addListSlot?: React.ReactNode;
};

function findListContaining(
  lists: KanbanList[],
  id: string
): KanbanList | undefined {
  const bare = id.startsWith("column-") ? id.slice("column-".length) : id;
  if (lists.some((l) => l._id === bare)) {
    return lists.find((l) => l._id === bare);
  }
  return lists.find((l) => l.cards.some((c) => c._id === id));
}

export function KanbanDndBoard({
  boardId,
  lists,
  setLists,
  canEdit,
  onOpenCard,
  onAddCard,
  onDeleteList,
  onRenameList,
  onInvalidate,
  addListSlot,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<"card" | "list" | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const listIds = useMemo(() => lists.map((l) => l._id), [lists]);

  const activeCard = useMemo(() => {
    if (activeType !== "card" || !activeId) return null;
    for (const list of lists) {
      const card = list.cards.find((c) => c._id === activeId);
      if (card) return card;
    }
    return null;
  }, [activeId, activeType, lists]);

  const activeList = useMemo(() => {
    if (activeType !== "list" || !activeId) return null;
    return lists.find((l) => l._id === activeId) || null;
  }, [activeId, activeType, lists]);

  function onDragStart(event: DragStartEvent) {
    const type = event.active.data.current?.type as "card" | "list" | undefined;
    setActiveId(String(event.active.id));
    setActiveType(type || null);
  }

  function onDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeDataType = active.data.current?.type;
    if (activeDataType !== "card") return;

    const activeListObj = findListContaining(lists, String(active.id));
    const overListObj = findListContaining(lists, String(over.id));
    if (!activeListObj || !overListObj) return;
    if (activeListObj._id === overListObj._id) return;

    setLists((prev) => {
      const fromList = prev.find((l) => l._id === activeListObj._id);
      const toList = prev.find((l) => l._id === overListObj._id);
      if (!fromList || !toList) return prev;

      const activeIndex = fromList.cards.findIndex((c) => c._id === active.id);
      if (activeIndex < 0) return prev;

      const overIsList = toList._id === over.id;
      let overIndex = overIsList
        ? toList.cards.length
        : toList.cards.findIndex((c) => c._id === over.id);
      if (overIndex < 0) overIndex = toList.cards.length;

      const moving = fromList.cards[activeIndex];
      return prev.map((list) => {
        if (list._id === fromList._id) {
          return {
            ...list,
            cards: list.cards.filter((c) => c._id !== active.id),
          };
        }
        if (list._id === toList._id) {
          const nextCards = [...list.cards];
          nextCards.splice(overIndex, 0, { ...moving, list: toList._id });
          return { ...list, cards: nextCards };
        }
        return list;
      });
    });
  }

  async function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    setActiveType(null);
    if (!over) return;

    const type = active.data.current?.type as "card" | "list" | undefined;

    if (type === "list") {
      const oldIndex = lists.findIndex((l) => l._id === active.id);
      const newIndex = lists.findIndex((l) => l._id === over.id);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;

      const reordered = arrayMove(lists, oldIndex, newIndex);
      setLists(reordered);
      try {
        await reorderLists(
          boardId,
          reordered.map((l, i) => ({ id: l._id, position: i }))
        );
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Could not reorder lists");
        onInvalidate();
      }
      return;
    }

    if (type === "card") {
      const activeListObj = findListContaining(lists, String(active.id));
      if (!activeListObj) return;

      const overListObj = findListContaining(lists, String(over.id));
      if (!overListObj) return;

      const oldIndex = activeListObj.cards.findIndex((c) => c._id === active.id);
      let newIndex =
        overListObj._id === over.id
          ? overListObj.cards.length - 1
          : overListObj.cards.findIndex((c) => c._id === over.id);

      if (oldIndex < 0) return;
      if (newIndex < 0) newIndex = overListObj.cards.length - 1;

      if (activeListObj._id === overListObj._id) {
        if (oldIndex === newIndex) return;
        const nextCards = arrayMove(activeListObj.cards, oldIndex, newIndex);
        setLists((prev) =>
          prev.map((l) =>
            l._id === activeListObj._id ? { ...l, cards: nextCards } : l
          )
        );
        try {
          await reorderCards(
            activeListObj._id,
            nextCards.map((c, i) => ({ id: c._id, position: i }))
          );
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : "Could not reorder cards"
          );
          onInvalidate();
        }
        return;
      }

      // Cross-list already applied in onDragOver — persist
      const destCards =
        lists.find((l) => l._id === overListObj._id)?.cards || [];
      const sourceCards =
        lists.find((l) => l._id === activeListObj._id)?.cards || [];
      const destIndex = destCards.findIndex((c) => c._id === active.id);

      try {
        await moveCard(String(active.id), {
          listId: overListObj._id,
          position: destIndex >= 0 ? destIndex : newIndex,
        });
        await reorderCards(
          activeListObj._id,
          sourceCards.map((c, i) => ({ id: c._id, position: i }))
        );
        await reorderCards(
          overListObj._id,
          destCards.map((c, i) => ({ id: c._id, position: i }))
        );
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Could not move card");
        onInvalidate();
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={canEdit ? onDragStart : undefined}
      onDragOver={canEdit ? onDragOver : undefined}
      onDragEnd={canEdit ? onDragEnd : undefined}
    >
      <SortableContext items={listIds} strategy={horizontalListSortingStrategy}>
        <div
          data-board-surface
          className="relative flex h-full min-h-full w-max min-w-full items-start gap-3 px-4 pt-1 pb-3 lg:px-6"
        >
          {lists.map((list, index) => (
            <KanbanListColumn
              key={list._id}
              list={list}
              index={index}
              canEdit={canEdit}
              onCardClick={(card: KanbanCard) => onOpenCard(card._id)}
              onAddCard={onAddCard}
              onDeleteList={onDeleteList}
              onRenameList={onRenameList}
            />
          ))}
          {addListSlot}
        </div>
      </SortableContext>

      <DragOverlay dropAnimation={{ duration: 180, easing: "ease" }}>
        {activeCard ? (
          <div className="w-[256px] rotate-2 scale-[1.02] opacity-95 shadow-2xl">
            <KanbanCardItem card={activeCard} onClick={() => {}} />
          </div>
        ) : null}
        {activeList ? (
          <div className="w-[272px] rounded-xl bg-[#1d2125]/95 p-3 opacity-95 shadow-2xl ring-1 ring-white/20">
            <p className="text-sm font-semibold text-white">{activeList.title}</p>
            <p className="text-xs text-white/50">{activeList.cards.length} cards</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

