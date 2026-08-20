import { apiFetch } from "../api";
import type {
  CardPriority,
  ChecklistItem,
  CardLabel,
  KanbanCard,
  CardActivity,
  PaginationMeta,
} from "../types";

export async function listCards(listId: string) {
  const res = await apiFetch<KanbanCard[]>(`/lists/${listId}/cards`);
  return res.data;
}

export async function createCard(
  listId: string,
  payload: {
    title: string;
    description?: string;
    dueDate?: string | null;
    startDate?: string | null;
    dueComplete?: boolean;
    priority?: CardPriority;
    position?: number;
    assignees?: string[];
    labels?: CardLabel[];
    checklist?: ChecklistItem[];
  }
) {
  const res = await apiFetch<KanbanCard>(`/lists/${listId}/cards`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function getCard(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}`);
  return res.data;
}

export async function updateCard(
  id: string,
  payload: Partial<{
    title: string;
    description: string;
    dueDate: string | null;
    startDate: string | null;
    dueComplete: boolean;
    priority: CardPriority;
    position: number;
    assignees: string[];
    labels: CardLabel[];
    checklist: ChecklistItem[];
  }>
) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteCard(id: string) {
  const res = await apiFetch<{ id: string }>(`/cards/${id}`, { method: "DELETE" });
  return res.data;
}

export async function moveCard(id: string, payload: { listId: string; position?: number }) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/move`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function copyCard(
  id: string,
  payload?: { listId?: string; title?: string }
) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/copy`, {
    method: "POST",
    body: JSON.stringify(payload || {}),
  });
  return res.data;
}

export async function archiveCard(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/archive`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}

export async function unarchiveCard(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/unarchive`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}

export async function watchCard(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/watch`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}

export async function unwatchCard(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/watch`, { method: "DELETE" });
  return res.data;
}

export async function shareCard(id: string, payload?: { url?: string; notify?: boolean }) {
  const res = await apiFetch<{ url: string; cardId: string; title: string }>(
    `/cards/${id}/share`,
    {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }
  );
  return res.data;
}

export async function clearCardCover(id: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${id}/cover`, { method: "DELETE" });
  return res.data;
}

export async function getCardActivity(id: string) {
  const res = await apiFetch<CardActivity[]>(`/cards/${id}/activity`);
  return { items: res.data, meta: res.meta as PaginationMeta | undefined };
}

export async function reorderCards(listId: string, items: { id: string; position: number }[]) {
  const res = await apiFetch<KanbanCard[]>(`/lists/${listId}/cards/reorder`, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  return res.data;
}

export async function uploadCardAttachment(cardId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await apiFetch<KanbanCard>(`/cards/${cardId}/attachments`, {
    method: "POST",
    body: form,
  });
  return res.data;
}

export async function addCardLink(cardId: string, payload: { url: string; filename?: string }) {
  const res = await apiFetch<KanbanCard>(`/cards/${cardId}/attachments/link`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function removeCardAttachment(cardId: string, attachmentId: string) {
  const res = await apiFetch<KanbanCard>(`/cards/${cardId}/attachments/${attachmentId}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function setCardCover(cardId: string, attachmentId: string) {
  const res = await apiFetch<KanbanCard>(
    `/cards/${cardId}/attachments/${attachmentId}/cover`,
    { method: "POST", body: JSON.stringify({}) }
  );
  return res.data;
}
