import { Suspense } from "react";
import { KanbanBoard } from "@/components/kanban/kanban-board";

export default async function BoardPage({
  params,
}: {
  params: Promise<{ id: string; boardId: string }>;
}) {
  const { id, boardId } = await params;
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center text-white/60">
          Loading board…
        </div>
      }
    >
      <KanbanBoard workspaceId={id} boardId={boardId} />
    </Suspense>
  );
}
