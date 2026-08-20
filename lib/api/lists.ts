import { apiFetch } from "../api";
import type { KanbanList } from "../types";

export async function listLists(boardId: string) {
  const res = await apiFetch<KanbanList[]>(`/boards/${boardId}/lists`);
  return res.data;
}

export async function createList(boardId: string, payload: { title: string; position?: number }) {
  const res = await apiFetch<KanbanList>(`/boards/${boardId}/lists`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateList(id: string, payload: { title?: string; position?: number }) {
  const res = await apiFetch<KanbanList>(`/lists/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteList(id: string) {
  const res = await apiFetch<{ id: string }>(`/lists/${id}`, { method: "DELETE" });
  return res.data;
}

export async function reorderLists(boardId: string, items: { id: string; position: number }[]) {
  const res = await apiFetch<KanbanList[]>(`/boards/${boardId}/lists/reorder`, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  return res.data;
}
