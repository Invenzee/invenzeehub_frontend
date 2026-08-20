"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import { listWorkspaces } from "@/lib/api/workspaces";
import { ADMIN_ROLES } from "@/lib/constants";
import { useAuth } from "@/providers/auth-provider";
import type { Workspace } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DataPageHeader,
  DataPagination,
  DataToolbar,
} from "@/components/data-table";
import {
  StatusBadge,
  statusToneFor,
} from "@/components/data-table/status-badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CreateWorkspaceDialog,
  DeleteWorkspaceDialog,
  EditWorkspaceDialog,
} from "@/components/workspaces/workspace-dialogs";

const PAGE_SIZE = 8;

export function WorkspaceList() {
  const { user } = useAuth();
  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Workspace | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Workspace | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => listWorkspaces({ limit: 100 }),
  });

  const workspaces = data?.workspaces ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces.filter((ws) => {
      if (tab === "active" && ws.status !== "active") return false;
      if (tab === "archived" && ws.status !== "archived") return false;
      if (tab === "mine" && user) {
        const uid = user._id;
        const isMine =
          ws.owners.some((o) => o._id === uid) ||
          ws.members.some((m) => m._id === uid);
        if (!isMine) return false;
      }
      if (!q) return true;
      return (
        ws.name.toLowerCase().includes(q) ||
        (ws.description || "").toLowerCase().includes(q)
      );
    });
  }, [workspaces, search, tab, user]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <DataPageHeader
        title="Workspaces"
        description={`${filtered.length} workspace${filtered.length === 1 ? "" : "s"}`}
        action={
          isAdmin ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button onClick={() => setCreateOpen(true)} />
                }
              >
                <Plus className="size-4" />
                New workspace
              </TooltipTrigger>
              <TooltipContent>Create a new workspace</TooltipContent>
            </Tooltip>
          ) : null
        }
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search workspaces…"
        tabs={[
          { value: "all", label: "All" },
          { value: "mine", label: "Mine" },
          { value: "active", label: "Active" },
          { value: "archived", label: "Archived" },
        ]}
        activeTab={tab}
        onTabChange={(v) => {
          setTab(v);
          setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {isLoading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <p className="p-6 text-sm text-destructive">Could not load workspaces.</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {isAdmin
              ? "No workspaces match your filters."
              : "No workspaces yet. Ask an admin to create one."}
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Owners</TableHead>
                  <TableHead className="w-[140px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((workspace) => (
                  <TableRow key={workspace._id}>
                    <TableCell>
                      <Link
                        href={`/workspaces/${workspace._id}`}
                        className="font-medium text-foreground hover:text-brand-accent"
                      >
                        {workspace.name}
                      </Link>
                      {workspace.description ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {workspace.description}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={statusToneFor(workspace.status)}>
                        {workspace.status}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {workspace.members.length}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {workspace.owners.length}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Link
                                  href={`/workspaces/${workspace._id}`}
                                  className="action-icon"
                                  aria-label="Open workspace"
                                />
                              }
                            >
                              <ArrowUpRight className="size-4" />
                            </TooltipTrigger>
                            <TooltipContent>Open</TooltipContent>
                          </Tooltip>

                        {isAdmin ? (
                          <>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    type="button"
                                    className="action-icon"
                                    aria-label="Edit workspace"
                                    onClick={() => setEditTarget(workspace)}
                                  />
                                }
                              >
                                <Pencil className="size-4" />
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    type="button"
                                    className="action-icon-danger"
                                    aria-label="Delete workspace"
                                    onClick={() => setDeleteTarget(workspace)}
                                  />
                                }
                              >
                                <Trash2 className="size-4" />
                              </TooltipTrigger>
                              <TooltipContent>Delete</TooltipContent>
                            </Tooltip>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataPagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditWorkspaceDialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        workspace={editTarget}
      />
      <DeleteWorkspaceDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        workspace={deleteTarget}
      />
    </div>
  );
}
