"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, X } from "lucide-react";
import { toast } from "sonner";
import {
  approveBoardDeleteRequest,
  listBoardDeleteRequests,
  rejectBoardDeleteRequest,
} from "@/lib/api/board-delete-requests";
import { ApiError } from "@/lib/api";
import { ADMIN_ROLES, formatRole } from "@/lib/constants";
import { useAuth } from "@/providers/auth-provider";
import type { BoardDeleteRequest } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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

const PAGE_SIZE = 8;

function workspaceName(
  workspace: string | { _id: string; name: string; status?: string }
) {
  return typeof workspace === "string" ? workspace : workspace.name;
}

function ViewRequestDialog({
  open,
  onOpenChange,
  request,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: BoardDeleteRequest | null;
}) {
  if (!request) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete request</DialogTitle>
          <DialogDescription>Details for this board deletion request.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Board</p>
            <p className="font-medium">{request.boardName}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Workspace</p>
            <p>{workspaceName(request.workspace)}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Requested by</p>
            <p>
              {request.requestedBy.name} · {formatRole(request.requestedBy.role)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Submitted</p>
            <p>{new Date(request.createdAt).toLocaleString()}</p>
          </div>
          {request.reason ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Reason</p>
              <p className="whitespace-pre-wrap">{request.reason}</p>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmActionDialog({
  open,
  onOpenChange,
  request,
  action,
  onConfirm,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: BoardDeleteRequest | null;
  action: "approve" | "reject";
  onConfirm: () => void;
  pending: boolean;
}) {
  const isApprove = action === "approve";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isApprove ? "Approve deletion" : "Reject request"}
          </DialogTitle>
          <DialogDescription>
            {isApprove ? (
              <>
                Permanently delete{" "}
                <span className="font-medium text-foreground">
                  {request?.boardName ?? "this board"}
                </span>
                ? Lists and cards will be removed.
              </>
            ) : (
              <>
                Reject deletion of{" "}
                <span className="font-medium text-foreground">
                  {request?.boardName ?? "this board"}
                </span>
                ? The board will stay as-is.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            variant={isApprove ? "destructive" : "default"}
            disabled={pending || !request}
            onClick={onConfirm}
          >
            {pending
              ? isApprove
                ? "Deleting…"
                : "Rejecting…"
              : isApprove
                ? "Approve & delete"
                : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BoardDeleteApprovals() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("pending");
  const [page, setPage] = useState(1);
  const [viewTarget, setViewTarget] = useState<BoardDeleteRequest | null>(null);
  const [approveTarget, setApproveTarget] = useState<BoardDeleteRequest | null>(
    null
  );
  const [rejectTarget, setRejectTarget] = useState<BoardDeleteRequest | null>(
    null
  );

  const statusParam =
    tab === "all" ? undefined : (tab as "pending" | "approved" | "rejected");

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["board-delete-requests", statusParam ?? "all"],
    queryFn: () => listBoardDeleteRequests({ status: statusParam }),
    enabled: isAdmin,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) => {
      const ws = workspaceName(r.workspace).toLowerCase();
      return (
        r.boardName.toLowerCase().includes(q) ||
        ws.includes(q) ||
        r.requestedBy.name.toLowerCase().includes(q)
      );
    });
  }, [requests, search]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveBoardDeleteRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-delete-requests"] });
      queryClient.invalidateQueries({ queryKey: ["boards"] });
      toast.success("Board deleted");
      setApproveTarget(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not approve");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => rejectBoardDeleteRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-delete-requests"] });
      toast.success("Request rejected");
      setRejectTarget(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not reject");
    },
  });

  if (!isAdmin) {
    return <p className="text-sm text-destructive">Admin access required.</p>;
  }

  return (
    <div className="space-y-6">
      <DataPageHeader
        title="Approvals"
        description={`${filtered.length} request${filtered.length === 1 ? "" : "s"}`}
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search board, workspace, or requester…"
        tabs={[
          { value: "pending", label: "Pending" },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Rejected" },
          { value: "all", label: "All" },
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
          </div>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No requests match your filters.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Board</TableHead>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Requested by</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-[140px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((req) => {
                  const isPending = req.status === "pending";
                  return (
                    <TableRow key={req._id}>
                      <TableCell>
                        <p className="font-medium">{req.boardName}</p>
                        {req.reason ? (
                          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                            {req.reason}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {workspaceName(req.workspace)}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{req.requestedBy.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatRole(req.requestedBy.role)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusToneFor(req.status)}>
                          {req.status}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground tabular-nums">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <button
                                  type="button"
                                  className="action-icon"
                                  aria-label="View request"
                                  onClick={() => setViewTarget(req)}
                                />
                              }
                            >
                              <Eye className="size-4" />
                            </TooltipTrigger>
                            <TooltipContent>View</TooltipContent>
                          </Tooltip>

                          {isPending ? (
                            <>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      type="button"
                                      className="action-icon text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300"
                                      aria-label="Approve request"
                                      onClick={() => setApproveTarget(req)}
                                    />
                                  }
                                >
                                  <Check className="size-4" />
                                </TooltipTrigger>
                                <TooltipContent>Approve</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      type="button"
                                      className="action-icon-danger"
                                      aria-label="Reject request"
                                      onClick={() => setRejectTarget(req)}
                                    />
                                  }
                                >
                                  <X className="size-4" />
                                </TooltipTrigger>
                                <TooltipContent>Reject</TooltipContent>
                              </Tooltip>
                            </>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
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

      <ViewRequestDialog
        open={Boolean(viewTarget)}
        onOpenChange={(open) => {
          if (!open) setViewTarget(null);
        }}
        request={viewTarget}
      />
      <ConfirmActionDialog
        open={Boolean(approveTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null);
        }}
        request={approveTarget}
        action="approve"
        pending={approveMutation.isPending}
        onConfirm={() => {
          if (approveTarget) approveMutation.mutate(approveTarget._id);
        }}
      />
      <ConfirmActionDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
        request={rejectTarget}
        action="reject"
        pending={rejectMutation.isPending}
        onConfirm={() => {
          if (rejectTarget) rejectMutation.mutate(rejectTarget._id);
        }}
      />
    </div>
  );
}
