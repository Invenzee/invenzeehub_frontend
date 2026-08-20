"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ImageIcon,
  LayoutGrid,
  LogOut,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { deleteBoard, requestDeleteBoard, updateBoard } from "@/lib/api/boards";
import { ApiError } from "@/lib/api";
import { clearBoardBackground } from "@/lib/board-backgrounds";
import type { BoardBackground } from "@/lib/board-backgrounds";
import type { Board } from "@/lib/types";
import { useAuth } from "@/providers/auth-provider";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NotificationBell } from "@/components/layout/notification-bell";
import { CreateBoardDialog } from "@/components/kanban/create-board-dialog";
import { ShareBoardDialog } from "@/components/kanban/share-board-dialog";
import { ChangeBoardBackgroundDialog } from "@/components/kanban/change-board-background-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const MAX_VISIBLE_AVATARS = 5;

export function BoardHeaderSkeleton() {
  return (
    <SkeletonTheme baseColor="rgba(255,255,255,0.12)" highlightColor="rgba(255,255,255,0.22)">
      <div className="shrink-0">
        <div className="flex h-12 items-center justify-between gap-3 bg-[#1d2125]/95 px-3 lg:px-4">
          <div className="flex flex-1 items-center gap-2">
            <Skeleton height={32} width={220} borderRadius={8} />
            <Skeleton height={32} width={72} borderRadius={8} />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton circle height={28} width={28} />
            <Skeleton circle height={28} width={28} />
          </div>
        </div>
        <div className="flex h-12 items-center justify-between gap-3 bg-black/25 px-3 lg:px-4">
          <div className="flex items-center gap-2">
            <Skeleton height={28} width={160} borderRadius={6} />
            <Skeleton height={24} width={40} borderRadius={6} />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} circle height={28} width={28} />
              ))}
            </div>
            <Skeleton height={32} width={88} borderRadius={8} />
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}

