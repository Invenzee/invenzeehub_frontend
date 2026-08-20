import { apiFetch } from "../api";
import type { BoardDeleteRequest, BoardDeleteRequestStatus } from "../types";

export async function listBoardDeleteRequests(params?: {
  workspaceId?: string;
  status?: BoardDeleteRequestStatus;
}) {
  const query = new URLSearchParams();
  if (params?.workspaceId) query.set("workspaceId", params.workspaceId);
  if (params?.status) query.set("status", params.status);

  const qs = query.toString();
  const res = await apiFetch<BoardDeleteRequest[]>(
    `/board-delete-requests${qs ? `?${qs}` : ""}`
  );
  return res.data;
}

export async function approveBoardDeleteRequest(id: string) {
  const res = await apiFetch<BoardDeleteRequest>(`/board-delete-requests/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}

export async function rejectBoardDeleteRequest(id: string) {
  const res = await apiFetch<BoardDeleteRequest>(`/board-delete-requests/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return res.data;
}
