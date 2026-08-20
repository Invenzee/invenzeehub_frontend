import { apiFetch } from "../api";
import type { Channel, ChatMessage, ChatUnreadSummary } from "../types";

export async function listChannels() {
  const res = await apiFetch<Channel[]>("/channels");
  return res.data;
}

export async function getChatUnreadSummary() {
  const res = await apiFetch<ChatUnreadSummary>("/channels/unread-summary");
  return res.data;
}

export async function getChannel(id: string) {
  const res = await apiFetch<Channel>(`/channels/${id}`);
  return res.data;
}

export async function createChannel(payload: {
  name: string;
  type: "public" | "private";
  memberIds?: string[];
  topic?: string;
  description?: string;
}) {
  const res = await apiFetch<Channel>("/channels", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function createOrOpenDm(userId: string) {
  const res = await apiFetch<Channel>("/channels/dm", {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
  return res.data;
}

export async function updateChannel(
  id: string,
  payload: { name?: string; topic?: string; description?: string }
) {
  const res = await apiFetch<Channel>(`/channels/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteChannel(id: string) {
  const res = await apiFetch<{ id: string }>(`/channels/${id}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function joinChannel(id: string) {
  const res = await apiFetch<Channel>(`/channels/${id}/join`, {
    method: "POST",
  });
  return res.data;
}

export async function markChannelRead(id: string, messageId?: string) {
  const res = await apiFetch<{
    channelId: string;
    lastReadAt: string;
    unreadCount: number;
  }>(`/channels/${id}/read`, {
    method: "POST",
    body: JSON.stringify(messageId ? { messageId } : {}),
  });
  return res.data;
}

export async function muteChannel(id: string) {
  const res = await apiFetch<{ channelId: string; isMuted: boolean }>(
    `/channels/${id}/mute`,
    { method: "POST" }
  );
  return res.data;
}

export async function unmuteChannel(id: string) {
  const res = await apiFetch<{ channelId: string; isMuted: boolean }>(
    `/channels/${id}/mute`,
    { method: "DELETE" }
  );
  return res.data;
}

export async function listPinnedMessages(channelId: string) {
  const res = await apiFetch<ChatMessage[]>(`/channels/${channelId}/pins`);
  return res.data;
}

export async function addChannelMembers(id: string, userIds: string[]) {
  const res = await apiFetch<Channel>(`/channels/${id}/members`, {
    method: "POST",
    body: JSON.stringify({ userIds }),
  });
  return res.data;
}

export async function removeChannelMember(id: string, userId: string) {
  const res = await apiFetch<Channel>(`/channels/${id}/members/${userId}`, {
    method: "DELETE",
  });
  return res.data;
}
