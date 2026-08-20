"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlignLeft,
  Archive,
  CheckSquare,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  MoreHorizontal,
  MoveRight,
  Paperclip,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import {
  addCardLink,
  archiveCard,
  clearCardCover,
  copyCard,
  deleteCard,
  getCard,
  moveCard,
  removeCardAttachment,
  setCardCover,
  shareCard,
  unwatchCard,
  updateCard,
  uploadCardAttachment,
  watchCard,
} from "@/lib/api/cards";
import {
  createComment,
  deleteComment,
  listComments,
  reactToComment,
  updateComment,
} from "@/lib/api/comments";
import { ApiError } from "@/lib/api";
import { LABEL_COLORS } from "@/lib/constants/labels";
import { useAuth } from "@/providers/auth-provider";
import { useSocket } from "@/providers/socket-provider";
import type {
  CardAttachment,
  CardLabel,
  ChecklistItem,
  KanbanCard,
  KanbanList,
  WorkspaceUser,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/ui/user-avatar";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  RichTextEditor,
  RichTextHtml,
  isEmptyHtml,
  extractMentionIds,
} from "@/components/editor/rich-text-editor";
import { cn } from "@/lib/utils";

function isImageAttachment(att: CardAttachment) {
  if (att.mimeType?.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(att.url);
}

function formatAddedAt(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CardDetailModal({
  cardId,
  boardId,
  workspaceId,
  canEdit,
  lists,
  boardMembers,
  onClose,
}: {
  cardId: string;
  boardId: string;
  workspaceId: string;
  canEdit: boolean;
  lists: KanbanList[];
  boardMembers: WorkspaceUser[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { joinCard, leaveCard } = useSocket();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingDescription, setEditingDescription] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [commentHtml, setCommentHtml] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentHtml, setEditCommentHtml] = useState("");
  const [showAllAttachments, setShowAllAttachments] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [labelName, setLabelName] = useState("");
  const [labelColor, setLabelColor] = useState(LABEL_COLORS[0].color);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueComplete, setDueComplete] = useState(false);
  const [moveListId, setMoveListId] = useState("");

  const { data: card } = useQuery({
    queryKey: ["card", cardId],
    queryFn: () => getCard(cardId),
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["comments", cardId],
    queryFn: () => listComments(cardId),
  });

  useEffect(() => {
    joinCard(cardId);
    return () => leaveCard(cardId);
  }, [cardId, joinCard, leaveCard]);

  useEffect(() => {
    if (!card) return;
    setTitle(card.title);
    setDescription(card.description || "");
    setChecklist(card.checklist || []);
    setDueDate(card.dueDate ? card.dueDate.slice(0, 10) : "");
    setStartDate(card.startDate ? card.startDate.slice(0, 10) : "");
    setDueComplete(Boolean(card.dueComplete));
    setMoveListId(typeof card.list === "string" ? card.list : "");
  }, [card]);

  function invalidateCard() {
    queryClient.invalidateQueries({ queryKey: ["kanban", boardId] });
    queryClient.invalidateQueries({ queryKey: ["card", cardId] });
  }

  const saveMutation = useMutation({
    mutationFn: (overrides?: Partial<{
      title: string;
      description: string;
      dueDate: string | null;
      startDate: string | null;
      dueComplete: boolean;
      assignees: string[];
      labels: CardLabel[];
      checklist: ChecklistItem[];
    }>) =>
      updateCard(cardId, {
        title: overrides?.title ?? title,
        description: overrides?.description ?? description,
        dueDate: overrides?.dueDate !== undefined ? overrides.dueDate : dueDate || null,
        startDate:
          overrides?.startDate !== undefined ? overrides.startDate : startDate || null,
        dueComplete: overrides?.dueComplete ?? dueComplete,
        assignees: overrides?.assignees,
        labels: overrides?.labels,
        checklist: overrides?.checklist ?? checklist,
      }),
    onSuccess: () => {
      invalidateCard();
      setEditingDescription(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not save card");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCard(cardId),
    onSuccess: () => {
      invalidateCard();
      toast.success("Card deleted");
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not delete card");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveCard(cardId),
    onSuccess: () => {
      invalidateCard();
      toast.success("Card archived");
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not archive");
    },
  });

  const watchMutation = useMutation({
    mutationFn: async () => {
      const watching = card?.watchers?.some((w) => w._id === user?._id);
      return watching ? unwatchCard(cardId) : watchCard(cardId);
    },
    onSuccess: () => {
      invalidateCard();
    },
  });

  const shareMutation = useMutation({
    mutationFn: async () => {
      const url = `${window.location.origin}/workspaces/${workspaceId}/boards/${boardId}?card=${cardId}`;
      const result = await shareCard(cardId, { url, notify: false });
      await navigator.clipboard.writeText(result.url);
      return result;
    },
    onSuccess: () => {
      invalidateCard();
      toast.success("Share link copied");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not share");
    },
  });

  const copyMutation = useMutation({
    mutationFn: () => copyCard(cardId, { listId: moveListId || undefined }),
    onSuccess: () => {
      invalidateCard();
      toast.success("Card copied");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not copy");
    },
  });

  const moveMutation = useMutation({
    mutationFn: () => moveCard(cardId, { listId: moveListId }),
    onSuccess: () => {
      invalidateCard();
      toast.success("Card moved");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not move");
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadCardAttachment(cardId, file),
    onSuccess: () => {
      invalidateCard();
      toast.success("File uploaded");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not upload file");
    },
  });

  const linkMutation = useMutation({
    mutationFn: (url: string) => addCardLink(cardId, { url }),
    onSuccess: () => {
      setLinkUrl("");
      setShowLinkInput(false);
      invalidateCard();
      toast.success("Link added");
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not add link");
    },
  });

  const removeAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) => removeCardAttachment(cardId, attachmentId),
    onSuccess: () => {
      invalidateCard();
      toast.success("Attachment removed");
    },
  });

  const coverMutation = useMutation({
    mutationFn: (attachmentId: string) => setCardCover(cardId, attachmentId),
    onSuccess: () => invalidateCard(),
  });

  const clearCoverMutation = useMutation({
    mutationFn: () => clearCardCover(cardId),
    onSuccess: () => {
      invalidateCard();
      toast.success("Cover removed");
    },
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      createComment(cardId, {
        text: commentHtml,
        mentions: extractMentionIds(commentHtml),
      }),
    onSuccess: () => {
      setCommentHtml("");
      queryClient.invalidateQueries({ queryKey: ["comments", cardId] });
      invalidateCard();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not post comment");
    },
  });

  const updateCommentMutation = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      updateComment(id, { text }),
    onSuccess: () => {
      setEditingCommentId(null);
      queryClient.invalidateQueries({ queryKey: ["comments", cardId] });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", cardId] });
      invalidateCard();
    },
  });

  const reactMutation = useMutation({
    mutationFn: ({ id, emoji }: { id: string; emoji: string }) =>
      reactToComment(id, emoji),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", cardId] });
    },
  });

  const memberOptions = useMemo(() => boardMembers, [boardMembers]);

  if (!card) return null;

  const attachments = card.attachments ?? [];
  const visibleAttachments = showAllAttachments
    ? attachments
    : attachments.slice(0, 4);
  const hiddenCount = Math.max(0, attachments.length - 4);
  const isWatching = Boolean(card.watchers?.some((w) => w._id === user?._id));
  const assigneeIds = new Set(card.assignees.map((a) => a._id));

  function toggleAssignee(member: WorkspaceUser) {
    if (!canEdit) return;
    const next = assigneeIds.has(member._id)
      ? card!.assignees.filter((a) => a._id !== member._id).map((a) => a._id)
      : [...card!.assignees.map((a) => a._id), member._id];
    saveMutation.mutate({ assignees: next });
  }

  function toggleLabel(label: CardLabel) {
    if (!canEdit) return;
    const exists = card!.labels.some(
      (l) => l.name === label.name && l.color === label.color
    );
    const next = exists
      ? card!.labels.filter((l) => !(l.name === label.name && l.color === label.color))
      : [...card!.labels, label];
    saveMutation.mutate({ labels: next });
  }

  function addCustomLabel() {
    if (!labelName.trim()) return;
    const next = [...card!.labels, { name: labelName.trim(), color: labelColor }];
    setLabelName("");
    saveMutation.mutate({ labels: next });
  }

  async function handleDescriptionImageUpload(file: File) {
    const updated = await uploadCardAttachment(cardId, file);
    invalidateCard();
    const last = updated.attachments?.[updated.attachments.length - 1];
    return last?.url || null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-[4vh]"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[min(92vh,960px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-[#1d2125] shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {card.coverUrl ? (
          <div className="relative h-40 w-full shrink-0 overflow-hidden bg-black/30 sm:h-48">
            <img
              src={card.coverUrl}
              alt=""
              className="h-full w-full object-cover object-top"
            />
            {canEdit ? (
              <Button
                size="sm"
                variant="secondary"
                className="absolute bottom-3 right-3 bg-[#22272b] text-white hover:bg-[#2c333a]"
                onClick={() => clearCoverMutation.mutate()}
              >
                Remove cover
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0 flex-1">
            {canEdit ? (
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (title.trim() && title !== card.title) {
                    saveMutation.mutate({ title: title.trim() });
                  }
                }}
                className="border-transparent bg-transparent text-lg font-semibold text-white shadow-none focus-visible:ring-white/20"
              />
            ) : (
              <h2 className="text-lg font-semibold text-white">{card.title}</h2>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              className={cn(
                "text-white/50 hover:bg-white/10 hover:text-white",
                isWatching && "text-sky-400"
              )}
              title={isWatching ? "Unwatch" : "Watch"}
              onClick={() => watchMutation.mutate()}
            >
              {isWatching ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex size-8 items-center justify-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"
              >
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {canEdit ? (
                  <>
                    <DropdownMenuItem
                      onClick={() => {
                        if (moveListId) moveMutation.mutate();
                      }}
                    >
                      <MoveRight className="size-4" /> Move
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => copyMutation.mutate()}>
                      <Copy className="size-4" /> Copy
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuItem onClick={() => watchMutation.mutate()}>
                  <Eye className="size-4" /> {isWatching ? "Unwatch" : "Watch"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => shareMutation.mutate()}>
                  <Share2 className="size-4" /> Share
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {canEdit ? (
                  <>
                    <DropdownMenuItem onClick={() => archiveMutation.mutate()}>
                      <Archive className="size-4" /> Archive
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => {
                        if (confirm("Delete this card permanently?")) {
                          deleteMutation.mutate();
                        }
                      }}
                    >
                      <Trash2 className="size-4" /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              size="icon-sm"
              variant="ghost"
              className="text-white/50 hover:bg-white/10 hover:text-white"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-0 md:grid-cols-[1fr_320px]">
          <div className="min-h-0 space-y-5 overflow-y-auto p-5">
            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-transparent px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10">
                    <Plus className="size-3.5" />
                    Add
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-48">
                    <DropdownMenuItem
                      onClick={() => {
                        setShowLinkInput(true);
                      }}
                    >
                      <Link2 className="size-4" /> Link
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                      <Paperclip className="size-4" /> Attachment
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        const text = window.prompt("Checklist item");
                        if (!text?.trim()) return;
                        const next = [...checklist, { text: text.trim(), done: false }];
                        setChecklist(next);
                        saveMutation.mutate({ checklist: next });
                      }}
                    >
                      <CheckSquare className="size-4" /> Checklist
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadMutation.mutate(file);
                    e.target.value = "";
                  }}
                />
              </div>
            ) : null}

            {showLinkInput && canEdit ? (
              <div className="flex gap-2">
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="border-white/10 bg-white/5 text-white"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && linkUrl.trim()) {
                      linkMutation.mutate(linkUrl.trim());
                    }
                  }}
                />
                <Button
                  size="sm"
                  onClick={() => linkUrl.trim() && linkMutation.mutate(linkUrl.trim())}
                >
                  Add
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-white/50"
                  onClick={() => setShowLinkInput(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : null}

            <div className="flex flex-wrap items-start gap-6">
              <div className="space-y-1.5">
                <p className="text-[0.7rem] font-medium text-white/50">Members</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(card.assignees ?? []).map((a) => (
                    <UserAvatar key={a._id} name={a.name} avatarUrl={a.avatarUrl} size="md" />
                  ))}
                  {canEdit ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger className="flex size-8 items-center justify-center rounded-full border border-dashed border-white/30 text-white/60 hover:border-white/50 hover:text-white">
                        <Plus className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56">
                        {memberOptions.map((m) => (
                          <DropdownMenuItem
                            key={m._id}
                            onClick={() => toggleAssignee(m)}
                          >
                            <UserAvatar name={m.name} avatarUrl={m.avatarUrl} size="sm" />
                            <span className="min-w-0 flex-1 truncate">{m.name}</span>
                            {assigneeIds.has(m._id) ? (
                              <span className="text-[0.65rem] text-sky-400">Added</span>
                            ) : null}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[0.7rem] font-medium text-white/50">Labels</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(card.labels ?? []).map((label) => (
                    <span
                      key={`${label.name}-${label.color}`}
                      className="rounded px-2 py-1 text-xs font-medium text-white"
                      style={{ backgroundColor: label.color }}
                    >
                      {label.name}
                    </span>
                  ))}
                  {canEdit ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger className="flex size-8 items-center justify-center rounded-md border border-dashed border-white/30 text-white/60 hover:border-white/50 hover:text-white">
                        <Plus className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56 p-2">
                        <div className="space-y-1">
                          {LABEL_COLORS.map((c) => {
                            const active = card.labels.some((l) => l.color === c.color);
                            return (
                              <DropdownMenuItem
                                key={c.color}
                                onClick={() =>
                                  toggleLabel({ name: c.name, color: c.color })
                                }
                              >
                                <span
                                  className="h-6 flex-1 rounded px-2 py-0.5 text-xs font-medium text-white"
                                  style={{ backgroundColor: c.color }}
                                >
                                  {c.name}
                                </span>
                                {active ? (
                                  <span className="text-[0.65rem] text-sky-400">On</span>
                                ) : null}
                              </DropdownMenuItem>
                            );
                          })}
                        </div>
                        <div className="mt-2 flex gap-1 border-t border-white/10 pt-2">
                          <Input
                            value={labelName}
                            onChange={(e) => setLabelName(e.target.value)}
                            placeholder="Custom"
                            className="h-7 border-white/10 bg-white/5 text-xs text-white"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          />
                          <Button
                            size="sm"
                            className="h-7"
                            onClick={(e) => {
                              e.preventDefault();
                              addCustomLabel();
                            }}
                          >
                            Add
                          </Button>
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[0.7rem] font-medium text-white/50">Due date</p>
                {canEdit ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-transparent px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10">
                      {dueDate
                        ? new Date(dueDate).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: dueDate.includes("T") ? "numeric" : undefined,
                            minute: dueDate.includes("T") ? "2-digit" : undefined,
                          })
                        : "Set date"}
                      <span className="text-white/40">▾</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64 p-3">
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Start</Label>
                          <Input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Due</Label>
                          <Input
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={dueComplete}
                            onChange={(e) => setDueComplete(e.target.checked)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          Complete
                        </label>
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={(e) => {
                            e.preventDefault();
                            saveMutation.mutate({
                              startDate: startDate || null,
                              dueDate: dueDate || null,
                              dueComplete,
                            });
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : dueDate ? (
                  <span className="rounded-md border border-white/15 px-2.5 py-1.5 text-xs text-white/80">
                    {new Date(dueDate).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                ) : (
                  <span className="text-xs text-white/40">—</span>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <AlignLeft className="size-4 text-white/50" />
                <Label className="text-sm font-medium text-white/80">Description</Label>
                {canEdit && !editingDescription ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-white/50 hover:text-white"
                    onClick={() => setEditingDescription(true)}
                  >
                    Edit
                  </Button>
                ) : null}
              </div>
              {canEdit && editingDescription ? (
                <div className="space-y-2">
                  <RichTextEditor
                    value={description}
                    onChange={setDescription}
                    placeholder="Add a more detailed description…"
                    onImageUpload={handleDescriptionImageUpload}
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => saveMutation.mutate({ description })}
                      disabled={saveMutation.isPending}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-white/60"
                      onClick={() => {
                        setDescription(card.description || "");
                        setEditingDescription(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="w-full rounded-lg bg-white/5 p-3 text-left ring-1 ring-white/5 hover:bg-white/[0.07]"
                  onClick={() => canEdit && setEditingDescription(true)}
                >
                  <RichTextHtml html={description} />
                </button>
              )}
            </div>

            {attachments.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Paperclip className="size-4 text-white/50" />
                    <Label className="text-sm font-medium text-white/80">
                      Attachments
                    </Label>
                  </div>
                  {canEdit ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 bg-white/10 text-white"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Add
                    </Button>
                  ) : null}
                </div>
                <ul className="space-y-2">
                  {visibleAttachments.map((att) => (
                    <li
                      key={att._id}
                      className="flex items-center gap-3 rounded-lg bg-white/5 p-2 ring-1 ring-white/5"
                    >
                      {isImageAttachment(att) ? (
                        <div className="size-14 shrink-0 overflow-hidden rounded bg-black/20">
                          <img
                            src={att.url}
                            alt=""
                            className="size-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex size-14 shrink-0 items-center justify-center rounded bg-white/10">
                          <FileText className="size-5 text-white/60" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white/90">
                          {att.filename}
                        </p>
                        <p className="text-[0.65rem] text-white/40">
                          {att.createdAt ? `Added ${formatAddedAt(att.createdAt)}` : null}
                          {att.isCover ? (
                            <span className="ml-2 text-sky-400">Cover</span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex size-8 items-center justify-center rounded text-white/50 hover:bg-white/10 hover:text-white"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                        {canEdit ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded text-white/50 hover:bg-white/10 hover:text-white">
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {isImageAttachment(att) && !att.isCover ? (
                                <DropdownMenuItem
                                  onClick={() => coverMutation.mutate(att._id)}
                                >
                                  <ImageIcon className="size-4" /> Make cover
                                </DropdownMenuItem>
                              ) : null}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() =>
                                  removeAttachmentMutation.mutate(att._id)
                                }
                              >
                                <Trash2 className="size-4" /> Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
                {hiddenCount > 0 && !showAllAttachments ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full bg-white/10 text-white"
                    onClick={() => setShowAllAttachments(true)}
                  >
                    View all attachments ({hiddenCount} hidden)
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-white/80">Checklist</Label>
                {checklist.length > 0 ? (
                  <span className="text-xs text-white/40">
                    {checklist.filter((c) => c.done).length}/{checklist.length}
                  </span>
                ) : null}
              </div>
              {checklist.length > 0 ? (
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-sky-500 transition-all"
                    style={{
                      width: `${
                        (checklist.filter((c) => c.done).length /
                          Math.max(checklist.length, 1)) *
                        100
                      }%`,
                    }}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                {checklist.map((item, index) => (
                  <div key={item._id || index} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.done}
                      disabled={!canEdit}
                      onChange={() => {
                        const next = checklist.map((it, i) =>
                          i === index ? { ...it, done: !it.done } : it
                        );
                        setChecklist(next);
                        saveMutation.mutate({ checklist: next });
                      }}
                      className="size-4 rounded border-white/20"
                    />
                    {canEdit ? (
                      <Input
                        value={item.text}
                        onChange={(e) => {
                          const next = checklist.map((it, i) =>
                            i === index ? { ...it, text: e.target.value } : it
                          );
                          setChecklist(next);
                        }}
                        onBlur={() => saveMutation.mutate({ checklist })}
                        className={cn(
                          "h-8 border-transparent bg-transparent text-sm text-white shadow-none",
                          item.done && "text-white/40 line-through"
                        )}
                      />
                    ) : (
                      <span
                        className={cn(
                          "text-sm text-white/80",
                          item.done && "text-white/40 line-through"
                        )}
                      >
                        {item.text}
                      </span>
                    )}
                    {canEdit ? (
                      <button
                        type="button"
                        className="text-white/30 hover:text-rose-400"
                        onClick={() => {
                          const next = checklist.filter((_, i) => i !== index);
                          setChecklist(next);
                          saveMutation.mutate({ checklist: next });
                        }}
                      >
                        <X className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              {canEdit ? (
                <Input
                  placeholder="Add checklist item..."
                  className="border-white/10 bg-white/5 text-white placeholder:text-white/30"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const text = e.currentTarget.value.trim();
                      if (!text) return;
                      const next = [...checklist, { text, done: false }];
                      setChecklist(next);
                      e.currentTarget.value = "";
                      saveMutation.mutate({ checklist: next });
                    }
                  }}
                />
              ) : null}
            </div>
          </div>

          <div className="min-h-0 overflow-y-auto border-t border-white/10 bg-[#22272b] p-5 md:border-t-0 md:border-l">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <MessageSquare className="size-4 text-white/60" />
              Comments
            </h3>

            <div className="mt-4 space-y-2">
              <RichTextEditor
                value={commentHtml}
                onChange={setCommentHtml}
                placeholder="Write a comment..."
                minHeight="64px"
                compact
                mentionUsers={memberOptions.map((m) => ({
                  id: m._id,
                  name: m.name,
                  avatarUrl: m.avatarUrl,
                }))}
                onImageUpload={handleDescriptionImageUpload}
              />
              <Button
                size="sm"
                onClick={() => {
                  if (isEmptyHtml(commentHtml)) return;
                  commentMutation.mutate();
                }}
                disabled={isEmptyHtml(commentHtml) || commentMutation.isPending}
              >
                {commentMutation.isPending ? "Posting..." : "Save"}
              </Button>
            </div>

            <div className="mt-5 space-y-5">
              {comments
                .slice()
                .reverse()
                .map((comment) => {
                  const isAuthor = user?._id === comment.author._id;
                  const editing = editingCommentId === comment._id;
                  const stamped = new Date(comment.createdAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  });

                  return (
                    <div key={comment._id} className="flex gap-2.5">
                      <UserAvatar
                        name={comment.author.name}
                        avatarUrl={comment.author.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-white">
                            {comment.author.name}
                          </span>
                          <time
                            className="text-[0.7rem] text-white/45"
                            dateTime={comment.createdAt}
                          >
                            {stamped}
                          </time>
                        </div>

                        {editing ? (
                          <div className="mt-1.5 space-y-2">
                            <RichTextEditor
                              value={editCommentHtml}
                              onChange={setEditCommentHtml}
                              minHeight="56px"
                              compact
                              mentionUsers={memberOptions.map((m) => ({
                                id: m._id,
                                name: m.name,
                                avatarUrl: m.avatarUrl,
                              }))}
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() =>
                                  updateCommentMutation.mutate({
                                    id: comment._id,
                                    text: editCommentHtml,
                                  })
                                }
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-white/60"
                                onClick={() => setEditingCommentId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1 rounded-md bg-[#2c333a] px-3 py-2">
                            <RichTextHtml html={comment.text} className="text-[0.9rem]" />
                            {comment.reactions && comment.reactions.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {comment.reactions.map((r) => (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    className="rounded-full bg-white/10 px-2 py-0.5 text-xs"
                                    onClick={() =>
                                      reactMutation.mutate({
                                        id: comment._id,
                                        emoji: r.emoji,
                                      })
                                    }
                                  >
                                    {r.emoji} {r.userIds.length}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        )}

                        {!editing ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.7rem] text-white/45">
                            <EmojiPickerButton
                              onSelect={(emoji) =>
                                reactMutation.mutate({ id: comment._id, emoji })
                              }
                            />
                            <span className="text-white/25">·</span>
                            {isAuthor ? (
                              <>
                                <button
                                  type="button"
                                  className="cursor-pointer underline-offset-2 hover:text-white hover:underline"
                                  onClick={() => {
                                    setEditingCommentId(comment._id);
                                    setEditCommentHtml(comment.text);
                                  }}
                                >
                                  Edit
                                </button>
                                <span className="text-white/25">·</span>
                                <button
                                  type="button"
                                  className="cursor-pointer underline-offset-2 hover:text-rose-400 hover:underline"
                                  onClick={() =>
                                    deleteCommentMutation.mutate(comment._id)
                                  }
                                >
                                  Delete
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="cursor-pointer underline-offset-2 hover:text-white hover:underline"
                                onClick={() => {
                                  const handle = comment.author.name
                                    .replace(/\s+/g, "")
                                    .toLowerCase();
                                  setCommentHtml(
                                    `<p><a href="#mention:${comment.author._id}" class="mention" data-mention-id="${comment.author._id}">@${handle}</a> </p>`
                                  );
                                }}
                              >
                                Reply
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