export function BoardTopHeader({
  workspaceId,
  boards,
  boardsLoading,
  canCreateBoard,
  unreadCount,
}: {
  workspaceId: string;
  boards: Board[];
  boardsLoading: boolean;
  canCreateBoard: boolean;
  unreadCount: number;
}) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const filteredBoards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => b.name.toLowerCase().includes(q));
  }, [boards, search]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <>
      <header className="relative z-50 flex h-12 shrink-0 items-center justify-between gap-3 bg-[#1d2125]/95 px-3 backdrop-blur-md lg:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div ref={searchRef} className="relative z-50 w-full max-w-[280px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/45" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search boards"
              className="h-8 border-white/15 bg-white/10 pl-8 text-sm text-white placeholder:text-white/45 focus-visible:ring-[#579dff]/40"
            />
            {searchOpen ? (
              <div className="absolute left-0 top-full z-[60] mt-1 w-full overflow-hidden rounded-lg border border-white/10 bg-[#282e33] shadow-2xl">
                <div className="border-b border-white/10 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-white/45 uppercase">
                  Boards
                </div>
                {boardsLoading ? (
                  <div className="p-3">
                    <SkeletonTheme
                      baseColor="rgba(255,255,255,0.1)"
                      highlightColor="rgba(255,255,255,0.2)"
                    >
                      <Skeleton height={28} className="mb-2" borderRadius={6} />
                      <Skeleton height={28} borderRadius={6} />
                    </SkeletonTheme>
                  </div>
                ) : filteredBoards.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-white/50">
                    No boards match “{search.trim() || "…"}”
                  </p>
                ) : (
                  <ul className="max-h-56 overflow-y-auto py-1">
                    {filteredBoards.map((board) => (
                      <li key={board._id}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-white hover:bg-white/10"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearch("");
                            router.push(
                              `/workspaces/${workspaceId}/boards/${board._id}`
                            );
                          }}
                        >
                          <LayoutGrid className="size-3.5 shrink-0 text-white/50" />
                          <span className="truncate">{board.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          {canCreateBoard ? (
            <Button
              size="sm"
              className="h-8 bg-[#579dff] px-3 font-semibold text-[#1d2125] hover:bg-[#85b8ff]"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Create
            </Button>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <NotificationBell unreadCount={unreadCount} variant="dark" />

          <DropdownMenu>
            <DropdownMenuTrigger
              className="rounded-full outline-none ring-offset-2 ring-offset-[#1d2125] focus-visible:ring-2 focus-visible:ring-[#579dff]"
              aria-label="Account menu"
            >
              {user ? (
                <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-full bg-white/15">
                  <UserRound className="size-3.5 text-white" />
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex items-center gap-2.5 py-1">
                    {user ? (
                      <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="md" />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{user?.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => router.push("/profile")}>
                  <UserRound className="size-4" />
                  Profile
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant="destructive" onClick={() => logout()}>
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <CreateBoardDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
      />
    </>
  );
}

export function BoardSubHeader({
  workspaceId,
  boardId,
  boardName,
  boards,
  board,
  canEdit,
  canManageMembers,
  canDeleteBoard,
  onBackgroundChange,
}: {
  workspaceId: string;
  boardId: string;
  boardName: string;
  boards: Board[];
  board: Board | undefined;
  canEdit: boolean;
  canManageMembers: boolean;
  canDeleteBoard: boolean;
  onBackgroundChange: (bg: BoardBackground) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(boardName);
  const [shareOpen, setShareOpen] = useState(false);
  const [bgOpen, setBgOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [requestDeleteOpen, setRequestDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [cardCount, setCardCount] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameDraft(boardName);
  }, [boardName]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const renameMutation = useMutation({
    mutationFn: (name: string) => updateBoard(boardId, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kanban", boardId] });
      queryClient.invalidateQueries({ queryKey: ["boards", workspaceId] });
      setEditing(false);
      toast.success("Board renamed");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not rename board");
      setNameDraft(boardName);
      setEditing(false);
    },
  });

  function handleDeletedSuccess() {
    clearBoardBackground(boardId);
    queryClient.invalidateQueries({ queryKey: ["boards", workspaceId] });
    queryClient.removeQueries({ queryKey: ["kanban", boardId] });
    toast.success("Board deleted");

    const remaining = boards.filter((b) => b._id !== boardId);
    if (remaining.length > 0) {
      router.replace(`/workspaces/${workspaceId}/boards/${remaining[0]._id}`);
    } else {
      router.replace(`/workspaces/${workspaceId}`);
    }
  }

  const deleteMutation = useMutation({
    mutationFn: () => deleteBoard(boardId),
    onSuccess: () => {
      setDeleteOpen(false);
      handleDeletedSuccess();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === "BOARD_HAS_CARDS") {
        const details = err.details as { cardCount?: number } | undefined;
        const count = typeof details?.cardCount === "number" ? details.cardCount : null;
        setCardCount(count);
        setDeleteOpen(false);
        setDeleteReason("");
        setRequestDeleteOpen(true);
        return;
      }
      toast.error(err instanceof ApiError ? err.message : "Could not delete board");
    },
  });

  const requestDeleteMutation = useMutation({
    mutationFn: () => requestDeleteBoard(boardId, deleteReason.trim() || undefined),
    onSuccess: () => {
      setRequestDeleteOpen(false);
      setDeleteReason("");
      setCardCount(null);
      toast.success("Delete request sent to admins");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Could not request board deletion"
      );
    },
  });

  function commitRename() {
    const next = nameDraft.trim();
    if (!next || next === boardName) {
      setNameDraft(boardName);
      setEditing(false);
      return;
    }
    renameMutation.mutate(next);
  }

  const members = board?.members ?? [];
  const visible = members.slice(0, MAX_VISIBLE_AVATARS);
  const overflow = members.length - visible.length;

  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 bg-black/20 px-3 backdrop-blur-[2px] lg:px-4">
        <div className="flex min-w-0 items-center gap-1">
          {editing && canManageMembers ? (
            <Input
              ref={inputRef}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") {
                  setNameDraft(boardName);
                  setEditing(false);
                }
              }}
              disabled={renameMutation.isPending}
              className="h-8 max-w-[240px] border-white/30 bg-white/15 text-base font-bold text-white"
            />
          ) : (
            <button
              type="button"
              onClick={() => canManageMembers && setEditing(true)}
              className={cn(
                "truncate rounded px-1.5 py-1 text-left text-lg font-bold text-white",
                canManageMembers && "hover:bg-white/10"
              )}
              title={canManageMembers ? "Click to rename" : boardName}
            >
              {boardName}
            </button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-white hover:bg-white/10"
              aria-label="Switch board"
            >
              <LayoutGrid className="size-4" />
              <ChevronDown className="size-3.5 opacity-80" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[220px]">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Boards</DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {boards.length === 0 ? (
                  <div className="px-2 py-3 text-xs text-muted-foreground">
                    No other boards
                  </div>
                ) : (
                  boards.map((b) => (
                    <DropdownMenuItem
                      key={b._id}
                      onClick={() => {
                        if (b._id === boardId) return;
                        router.push(`/workspaces/${workspaceId}/boards/${b._id}`);
                      }}
                      className={cn(b._id === boardId && "bg-accent")}
                    >
                      <LayoutGrid className="size-3.5 shrink-0 opacity-60" />
                      <span className="truncate">{b.name}</span>
                      {b._id === boardId ? (
                        <Check className="ml-auto size-3.5 shrink-0" />
                      ) : null}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => router.push(`/workspaces/${workspaceId}`)}
                >
                  View workspace
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="flex items-center"
            aria-label="Board members"
          >
            <AvatarGroup className="-space-x-1.5 *:data-[slot=avatar]:ring-[#1d2125]">
              {visible.map((m) => (
                <UserAvatar
                  key={m.user._id}
                  name={m.user.name}
                  avatarUrl={m.user.avatarUrl}
                  size="sm"
                  showManagerBadge={m.user.role === "manager"}
                  className="ring-2 ring-[#1d2125]"
                />
              ))}
              {overflow > 0 ? (
                <AvatarGroupCount className="size-6 bg-white/20 text-[10px] font-semibold text-white ring-2 ring-[#1d2125]">
                  +{overflow}
                </AvatarGroupCount>
              ) : null}
            </AvatarGroup>
          </button>

          <Button
            size="sm"
            className="h-8 gap-1.5 bg-[#dcdfe4] px-3 font-semibold text-[#172b4d] hover:bg-white"
            onClick={() => setShareOpen(true)}
          >
            <UserPlus className="size-3.5" />
            Share
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
              aria-label="More board options"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[180px]">
              <DropdownMenuGroup>
                {canEdit ? (
                  <DropdownMenuItem onClick={() => setBgOpen(true)}>
                    <ImageIcon className="size-4" />
                    Change background
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  onClick={() => router.push(`/workspaces/${workspaceId}`)}
                >
                  Workspace
                </DropdownMenuItem>
                {canManageMembers ? (
                  <DropdownMenuItem onClick={() => setShareOpen(true)}>
                    Invite members
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
              {canDeleteBoard ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={deleteMutation.isPending || requestDeleteMutation.isPending}
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="size-4" />
                      Delete board
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ShareBoardDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        workspaceId={workspaceId}
        boardId={boardId}
        board={board}
        canManageMembers={canManageMembers}
      />

      <ChangeBoardBackgroundDialog
        open={bgOpen}
        onOpenChange={setBgOpen}
        boardId={boardId}
        onChanged={onBackgroundChange}
      />

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (deleteMutation.isPending) return;
          setDeleteOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete board</DialogTitle>
            <DialogDescription>
              Delete{" "}
              <span className="font-medium text-foreground">{boardName}</span>? Empty
              boards are removed immediately. If this board has cards, you’ll be asked
              to send a deletion request to an admin.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete board"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={requestDeleteOpen}
        onOpenChange={(open) => {
          if (requestDeleteMutation.isPending) return;
          setRequestDeleteOpen(open);
          if (!open) {
            setDeleteReason("");
            setCardCount(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request board deletion</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{boardName}</span> has
              {cardCount != null ? ` ${cardCount}` : ""} card
              {cardCount === 1 ? "" : "s"}. Managers can’t delete boards with cards
              directly — send a request for admin approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-board-reason">Reason (optional)</Label>
            <Textarea
              id="delete-board-reason"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Why should this board be deleted?"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRequestDeleteOpen(false)}
              disabled={requestDeleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={requestDeleteMutation.isPending}
              onClick={() => requestDeleteMutation.mutate()}
            >
              {requestDeleteMutation.isPending ? "Sending…" : "Request deletion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
