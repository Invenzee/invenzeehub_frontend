"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  BOARD_BG_COLORS,
  BOARD_BG_IMAGES,
  getBoardBackground,
  setBoardBackground,
  type BoardBackground,
} from "@/lib/board-backgrounds";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ChangeBoardBackgroundDialog({
  open,
  onOpenChange,
  boardId,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardId: string;
  onChanged: (bg: BoardBackground) => void;
}) {
  const [selected, setSelected] = useState<BoardBackground>(() =>
    getBoardBackground(boardId)
  );

  function handleOpen(next: boolean) {
    if (next) setSelected(getBoardBackground(boardId));
    onOpenChange(next);
  }

  function apply(bg: BoardBackground) {
    setSelected(bg);
    setBoardBackground(boardId, bg);
    onChanged(bg);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden border-0 bg-[#22272b] p-0 text-white ring-1 ring-white/10 sm:max-w-[360px]"
      >
        <DialogHeader className="relative flex flex-row items-center justify-center border-b border-white/10 px-3 py-2.5">
          <DialogTitle className="text-sm font-semibold text-white">
            Change background
          </DialogTitle>
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => handleOpen(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="space-y-4 p-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-white/70">Photos</p>
            <div className="grid grid-cols-2 gap-2">
              {BOARD_BG_IMAGES.map((img) => {
                const isSelected =
                  selected.type === "image" && selected.value === img.url;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => apply({ type: "image", value: img.url })}
                    className={cn(
                      "relative h-20 overflow-hidden rounded-md ring-offset-2 ring-offset-[#22272b]",
                      isSelected && "ring-2 ring-[#579dff]"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.thumb}
                      alt=""
                      className="size-full object-cover"
                    />
                    {isSelected ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Check className="size-5 text-white" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-white/70">Colors</p>
            <div className="grid grid-cols-5 gap-2">
              {BOARD_BG_COLORS.map((c) => {
                const isSelected =
                  selected.type === "color" && selected.value === c.value;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => apply({ type: "color", value: c.value })}
                    className={cn(
                      "relative h-12 rounded-md ring-offset-2 ring-offset-[#22272b]",
                      isSelected && "ring-2 ring-[#579dff]"
                    )}
                    style={{ background: c.value }}
                  >
                    {isSelected ? (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <Check className="size-4 text-white" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            className="h-9 w-full bg-[#579dff] font-semibold text-[#1d2125] hover:bg-[#85b8ff]"
            onClick={() => handleOpen(false)}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
