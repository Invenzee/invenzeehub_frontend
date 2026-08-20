"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addChannelMembers } from "@/lib/api/channels";
import { getDirectory } from "@/lib/api/users";
import { ApiError } from "@/lib/api";
import type { Channel } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function InviteMembersDialog({
  open,
  onOpenChange,
  channel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: Channel;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const { data: directory = [], isLoading } = useQuery({
    queryKey: ["users", "directory"],
    queryFn: getDirectory,
    enabled: open,
  });

  const memberIds = useMemo(
    () => new Set((channel.members || []).map((m) => m._id)),
    [channel.members]
  );

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory
      .filter((u) => u.status === "active" && !memberIds.has(u._id))
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      );
  }, [directory, memberIds, search]);

  const mutation = useMutation({
    mutationFn: () => addChannelMembers(channel._id, selected),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["channel", channel._id] });
      toast.success("Members invited");
      setSelected([]);
      setSearch("");
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to invite");
    },
  });

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite people</DialogTitle>
          <DialogDescription>
            Add teammates to #{channel.name || "channel"}.
          </DialogDescription>
        </DialogHeader>

        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people…"
          autoFocus
        />

        <div className="max-h-72 space-y-1 overflow-y-auto">
          {isLoading ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          ) : candidates.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              No one left to invite
            </p>
          ) : (
            candidates.map((person) => {
              const checked = selected.includes(person._id);
              return (
                <label
                  key={person._id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/70"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggle(person._id)}
                  />
                  <UserAvatar name={person.name} avatarUrl={person.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{person.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {person.email}
                    </p>
                  </div>
                </label>
              );
            })
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!selected.length || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Inviting…" : `Invite ${selected.length || ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
