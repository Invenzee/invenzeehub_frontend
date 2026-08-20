"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  addWorkspaceMembers,
  getWorkspace,
  removeWorkspaceMember,
} from "@/lib/api/workspaces";
import { getDirectory } from "@/lib/api/users";
import { ApiError } from "@/lib/api";
import {
  ADMIN_ROLES,
  WORKSPACE_MEMBER_ROLES,
  formatRole,
} from "@/lib/constants";
import { useAuth } from "@/providers/auth-provider";
import type { WorkspaceUser } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { WorkspaceBoards } from "@/components/workspaces/workspace-boards";
import { Skeleton } from "@/components/ui/skeleton";

function ManageWorkspacePeopleDialog({
  open,
  onOpenChange,
  workspaceId,
  memberIds,
  ownerIds,
  membersOnly = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  memberIds: Set<string>;
  ownerIds: Set<string>;
  membersOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data: directory = [] } = useQuery({
    queryKey: ["users", "directory"],
    queryFn: getDirectory,
    enabled: open,
  });

  const eligible = directory.filter((u) => {
    if (memberIds.has(u._id) || ownerIds.has(u._id) || u.status !== "active") {
      return false;
    }
    if (membersOnly) return u.role === "member";
    return WORKSPACE_MEMBER_ROLES.includes(u.role);
  });

  const managers = eligible.filter((u) => u.role === "manager");
  const members = eligible.filter((u) => u.role === "member");

  function toggle(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const mutation = useMutation({
    mutationFn: () => addWorkspaceMembers(workspaceId, selectedIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success(
        selectedIds.length === 1 ? "Person added" : "People added"
      );
      setSelectedIds([]);
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not add people");
    },
  });

  function renderGroup(title: string, users: typeof eligible) {
    if (users.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
        <ul className="max-h-40 space-y-2 overflow-y-auto rounded-md border border-border p-3">
          {users.map((u) => (
            <li key={u._id} className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`ws-add-${u._id}`}
                checked={selectedIds.includes(u._id)}
                onChange={() => toggle(u._id)}
                className="size-4 rounded border-border"
              />
              <label htmlFor={`ws-add-${u._id}`} className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{u.name}</span>{" "}
                <span className="text-muted-foreground">({u.email})</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelectedIds([]);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{membersOnly ? "Add members" : "Add people"}</DialogTitle>
          <DialogDescription>
            {membersOnly
              ? "Assign members to this workspace. Board access is still set per board."
              : "Assign managers (can create boards) and members (workspace roster; board access is still per board)."}
          </DialogDescription>
        </DialogHeader>

        {eligible.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {membersOnly
              ? "No available members to add."
              : "No available managers or members."}{" "}
            {!membersOnly ? (
              <>
                <Link href="/users" className="font-medium text-foreground underline">
                  Invite users
                </Link>{" "}
                first, then add them here.
              </>
            ) : null}
          </p>
        ) : (
          <div className="space-y-4">
            {!membersOnly ? renderGroup("Managers", managers) : null}
            {renderGroup("Members", members)}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending || selectedIds.length === 0}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending
              ? "Adding…"
              : selectedIds.length
                ? `Add ${selectedIds.length}`
                : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceDetail({ workspaceId }: { workspaceId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [manageOpen, setManageOpen] = useState(false);

  const { data: workspace, isLoading, error } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => getWorkspace(workspaceId),
  });

  const ownerIds = useMemo(
    () => new Set(workspace?.owners.map((o) => o._id) ?? []),
    [workspace]
  );

  const memberIds = useMemo(
    () => new Set(workspace?.members.map((m) => m._id) ?? []),
    [workspace]
  );

  const people = useMemo(() => {
    if (!workspace) return [] as { user: WorkspaceUser; isOwner: boolean }[];
    const map = new Map<string, { user: WorkspaceUser; isOwner: boolean }>();
    for (const o of workspace.owners) {
      map.set(o._id, { user: o, isOwner: true });
    }
    for (const m of workspace.members) {
      if (!map.has(m._id)) map.set(m._id, { user: m, isOwner: false });
    }
    return [...map.values()];
  }, [workspace]);

  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));
  const isWorkspaceManager = Boolean(
    user &&
      workspace &&
      user.role === "manager" &&
      (memberIds.has(user._id) || ownerIds.has(user._id))
  );
  const isArchived = workspace?.status === "archived";
  const canManageMembers = (isAdmin || isWorkspaceManager) && !isArchived;
  const membersOnly = isWorkspaceManager && !isAdmin;
  const canCreateBoard =
    Boolean(user && workspace) &&
    !isArchived &&
    (isAdmin || isWorkspaceManager);

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => removeWorkspaceMember(workspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Person removed");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not remove member");
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="aspect-[16/10] rounded-xl" />
          <Skeleton className="aspect-[16/10] rounded-xl" />
          <Skeleton className="aspect-[16/10] rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return <p className="text-sm text-destructive">Workspace not found.</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/workspaces"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Workspaces
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{workspace.name}</h1>
            {isArchived ? <Badge variant="secondary">Archived</Badge> : null}
          </div>
          {workspace.description ? (
            <p className="max-w-2xl text-sm text-muted-foreground">
              {workspace.description}
            </p>
          ) : null}
        </div>
      </div>

      <WorkspaceBoards workspaceId={workspaceId} canCreate={Boolean(canCreateBoard)} />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">People</h2>
            <p className="text-sm text-muted-foreground">
              Owners, managers, and members assigned to this workspace
            </p>
          </div>
          {canManageMembers ? (
            <Button type="button" onClick={() => setManageOpen(true)}>
              <UserPlus className="size-4" />
              {membersOnly ? "Add members" : "Add people"}
            </Button>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          {people.length === 0 ? (
            <div className="space-y-3 p-8 text-center">
              <p className="text-sm text-muted-foreground">No people assigned yet.</p>
              {canManageMembers ? (
                <Button type="button" variant="outline" onClick={() => setManageOpen(true)}>
                  <Plus className="size-4" />
                  {membersOnly ? "Add members" : "Add managers or members"}
                </Button>
              ) : null}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Person</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Access</TableHead>
                  {canManageMembers ? (
                    <TableHead className="w-[80px] text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {people.map(({ user: person, isOwner }) => (
                  <TableRow key={person._id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={person.name}
                          avatarUrl={person.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{person.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {person.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{formatRole(person.role)}</Badge>
                    </TableCell>
                    <TableCell>
                      {isOwner ? (
                        <Badge>Owner</Badge>
                      ) : person.role === "manager" ? (
                        <Badge variant="outline">Manager</Badge>
                      ) : (
                        <Badge variant="outline">Member</Badge>
                      )}
                    </TableCell>
                    {canManageMembers ? (
                      <TableCell className="text-right">
                        {!isOwner &&
                        (isAdmin || person.role === "member") ? (
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  className="action-icon-danger border-rose-200 text-rose-700 hover:bg-rose-100 hover:text-rose-800"
                                  onClick={() =>
                                    removeMemberMutation.mutate(person._id)
                                  }
                                  disabled={removeMemberMutation.isPending}
                                />
                              }
                            >
                              <Trash2 className="size-4" />
                            </TooltipTrigger>
                            <TooltipContent>Remove</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {canManageMembers ? (
        <ManageWorkspacePeopleDialog
          open={manageOpen}
          onOpenChange={setManageOpen}
          workspaceId={workspaceId}
          memberIds={memberIds}
          ownerIds={ownerIds}
          membersOnly={membersOnly}
        />
      ) : null}
    </div>
  );
}
