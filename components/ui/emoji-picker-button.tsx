"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { Theme, SkinTonePickerLocation, EmojiStyle } from "emoji-picker-react";
import { Smile } from "lucide-react";
import { cn } from "@/lib/utils";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] w-[280px] items-center justify-center rounded-lg bg-[#1d2125] text-sm text-white/50">
      Loading…
    </div>
  ),
});

type Props = {
  onSelect: (emoji: string) => void;
  className?: string;
  buttonClassName?: string;
  title?: string;
};

export function EmojiPickerButton({
  onSelect,
  className,
  buttonClassName,
  title = "Emoji",
}: Props) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !btnRef.current) return;

    function place() {
      const rect = btnRef.current!.getBoundingClientRect();
      const width = 280;
      const height = 300;
      const gap = 6;
      let left = rect.left;
      let top = rect.bottom + gap;

      if (left + width > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - width - 8);
      }
      if (top + height > window.innerHeight - 8) {
        top = Math.max(8, rect.top - height - gap);
      }
      setCoords({ top, left });
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return (
    <div className={cn("inline-flex", className)}>
      <button
        ref={btnRef}
        type="button"
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
          buttonClassName
        )}
        onClick={() => setOpen((v) => !v)}
        title={title}
        aria-label={title}
      >
        <Smile className="size-4" />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <>
              <button
                type="button"
                className="fixed inset-0 z-[80] cursor-default"
                aria-label="Close emoji picker"
                onClick={() => setOpen(false)}
              />
              <div
                className="emoji-picker-trello fixed z-[90] overflow-hidden rounded-lg shadow-2xl ring-1 ring-white/15"
                style={{ top: coords.top, left: coords.left }}
              >
                <EmojiPicker
                  theme={Theme.DARK}
                  emojiStyle={EmojiStyle.APPLE}
                  width={280}
                  height={300}
                  searchPlaceHolder="Search"
                  previewConfig={{
                    showPreview: true,
                    defaultCaption: "Pick an emoji...",
                  }}
                  skinTonePickerLocation={SkinTonePickerLocation.PREVIEW}
                  lazyLoadEmojis
                  onEmojiClick={(emojiData) => {
                    onSelect(emojiData.emoji);
                    setOpen(false);
                  }}
                />
              </div>
              <style>{`
                .emoji-picker-trello aside.EmojiPickerReact {
                  --epr-bg-color: #1d2125;
                  --epr-category-label-bg-color: #1d2125;
                  --epr-text-color: #c7d1db;
                  --epr-search-input-bg-color: #161a1d;
                  --epr-search-input-text-color: #ffffff;
                  --epr-search-input-placeholder-color: #8b9bab;
                  --epr-search-border-color: #579dff;
                  --epr-hover-bg-color: #2c333a;
                  --epr-highlight-color: #579dff;
                  --epr-category-icon-active-color: #579dff;
                  --epr-emoji-size: 24px;
                  --epr-emoji-gap: 2px;
                  --epr-header-padding: 6px 8px 2px;
                  --epr-picker-border-color: transparent;
                  border: none !important;
                }
                .emoji-picker-trello .epr-search-container input.epr-search {
                  border: 2px solid #579dff !important;
                  border-radius: 6px !important;
                  font-size: 12px !important;
                }
                .emoji-picker-trello .epr-preview {
                  border-top: 1px solid rgba(255,255,255,0.08);
                  min-height: 40px;
                }
              `}</style>
            </>,
            document.body
          )
        : null}
    </div>
  );
}
