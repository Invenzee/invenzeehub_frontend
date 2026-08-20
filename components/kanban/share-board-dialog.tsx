"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  addBoardMembers,
  getBoardMemberIds,
  removeBoardMember,
} from "@/lib/api/boards";
import { getDirectory } from "@/lib/api/users";
import { getWorkspace } from "@/lib/api/workspaces";
import { ApiError } from "@/lib/api";
import { ADMIN_ROLES, formatRole } from "@/lib/constants";
import { useAuth } from "@/providers/auth-provider";
import type { Board, WorkspaceUser } from "@/lib/types";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ShareBoardDialog({
  open,
  onOpenChange,
  workspaceId,
  boardId,
  board,
  canManageMembers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  boardId: string;
  board: Board | undefined;
  canManageMembers: boolean;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));

  const { data: directory = [] } = useQuery({
    queryKey: ["users", "directory"],
    queryFn: getDirectory,
    enabled: open && canManageMembers,
  });

  const { data: workspace } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => getWorkspace(workspaceId),
    enabled: open && canManageMembers,
  });

  const memberIds = useMemo(
    () => (board ? getBoardMemberIds(board) : new Set<string>()),
    [board]
  );

  const candidateUsers = useMemo(() => {
    const byId = new Map<string, WorkspaceUser>();

    if (isAdmin) {
      for (const u of directory) {
        if (u.role === "member" || u.role === "manager") {
          byId.set(u._id, u);
        }
      }
    } else {
      // Managers invite from the workspace roster (members only).
      for (const u of workspace?.members ?? []) {
        if (u.role === "member") byId.set(u._id, u);
      }
    }

    return [...byId.values()].filter((u) => !memberIds.has(u._id));
  }, [directory, workspace, memberIds, isAdmin]);

  const addableUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidateUsers;
    return candidateUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [candidateUsers, query]);

  const selectedUser =
    candidateUsers.find((u) => u._id === selectedUserId) ?? null;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["kanban", boardId] });
    queryClient.invalidateQueries({ queryKey: ["boards", workspaceId] });
    queryClient.invalidateQueries({ queryKey: ["board", boardId] });
  }

  const addMutation = useMutation({
    mutationFn: () => {
      if (!selectedUserId) throw new Error("Select a person");
      return addBoardMembers(boardId, [selectedUserId]);
    },
    onSuccess: () => {
      invalidate();
      setSelectedUserId(null);
      setQuery("");
      toast.success("Member added");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not add member");
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeBoardMember(boardId, userId),
    onSuccess: () => {
      invalidate();
      toast.success("Member removed");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not remove member");
    },
  });

  async function copyBoardLink() {
    try {
      await navigator.clipboard.writeText(window.location.href.split("?")[0]);
      toast.success("Board link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  const members = board?.members ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setSelectedUserId(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden border-0 bg-[#22272b] p-0 text-white ring-1 ring-white/10 sm:max-w-[520px]"
      >
        <DialogHeader className="relative flex flex-row items-center justify-between border-b border-white/10 px-4 py-3">
          <DialogTitle className="text-base font-semibold text-white">
            Share board
          </DialogTitle>
          <button
            type="button"
            className="rounded border border-[#579dff]/60 p-1 text-white/80 hover:bg-white/10"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="space-y-4 p-4">
          {canManageMembers ? (
            <div className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-white/40" />
                  <Input
                    value={selectedUser ? selectedUser.name : query}
                    onChange={(e) => {
                      setSelectedUserId(null);
                      setQuery(e.target.value);
                    }}
                    placeholder="Search people by name or email"
                    className="border-white/20 bg-[#1d2125] pl-9 text-white placeholder:text-white/40"
                  />
                </div>
                <Button
                  className="bg-[#579dff] text-[#1d2125] hover:bg-[#85b8ff] sm:w-auto"
                  disabled={!selectedUserId || addMutation.isPending}
                  onClick={() => addMutation.mutate()}
                >
                  {addMutation.isPending ? "Sharing…" : "Share"}
                </Button>
              </div>

              <div className="max-h-44 overflow-y-auto rounded-md border border-white/10 bg-[#1d2125]">
                {addableUsers.length === 0 ? (
                  <p className="px-3 py-4 text-center text-sm text-white/50">
                    {candidateUsers.length === 0
                      ? isAdmin
                        ? "No members or managers available to invite."
                        : "No workspace members available. Add members to the workspace first."
                      : "No people match your search."}
                  </p>
                ) : (
                  <ul className="py-1">
                    {addableUsers.slice(0, 20).map((u) => {
                      const selected = selectedUserId === u._id;
                      return (
                        <li key={u._id}>
                          <button
                            type="button"
                            className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-white/10 ${
                              selected ? "bg-white/10" : ""
                            }`}
                            onClick={() => {
                              setSelectedUserId(u._id);
                              setQuery("");
                            }}
                          >
                            <UserAvatar
                              name={u.name}
                              avatarUrl={u.avatarUrl}
                              size="sm"
                              showManagerBadge={u.role === "manager"}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-white">
                                {u.name}
                              </span>
                              <span className="block truncate text-xs text-white/50">
                                {u.email} · {formatRole(u.role)}
                              </span>
                            </span>
                            {selected ? (
                              <span className="text-xs font-medium text-[#579dff]">
                                Selected
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={copyBoardLink}
            className="flex items-center gap-2 text-sm text-[#579dff] hover:underline"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-white/10">
              <Link2 className="size-4" />
            </span>
            Copy board link
          </button>

          <div>
            <div className="mb-2 flex items-center gap-2 border-b border-white/10 pb-2">
              <span className="text-sm font-semibold text-[#579dff]">
                Board members
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-white/70">
                {members.length}
              </span>
            </div>

            <ul className="max-h-[280px] space-y-1 overflow-y-auto">
              {members.length === 0 ? (
                <li className="px-1 py-4 text-center text-sm text-white/50">
                  No members yet
                </li>
              ) : (
                members.map((m) => {
                  const isYou = m.user._id === user?._id;
                  return (
                    <li
                      key={m.user._id}
                      className="flex items-center justify-between gap-3 rounded-md px-1 py-2 hover:bg-white/5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          name={m.user.name}
                          avatarUrl={m.user.avatarUrl}
                          size="md"
                          showManagerBadge={m.user.role === "manager"}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {m.user.name}
                            {isYou ? " (you)" : ""}
                          </p>
                          <p className="truncate text-xs text-white/50">
                            {m.user.email} · {formatRole(m.user.role)}
                          </p>
                        </div>
                      </div>

                      {canManageMembers && !isYou ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex h-7 shrink-0 items-center rounded-md px-2 text-xs text-white/80 hover:bg-white/10 hover:text-white">
                            Member
                            <span className="ml-1 text-[10px]">▾</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-[160px]">
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => removeMutation.mutate(m.user._id)}
                            >
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <span className="text-xs text-white/50">Member</span>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
