import { apiFetch } from "../api";
import type { PaginationMeta, User, UserDepartment, UserRole } from "../types";

export async function bootstrapUser(payload: {
  email: string;
  name: string;
  secret: string;
}) {
  const res = await apiFetch<User>("/users/bootstrap", {
    method: "POST",
    skipAuth: true,
    skipRefresh: true,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function listUsers(params?: {
  page?: number;
  limit?: number;
  role?: UserRole;
  status?: string;
  department?: UserDepartment;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.role) query.set("role", params.role);
  if (params?.status) query.set("status", params.status);
  if (params?.department) query.set("department", params.department);
  if (params?.search) query.set("search", params.search);

  const qs = query.toString();
  const res = await apiFetch<User[]>(`/users${qs ? `?${qs}` : ""}`);
  return { users: res.data, meta: res.meta as PaginationMeta };
}

export async function getDirectory() {
  const res = await apiFetch<User[]>("/users/directory");
  return res.data;
}

export async function inviteUser(payload: {
  email: string;
  name: string;
  role?: UserRole;
  department?: UserDepartment;
  password?: string;
}) {
  const res = await apiFetch<User>("/users/invite", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateMe(payload: {
  name?: string;
  uiPrefs?: { theme?: "light" | "dark" };
}) {
  const res = await apiFetch<User>("/users/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateUserStatus(id: string, status: string) {
  const res = await apiFetch<User>(`/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return res.data;
}

export async function getUser(id: string) {
  const res = await apiFetch<User>(`/users/${id}`);
  return res.data;
}

export async function updateUser(
  id: string,
  payload: {
    name?: string;
    role?: UserRole;
    department?: UserDepartment;
    status?: string;
  }
) {
  const res = await apiFetch<User>(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteUser(id: string, hard = false) {
  const res = await apiFetch<{ id: string }>(`/users/${id}?hard=${hard}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function uploadAvatar(file: File) {
  const formData = new FormData();
  formData.append("avatar", file);
  const res = await apiFetch<User>("/users/me/avatar", {
    method: "POST",
    body: formData,
  });
  return res.data;
}

export async function deleteAvatar() {
  const res = await apiFetch<User>("/users/me/avatar", {
    method: "DELETE",
  });
  return res.data;
}
