import { apiFetch } from "../api";
import type {
  Notification,
  NotificationSourceType,
  NotificationType,
  PaginationMeta,
  UnreadCount,
} from "../types";

export async function getUnreadCount() {
  const res = await apiFetch<UnreadCount>("/notifications/unread-count");
  return res.data;
}

export async function listNotifications(params?: {
  page?: number;
  limit?: number;
  read?: boolean;
  type?: NotificationType;
}) {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.read !== undefined) query.set("read", String(params.read));
  if (params?.type) query.set("type", params.type);

  const qs = query.toString();
  const res = await apiFetch<Notification[]>(`/notifications${qs ? `?${qs}` : ""}`);
  return { notifications: res.data, meta: res.meta as PaginationMeta };
}

export async function getNotification(id: string) {
  const res = await apiFetch<Notification>(`/notifications/${id}`);
  return res.data;
}

export async function markNotificationRead(id: string) {
  const res = await apiFetch<Notification>(`/notifications/${id}/read`, {
    method: "PATCH",
  });
  return res.data;
}

export async function markAllNotificationsRead() {
  const res = await apiFetch<{ modifiedCount: number }>("/notifications/read-all", {
    method: "PATCH",
  });
  return res.data;
}

export async function deleteNotification(id: string) {
  const res = await apiFetch<{ id: string }>(`/notifications/${id}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function deleteAllReadNotifications() {
  const res = await apiFetch<{ deletedCount: number }>("/notifications/read", {
    method: "DELETE",
  });
  return res.data;
}

export async function deleteAllNotifications() {
  const res = await apiFetch<{ deletedCount: number }>("/notifications/all", {
    method: "DELETE",
  });
  return res.data;
}

export async function createNotification(payload: {
  userId: string;
  type: NotificationType;
  sourceType: NotificationSourceType;
  sourceId: string;
  title?: string;
  body?: string;
}) {
  const res = await apiFetch<Notification>("/notifications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}
