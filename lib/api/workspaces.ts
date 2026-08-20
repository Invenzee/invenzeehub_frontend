import { apiFetch } from "../api";
import type { PaginationMeta, Workspace } from "../types";

export async function listWorkspaces(params?: {
  page?: number;
  limit?: number;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.search) query.set("search", params.search);

  const qs = query.toString();
  const res = await apiFetch<Workspace[]>(`/workspaces${qs ? `?${qs}` : ""}`);
  return { workspaces: res.data, meta: res.meta as PaginationMeta };
}

export async function getWorkspace(id: string) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}`);
  return res.data;
}

export async function createWorkspace(payload: {
  name: string;
  description?: string;
  ownerIds?: string[];
  memberIds?: string[];
}) {
  const res = await apiFetch<Workspace>("/workspaces", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateWorkspace(
  id: string,
  payload: { name?: string; description?: string; status?: "active" | "archived" }
) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteWorkspace(id: string) {
  const res = await apiFetch<{ id: string }>(`/workspaces/${id}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function addWorkspaceMembers(id: string, userIds: string[]) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}/members`, {
    method: "POST",
    body: JSON.stringify({ userIds }),
  });
  return res.data;
}

export async function removeWorkspaceMember(id: string, userId: string) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}/members/${userId}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function leaveWorkspace(id: string) {
  const res = await apiFetch<{ id: string }>(`/workspaces/${id}/leave`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}

export async function addWorkspaceOwners(id: string, userIds: string[]) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}/owners`, {
    method: "POST",
    body: JSON.stringify({ userIds }),
  });
  return res.data;
}

export async function removeWorkspaceOwner(id: string, userId: string) {
  const res = await apiFetch<Workspace>(`/workspaces/${id}/owners/${userId}`, {
    method: "DELETE",
  });
  return res.data;
}
