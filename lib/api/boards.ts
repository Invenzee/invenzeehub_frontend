import { apiFetch } from "../api";
import type { Board, BoardDeleteRequest, KanbanData } from "../types";

export async function listBoards(workspaceId: string) {
  const res = await apiFetch<Board[]>(`/workspaces/${workspaceId}/boards`);
  return res.data;
}

export async function createBoard(
  workspaceId: string,
  payload: { name?: string; position?: number }
) {
  const res = await apiFetch<Board>(`/workspaces/${workspaceId}/boards`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function getBoard(id: string) {
  const res = await apiFetch<Board>(`/boards/${id}`);
  return res.data;
}

export async function getBoardKanban(boardId: string) {
  const res = await apiFetch<KanbanData>(`/boards/${boardId}/kanban`);
  return res.data;
}

export async function updateBoard(id: string, payload: { name?: string; position?: number }) {
  const res = await apiFetch<Board>(`/boards/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteBoard(id: string) {
  const res = await apiFetch<{ id: string; deleted?: boolean }>(`/boards/${id}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function reorderBoards(
  workspaceId: string,
  items: { id: string; position: number }[]
) {
  const res = await apiFetch<Board[]>(`/workspaces/${workspaceId}/boards/reorder`, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  return res.data;
}

export async function addBoardMembers(boardId: string, userIds: string[]) {
  const res = await apiFetch<Board>(`/boards/${boardId}/members`, {
    method: "POST",
    body: JSON.stringify({ userIds }),
  });
  return res.data;
}

export async function removeBoardMember(boardId: string, userId: string) {
  const res = await apiFetch<Board>(`/boards/${boardId}/members/${userId}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function requestDeleteBoard(boardId: string, reason?: string) {
  const res = await apiFetch<BoardDeleteRequest>(`/boards/${boardId}/delete-request`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || "" }),
  });
  return res.data;
}

export function getBoardMemberIds(board: Board) {
  return new Set(board.members.map((m) => m.user._id));
}
