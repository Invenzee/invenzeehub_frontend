"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, LayoutGrid, MoreHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { createBoard } from "@/lib/api/boards";
import { ApiError } from "@/lib/api";
import {
  BOARD_BG_COLORS,
  BOARD_BG_IMAGES,
  DEFAULT_BOARD_BACKGROUND,
  boardBackgroundCss,
  setBoardBackground,
  type BoardBackground,
} from "@/lib/board-backgrounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function CreateBoardDialog({
  open,
  onOpenChange,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [touched, setTouched] = useState(false);
  const [background, setBackground] = useState<BoardBackground>(
    DEFAULT_BOARD_BACKGROUND
  );

  const titleError = touched && !title.trim();

  const createMutation = useMutation({
    mutationFn: () => createBoard(workspaceId, { name: title.trim() }),
    onSuccess: (board) => {
      setBoardBackground(board._id, background);
      queryClient.invalidateQueries({ queryKey: ["boards", workspaceId] });
      toast.success("Board created");
      reset();
      onOpenChange(false);
      router.push(`/workspaces/${workspaceId}/boards/${board._id}`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Could not create board");
    },
  });

  function reset() {
    setTitle("");
    setTouched(false);
    setBackground(DEFAULT_BOARD_BACKGROUND);
  }

  function handleClose(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function selectImage(url: string) {
    setBackground({ type: "image", value: url });
  }

  function selectColor(value: string) {
    setBackground({ type: "color", value });
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden border-0 bg-[#22272b] p-0 text-white ring-1 ring-white/10 sm:max-w-[320px]"
      >
        <DialogHeader className="relative flex flex-row items-center justify-center border-b border-white/10 px-3 py-2.5">
          <DialogTitle className="text-sm font-semibold text-white">
            Create board
          </DialogTitle>
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => handleClose(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="space-y-3 p-3">
          <div
            className="relative flex h-[112px] items-center justify-center overflow-hidden rounded-md"
            style={{ background: boardBackgroundCss(background) }}
          >
            <LayoutGrid className="absolute top-2 size-4 text-white/80" />
            <div className="flex gap-1.5 pt-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-[52px] rounded-sm bg-white/25 p-1 backdrop-blur-[1px]"
                >
                  <div className="mb-1 h-1.5 rounded-sm bg-white/70" />
                  <div className="mb-1 h-4 rounded-sm bg-white/90" />
                  <div className="mb-1 h-4 rounded-sm bg-white/90" />
                  <div className="h-3 rounded-sm bg-white/70" />
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-white/70">Background</p>
            <div className="mb-2 grid grid-cols-4 gap-1.5">
              {BOARD_BG_IMAGES.map((img) => {
                const selected =
                  background.type === "image" && background.value === img.url;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => selectImage(img.url)}
                    className={cn(
                      "relative h-10 overflow-hidden rounded-md ring-offset-2 ring-offset-[#22272b]",
                      selected && "ring-2 ring-[#579dff]"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.thumb}
                      alt=""
                      className="size-full object-cover"
                    />
                    {selected ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Check className="size-4 text-white" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {BOARD_BG_COLORS.map((c) => {
                const selected =
                  background.type === "color" && background.value === c.value;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectColor(c.value)}
                    className={cn(
                      "relative h-8 rounded-md ring-offset-2 ring-offset-[#22272b]",
                      selected && "ring-2 ring-[#579dff]"
                    )}
                    style={{ background: c.value }}
                  >
                    {selected ? (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <Check className="size-3.5 text-white" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <button
                type="button"
                className="flex h-8 items-center justify-center rounded-md bg-white/10 text-white/60 hover:bg-white/15"
                aria-label="More backgrounds"
                disabled
              >
                <MoreHorizontal className="size-4" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="board-title"
              className={cn(
                "text-xs font-semibold",
                titleError ? "text-red-400" : "text-white/80"
              )}
            >
              Board title <span className="text-red-400">*</span>
            </Label>
            <Input
              id="board-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setTouched(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && title.trim()) createMutation.mutate();
              }}
              autoFocus
              className={cn(
                "border-white/20 bg-[#1d2125] text-white placeholder:text-white/40 focus-visible:ring-[#579dff]/40",
                titleError && "border-red-500 focus-visible:ring-red-500/30"
              )}
              placeholder="e.g. Development"
            />
            {titleError ? (
              <p className="text-xs text-white/70">👋 Board title is required</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-white/80">Visibility</Label>
            <div className="flex h-9 items-center justify-between rounded-md border border-white/15 bg-[#1d2125] px-3 text-sm text-white/80">
              <span>Workspace</span>
              <span className="text-xs text-white/45">Board members only</span>
            </div>
          </div>

          <Button
            className={cn(
              "h-10 w-full font-semibold",
              title.trim()
                ? "bg-[#579dff] text-[#1d2125] hover:bg-[#85b8ff]"
                : "bg-white/10 text-white/40 hover:bg-white/10"
            )}
            disabled={!title.trim() || createMutation.isPending}
            onClick={() => {
              setTouched(true);
              if (title.trim()) createMutation.mutate();
            }}
          >
            {createMutation.isPending ? "Creating…" : "Create"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
