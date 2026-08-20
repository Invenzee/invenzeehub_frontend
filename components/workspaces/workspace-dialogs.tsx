"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createWorkspace,
  deleteWorkspace,
  updateWorkspace,
} from "@/lib/api/workspaces";
import { getDirectory } from "@/lib/api/users";
import { ApiError } from "@/lib/api";
import {
  WORKSPACE_MEMBER_ROLES,
} from "@/lib/constants";
import type { Workspace } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function PeoplePicker({
  memberIds,
  onChange,
}: {
  memberIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data: directory = [] } = useQuery({
    queryKey: ["users", "directory"],
    queryFn: getDirectory,
  });

  const eligible = directory.filter(
    (u) => WORKSPACE_MEMBER_ROLES.includes(u.role) && u.status === "active"
  );
  const managers = eligible.filter((u) => u.role === "manager");
  const members = eligible.filter((u) => u.role === "member");

  function toggle(id: string) {
    onChange(
      memberIds.includes(id)
        ? memberIds.filter((mid) => mid !== id)
        : [...memberIds, id]
    );
  }

  if (eligible.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No managers or members available. Invite users first from Users.
      </p>
    );
  }

  function renderGroup(title: string, users: typeof eligible) {
    if (users.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <ul className="max-h-32 space-y-2 overflow-y-auto rounded-md border border-border p-3">
          {users.map((u) => (
            <li key={u._id} className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`ws-member-${u._id}`}
                checked={memberIds.includes(u._id)}
                onChange={() => toggle(u._id)}
                className="size-4 rounded border-border"
              />
              <label htmlFor={`ws-member-${u._id}`} className="text-sm">
                {u.name}{" "}
                <span className="text-muted-foreground">({u.email})</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {renderGroup("Managers", managers)}
      {renderGroup("Members", members)}
    </div>
  );
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);

  function reset() {
    setName("");
    setDescription("");
    setMemberIds([]);
  }

  const mutation = useMutation({
    mutationFn: () =>
      createWorkspace({
        name: name.trim(),
        description: description.trim() || undefined,
        memberIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Workspace created");
      reset();
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not create workspace");
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>
            Add a workspace and optionally assign managers and members.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) mutation.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="create-ws-name">Name</Label>
            <Input
              id="create-ws-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="create-ws-desc">Description</Label>
            <Textarea
              id="create-ws-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>
          <div className="space-y-2">
            <Label>People</Label>
            <PeoplePicker memberIds={memberIds} onChange={setMemberIds} />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditWorkspaceDialog({
  open,
  onOpenChange,
  workspace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: Workspace | null;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "archived">("active");

  useEffect(() => {
    if (workspace && open) {
      setName(workspace.name);
      setDescription(workspace.description || "");
      setStatus(workspace.status);
    }
  }, [workspace, open]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!workspace) throw new Error("No workspace");
      return updateWorkspace(workspace._id, {
        name: name.trim(),
        description: description.trim(),
        status,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      if (workspace) {
        queryClient.invalidateQueries({ queryKey: ["workspace", workspace._id] });
      }
      toast.success("Workspace updated");
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not update workspace");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit workspace</DialogTitle>
          <DialogDescription>Update name, description, or status.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) mutation.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="edit-ws-name">Name</Label>
            <Input
              id="edit-ws-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-ws-desc">Description</Label>
            <Textarea
              id="edit-ws-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-ws-status">Status</Label>
            <select
              id="edit-ws-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "archived")}
              className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  workspace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: Workspace | null;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      if (!workspace) throw new Error("No workspace");
      return deleteWorkspace(workspace._id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Workspace deleted");
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not delete workspace");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete workspace</DialogTitle>
          <DialogDescription>
            Permanently delete{" "}
            <span className="font-medium text-foreground">
              {workspace?.name ?? "this workspace"}
            </span>
            ? This cannot be undone.
          </DialogDescription>
        </DialogHeader>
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
            variant="destructive"
            disabled={mutation.isPending || !workspace}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
