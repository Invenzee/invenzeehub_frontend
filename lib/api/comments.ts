import { apiFetch } from "../api";
import type { CardComment } from "../types";

export async function listComments(cardId: string) {
  const res = await apiFetch<CardComment[]>(`/cards/${cardId}/comments`);
  return res.data;
}

export async function createComment(
  cardId: string,
  payload: {
    text: string;
    mentions?: string[];
    attachments?: { url: string; filename: string; size?: number }[];
  }
) {
  const res = await apiFetch<CardComment>(`/cards/${cardId}/comments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateComment(
  id: string,
  payload: {
    text?: string;
    mentions?: string[];
    attachments?: { url: string; filename: string; size?: number }[];
  }
) {
  const res = await apiFetch<CardComment>(`/comments/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteComment(id: string) {
  const res = await apiFetch<{ id: string }>(`/comments/${id}`, { method: "DELETE" });
  return res.data;
}

export async function reactToComment(id: string, emoji: string) {
  const res = await apiFetch<CardComment>(`/comments/${id}/reactions`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });
  return res.data;
}
