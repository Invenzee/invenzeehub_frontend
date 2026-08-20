"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LayoutGrid, Plus } from "lucide-react";
import { listBoards } from "@/lib/api/boards";
import {
  boardBackgroundCss,
  getBoardBackground,
} from "@/lib/board-backgrounds";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataToolbar } from "@/components/data-table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CreateBoardDialog } from "@/components/kanban/create-board-dialog";

function BoardCard({
  workspaceId,
  boardId,
  name,
}: {
  workspaceId: string;
  boardId: string;
  name: string;
}) {
  const [bg, setBg] = useState(() => boardBackgroundCss(getBoardBackground(boardId)));

  useEffect(() => {
    setBg(boardBackgroundCss(getBoardBackground(boardId)));
  }, [boardId]);

  return (
    <Link
      href={`/workspaces/${workspaceId}/boards/${boardId}`}
      className="group relative block aspect-[16/10] overflow-hidden rounded-xl ring-1 ring-border transition hover:ring-brand-accent/50"
      style={{ background: bg }}
    >
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-3">
        <LayoutGrid className="mb-0.5 size-4 shrink-0 text-white/80" />
        <h3 className="line-clamp-2 text-sm font-semibold text-white drop-shadow-sm">
          {name}
        </h3>
      </div>
    </Link>
  );
}

export function WorkspaceBoards({
  workspaceId,
  canCreate,
}: {
  workspaceId: string;
  canCreate: boolean;
}) {
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const { data: boards = [], isLoading } = useQuery({
    queryKey: ["boards", workspaceId],
    queryFn: () => listBoards(workspaceId),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => b.name.toLowerCase().includes(q));
  }, [boards, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Boards</h2>
          <p className="text-sm text-muted-foreground">
            {filtered.length} board{filtered.length === 1 ? "" : "s"}
          </p>
        </div>
        {canCreate ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button size="sm" onClick={() => setCreateOpen(true)} />
              }
            >
              <Plus className="size-4" />
              New board
            </TooltipTrigger>
            <TooltipContent>Create a new board</TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search boards…"
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-[16/10] w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">
            {canCreate
              ? "No boards yet. Create one to start adding lists and cards."
              : "No boards yet."}
          </p>
          {canCreate ? (
            <Button
              className="mt-4"
              size="sm"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              Create board
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((board) => (
            <BoardCard
              key={board._id}
              workspaceId={workspaceId}
              boardId={board._id}
              name={board.name}
            />
          ))}
        </div>
      )}

      <CreateBoardDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
      />
    </div>
  );
}
