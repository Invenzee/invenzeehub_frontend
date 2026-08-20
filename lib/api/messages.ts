import { apiFetch, getAccessToken } from "../api";
import type { ChatMessage, MessageAttachment, MessageListMeta, ThreadData } from "../types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export async function listMessages(
  channelId: string,
  params?: { before?: string; limit?: number }
) {
  const query = new URLSearchParams();
  if (params?.before) query.set("before", params.before);
  if (params?.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  const res = await apiFetch<ChatMessage[]>(
    `/channels/${channelId}/messages${qs ? `?${qs}` : ""}`
  );
  return {
    messages: res.data,
    meta: res.meta as unknown as MessageListMeta,
  };
}

export async function createMessage(
  channelId: string,
  payload: {
    text?: string;
    contentFormat?: "plain" | "html";
    mentions?: string[];
    parentMessage?: string | null;
    attachments?: MessageAttachment[];
  }
) {
  const res = await apiFetch<ChatMessage>(`/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function uploadMessageAttachment(channelId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const token = getAccessToken();
  const res = await fetch(`${API_URL}/channels/${channelId}/messages/attachments`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    credentials: "include",
    body: formData,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Upload failed");
  }
  return json.data as MessageAttachment;
}

export async function updateMessage(
  id: string,
  payload: { text: string; contentFormat?: "plain" | "html"; mentions?: string[] }
) {
  const res = await apiFetch<ChatMessage>(`/messages/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function listRecentAttachments(channelId: string, limit = 20) {
  const res = await apiFetch<MessageAttachment[]>(
    `/channels/${channelId}/attachments/recent?limit=${limit}`
  );
  return res.data;
}

export async function deleteMessage(id: string) {
  const res = await apiFetch<{ id: string }>(`/messages/${id}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function getMessage(id: string) {
  const res = await apiFetch<ChatMessage>(`/messages/${id}`);
  return res.data;
}

export async function getThread(messageId: string) {
  const res = await apiFetch<ThreadData>(`/messages/${messageId}/replies`);
  return res.data;
}

export async function reactToMessage(id: string, emoji: string) {
  const res = await apiFetch<ChatMessage>(`/messages/${id}/reactions`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });
  return res.data;
}

export async function pinMessage(id: string) {
  const res = await apiFetch<ChatMessage>(`/messages/${id}/pin`, { method: "POST" });
  return res.data;
}

export async function unpinMessage(id: string) {
  const res = await apiFetch<ChatMessage>(`/messages/${id}/pin`, { method: "DELETE" });
  return res.data;
}

export async function searchMessages(params: {
  q: string;
  channelId?: string;
  fromUserId?: string;
  after?: string;
  before?: string;
  limit?: number;
}) {
  const query = new URLSearchParams();
  query.set("q", params.q);
  if (params.channelId) query.set("channelId", params.channelId);
  if (params.fromUserId) query.set("fromUserId", params.fromUserId);
  if (params.after) query.set("after", params.after);
  if (params.before) query.set("before", params.before);
  if (params.limit) query.set("limit", String(params.limit));
  const res = await apiFetch<ChatMessage[]>(`/messages/search?${query.toString()}`);
  return res.data;
}

export async function transcribeAudio(url: string) {
  const res = await apiFetch<{ text: string }>("/messages/transcribe", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
  return res.data;
}
