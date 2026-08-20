"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { getBoardKanban, listBoards } from "@/lib/api/boards";
import { createList, deleteList, updateList } from "@/lib/api/lists";
import { createCard } from "@/lib/api/cards";
import { getWorkspace } from "@/lib/api/workspaces";
import { ApiError } from "@/lib/api";
import { ADMIN_ROLES } from "@/lib/constants";
import {
  boardBackgroundCss,
  DEFAULT_BOARD_BACKGROUND,
  getBoardBackground,
  type BoardBackground,
} from "@/lib/board-backgrounds";
import { useAuth } from "@/providers/auth-provider";
import type { KanbanList } from "@/lib/types";
import { KanbanDndBoard } from "@/components/kanban/kanban-dnd-board";
import { CardDetailModal } from "@/components/kanban/card-detail-modal";
import {
  BoardHeaderSkeleton,
  BoardSubHeader,
  BoardTopHeader,
} from "@/components/kanban/board-headers";
import { getUnreadCount } from "@/lib/api/notifications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function KanbanBoard({
  workspaceId,
  boardId,
}: {
  workspaceId: string;
  boardId: string;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [lists, setLists] = useState<KanbanList[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [addingList, setAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState("");
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [boardBg, setBoardBg] = useState(() =>
    boardBackgroundCss(DEFAULT_BOARD_BACKGROUND)
  );

  const { data: workspace } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => getWorkspace(workspaceId),
  });

  const { data: boards = [], isLoading: boardsLoading } = useQuery({
    queryKey: ["boards", workspaceId],
    queryFn: () => listBoards(workspaceId),
  });

  const { data: kanban, isLoading, error } = useQuery({
    queryKey: ["kanban", boardId],
    queryFn: () => getBoardKanban(boardId),
  });

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: getUnreadCount,
    refetchInterval: 60_000,
  });

  const unreadCount = unreadData?.unreadCount ?? 0;

  useEffect(() => {
    if (kanban) setLists(kanban.lists);
  }, [kanban]);

  useEffect(() => {
    setBoardBg(boardBackgroundCss(getBoardBackground(boardId)));
  }, [boardId]);

  useEffect(() => {
    const cardFromUrl = searchParams.get("card");
    if (cardFromUrl) setActiveCardId(cardFromUrl);
  }, [searchParams]);

  useEffect(() => {
    if (isLoading) return;
    if (!error && kanban) return;
    toast.error("Board not found");
    router.replace(`/workspaces/${workspaceId}`);
  }, [isLoading, error, kanban, router, workspaceId]);

  function openCard(cardId: string) {
    setActiveCardId(cardId);
    const params = new URLSearchParams(searchParams.toString());
    params.set("card", cardId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function closeCard() {
    setActiveCardId(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("card");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["kanban", boardId] });
  }

  function onBoardMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-no-board-pan]")) return;
    if (
      target.closest(
        "button, a, input, textarea, select, [contenteditable='true'], [role='button']"
      )
    ) {
      return;
    }

    const scroller = boardScrollRef.current;
    if (!scroller) return;

    e.preventDefault();
    const startX = e.clientX;
    const startScroll = scroller.scrollLeft;
    setIsPanning(true);

    const onMove = (ev: MouseEvent) => {
      scroller.scrollLeft = startScroll - (ev.clientX - startX);
    };

    const onUp = () => {
      setIsPanning(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));
  const isWorkspaceManager = Boolean(
    user &&
      user.role === "manager" &&
      workspace &&
      (workspace.members.some((m) => m._id === user._id) ||
        workspace.owners.some((o) => o._id === user._id))
  );
  const isBoardMember = Boolean(
    user &&
      kanban?.board.members.some((m) => m.user._id === user._id)
  );
  const isArchived =
    workspace?.status === "archived" || kanban?.workspace.status === "archived";

  const canManageBoards =
    !isArchived && (isAdmin || isWorkspaceManager);

  const canManageMembers = canManageBoards;
  const canDeleteBoard = canManageBoards;

  const canEdit =
    !isArchived &&
    (isAdmin || isWorkspaceManager || (user?.role === "member" && isBoardMember));

  const createListMutation = useMutation({
    mutationFn: (title: string) => createList(boardId, { title }),
    onSuccess: () => {
      invalidate();
      setNewListTitle("");
      setAddingList(false);
      toast.success("List added");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not add list");
    },
  });

  const createCardMutation = useMutation({
    mutationFn: ({ listId, title }: { listId: string; title: string }) =>
      createCard(listId, {
        title,
        assignees: user?._id ? [user._id] : undefined,
      }),
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not add card");
    },
  });

  const deleteListMutation = useMutation({
    mutationFn: (listId: string) => deleteList(listId),
    onSuccess: () => {
      invalidate();
      toast.success("List deleted");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not delete list");
    },
  });

  const renameListMutation = useMutation({
    mutationFn: ({ listId, title }: { listId: string; title: string }) =>
      updateList(listId, { title }),
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not rename list");
    },
  });

  if (isLoading) {
    return (
      <div
        className="flex h-[calc(100vh)] flex-col"
        style={{ background: boardBg }}
      >
        <BoardHeaderSkeleton />
        <div className="flex min-h-0 flex-1 gap-3 overflow-hidden p-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-fit w-[272px] shrink-0 space-y-2 rounded-xl bg-[#1d2125]/70 p-3"
            >
              <div className="h-5 w-2/3 animate-pulse rounded bg-white/15" />
              <div className="h-16 animate-pulse rounded-lg bg-white/10" />
              <div className="h-16 animate-pulse rounded-lg bg-white/10" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !kanban) {
    return (
      <div className="flex h-[calc(100vh)] flex-col items-center justify-center bg-[#1d2125]">
        <p className="text-sm text-white/60">Redirecting to workspace…</p>
      </div>
    );
  }

  const boardMembers = (kanban.board.members ?? []).map((m) => m.user);

  return (
    <div className="flex h-[calc(100vh)] flex-col" style={{ background: boardBg }}>
      <BoardTopHeader
        workspaceId={workspaceId}
        boards={boards}
        boardsLoading={boardsLoading}
        canCreateBoard={canManageBoards}
        unreadCount={unreadCount}
      />

      <BoardSubHeader
        workspaceId={workspaceId}
        boardId={boardId}
        boardName={kanban.board.name}
        boards={boards}
        board={kanban.board}
        canEdit={canEdit}
        canManageMembers={canManageMembers}
        canDeleteBoard={canDeleteBoard}
        onBackgroundChange={(bg: BoardBackground) => {
          setBoardBg(boardBackgroundCss(bg));
        }}
      />

      <div
        ref={boardScrollRef}
        onMouseDown={onBoardMouseDown}
        className={cn(
          "kanban-h-scroll min-h-0 flex-1 overflow-x-auto overflow-y-hidden",
          isPanning && "select-none"
        )}
      >
        <KanbanDndBoard
          boardId={boardId}
          lists={lists}
          setLists={setLists}
          canEdit={canEdit}
          onOpenCard={openCard}
          onAddCard={(listId, title) => createCardMutation.mutate({ listId, title })}
          onDeleteList={(listId) => deleteListMutation.mutate(listId)}
          onRenameList={(listId, title) =>
            renameListMutation.mutate({ listId, title })
          }
          onInvalidate={invalidate}
          addListSlot={
            canEdit ? (
              <div className="w-[272px] shrink-0" data-no-board-pan>
                {addingList ? (
                  <div className="space-y-2 rounded-xl bg-[#1d2125]/85 p-3 ring-1 ring-white/10">
                    <Input
                      value={newListTitle}
                      onChange={(e) => setNewListTitle(e.target.value)}
                      placeholder="List title..."
                      className="border-white/10 bg-white/5 text-white"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newListTitle.trim()) {
                          createListMutation.mutate(newListTitle.trim());
                        }
                      }}
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          newListTitle.trim() &&
                          createListMutation.mutate(newListTitle.trim())
                        }
                        disabled={createListMutation.isPending}
                      >
                        Add list
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setAddingList(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    className="w-full justify-start bg-white/10 text-white hover:bg-white/20"
                    onClick={() => setAddingList(true)}
                  >
                    <Plus className="size-4" />
                    Add another list
                  </Button>
                )}
              </div>
            ) : null
          }
        />
      </div>

      {activeCardId ? (
        <CardDetailModal
          cardId={activeCardId}
          boardId={boardId}
          workspaceId={workspaceId}
          canEdit={canEdit}
          lists={lists}
          boardMembers={boardMembers}
          onClose={closeCard}
        />
      ) : null}
    </div>
  );
}
